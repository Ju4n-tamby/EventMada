// ===== Service des événements (Firestore) =====
import { auth, db } from '@/firebase';
import {
    collection, addDoc, serverTimestamp,
    doc, getDoc, runTransaction,
    query, orderBy, where, limit, getDocs, onSnapshot, Timestamp,
    type DocumentData, type Unsubscribe,
} from 'firebase/firestore';
import { uploadImages } from './imageService';
import type { Evenement, EvenementForm, Organisateur, Participant, StatutParticipation } from '@/types/eventmada';
import { variationPlaces, resteDeLaPlace } from '@/utils/participation';

// ---------- Création ----------

// Crée un événement et retourne son identifiant.
// Les erreurs sont lancées avec un code court ('non-connecte', 'dates-invalides',
// 'upload-echoue', 'limite-invalide') que la page traduit en message français.
export async function creerEvenement(form: EvenementForm, photos: File[]): Promise<string> {
    // 1. Il faut être connecté (auth.currentUser est null sinon)
    const user = auth.currentUser;
    if (!user) throw new Error('non-connecte');

    // 2. La fin doit être strictement après le début
    if (form.fin <= form.debut) throw new Error('dates-invalides');

    // 2 bis. Un événement fermé doit avoir un nombre de places entier d'au moins 1
    if (form.acces === 'ferme' && (!Number.isInteger(form.limite) || (form.limite as number) < 1)) {
        throw new Error('limite-invalide');
    }

    // 3. On envoie d'abord les photos : on obtient la liste de leurs URLs
    //    (liste vide si aucune photo, ce qui est autorisé)
    const urls = await uploadImages(photos);

    // 4. On crée le document events/{id} avec un identifiant généré par Firestore
    const ref = await addDoc(collection(db, 'events'), {
        ...form,
        organisateurs_ids: form.organisateurs.map((o) => o.uid),
        // Ouvert : pas de limite (null). Fermé : le nombre de places choisi.
        limite: form.acces === 'ferme' ? form.limite : null,
        // Compteur des places prises ("je participe"), mis à jour à chaque réponse
        nb_participants: 0,
        photos: urls,
        createur_id: user.uid,
        created_at: serverTimestamp(),
    });

    return ref.id;
}

// ---------- Lecture ----------

// Transforme un document Firestore en objet Evenement (utilisé par la liste ET la fiche)
function versEvenement(id: string, data: DocumentData): Evenement {
    return {
        id,
        titre: data.titre,
        description: data.description,
        categorie: data.categorie,
        lieu: data.lieu,
        // Firestore renvoie des Timestamp : on les reconvertit en Date
        debut: (data.debut as Timestamp).toDate(),
        fin: (data.fin as Timestamp).toDate(),
        // Anciens événements : organisateurs = simples textes
        organisateurs: (data.organisateurs ?? []).map((o: any) =>
            typeof o === 'string' ? { uid: '', username: o } : o
        ),
        photos: data.photos ?? [],
        createur_id: data.createur_id,
        // Anciens événements (sans ces champs) : ouverts, sans limite, aucune place prise
        acces: data.acces ?? 'ouvert',
        limite: data.limite ?? null,
        nb_participants: data.nb_participants ?? 0,
    };
}

// S'abonne à la collection 'events' en temps réel.
// - onData est appelé à chaque changement avec la liste complète
// - onError est appelé en cas d'erreur (ex. 'permission-denied')
// Retourne la fonction qui arrête l'écoute.
export function ecouterEvenements(
    onData: (liste: Evenement[]) => void,
    onError: (e: any) => void
): Unsubscribe {
    const q = query(collection(db, 'events'), orderBy('debut', 'desc'));
    return onSnapshot(
        q,
        (snapshot) => onData(snapshot.docs.map((d) => versEvenement(d.id, d.data()))),
        onError
    );
}

// S'abonne à UN événement (fiche). onData reçoit null si l'événement n'existe pas.
export function ecouterEvenement(
    id: string,
    onData: (e: Evenement | null) => void,
    onError: (e: any) => void
): Unsubscribe {
    return onSnapshot(
        doc(db, 'events', id),
        (snap) => onData(snap.exists() ? versEvenement(snap.id, snap.data()) : null),
        onError
    );
}

// ---------- Participation ----------
// Chaque réponse = un document events/{id}/participants/{uid}, avec un "statut" :
// 'participe', 'peut_etre' ou 'ne_participe_pas'.
// On utilise une sous-collection (et non un tableau dans l'événement) car seul le
// créateur peut modifier l'événement : chaque utilisateur doit pouvoir écrire
// SA propre réponse, et rien d'autre.
//
// Le compteur "nb_participants" de l'événement = nombre de "je participe".
// Il est modifié dans la MÊME transaction que la réponse : les deux restent toujours cohérents,
// et deux personnes qui visent la dernière place en même temps ne peuvent pas l'avoir toutes les deux.

// Liste des réponses en temps réel, dans l'ordre d'arrivée.
export function ecouterParticipants(
    eventId: string,
    onData: (liste: Participant[]) => void,
    onError: (e: any) => void
): Unsubscribe {
    const q = query(collection(db, 'events', eventId, 'participants'), orderBy('joined_at'));
    return onSnapshot(
        q,
        (snap) => onData(snap.docs.map((d) => ({
            uid: d.id,
            username: d.data().username,
            // Anciennes réponses (sans statut) : c'étaient des inscriptions
            statut: (d.data().statut ?? 'participe') as StatutParticipation,
        }))),
        onError
    );
}

// Répond à un événement : crée ou change sa propre réponse.
// Erreurs lancées : 'non-connecte', 'evenement-introuvable', 'evenement-termine',
// 'organisateur' (les organisateurs ne répondent pas à leur propre événement), 'complet'.
export async function repondre(eventId: string, statut: StatutParticipation): Promise<void> {
    const user = auth.currentUser;
    if (!user) throw new Error('non-connecte');

    // Nom affiché dans la liste : lu dans le profil, avant la transaction
    const profil = await getDoc(doc(db, 'users', user.uid));
    const username = (profil.data()?.username as string | undefined) ?? 'Utilisateur';

    const refEvenement = doc(db, 'events', eventId);
    const refReponse = doc(db, 'events', eventId, 'participants', user.uid);

    await runTransaction(db, async (tx) => {
        // Dans une transaction, TOUTES les lectures passent avant les écritures
        const evenement = await tx.get(refEvenement);
        const reponse = await tx.get(refReponse);

        if (!evenement.exists()) throw new Error('evenement-introuvable');
        const ev = evenement.data();

        if ((ev.fin as Timestamp).toDate() <= new Date()) throw new Error('evenement-termine');
        if (ev.createur_id === user.uid || (ev.organisateurs_ids ?? []).includes(user.uid)) {
            throw new Error('organisateur');
        }

        const ancien: StatutParticipation | null = reponse.exists()
            ? ((reponse.data().statut ?? 'participe') as StatutParticipation)
            : null;
        if (ancien === statut) return; // rien ne change

        // Combien de places cette réponse prend ou libère (+1, -1 ou 0)
        const variation = variationPlaces(ancien, statut);
        const nb: number = ev.nb_participants ?? 0;
        const limite: number | null = ev.limite ?? null;

        // On ne peut prendre une place que s'il en reste
        if (variation > 0 && !resteDeLaPlace(nb, limite)) throw new Error('complet');

        // Écritures : la réponse, puis le compteur si le nombre de places a changé
        if (reponse.exists()) {
            tx.update(refReponse, { statut });
        } else {
            tx.set(refReponse, { uid: user.uid, username, statut, joined_at: serverTimestamp() });
        }
        if (variation !== 0) {
            tx.update(refEvenement, { nb_participants: nb + variation });
        }
    });
}

// Retire sa réponse (supprime son document) et libère sa place si elle en prenait une.
export async function quitter(eventId: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) throw new Error('non-connecte');

    const refEvenement = doc(db, 'events', eventId);
    const refReponse = doc(db, 'events', eventId, 'participants', user.uid);

    await runTransaction(db, async (tx) => {
        const evenement = await tx.get(refEvenement);
        const reponse = await tx.get(refReponse);
        if (!reponse.exists()) return; // pas de réponse à retirer

        const ancien = (reponse.data().statut ?? 'participe') as StatutParticipation;
        const variation = variationPlaces(ancien, null); // -1 si elle prenait une place, sinon 0

        if (variation !== 0 && evenement.exists()) {
            tx.update(refEvenement, { nb_participants: (evenement.data().nb_participants ?? 0) + variation });
        }
        tx.delete(refReponse);
    });
}

// ---------- Utilisateurs ----------

export async function trouverUtilisateurParEmail(email: string): Promise<Organisateur | null> {
    const q = query(
        collection(db, 'users'),
        where('email', '==', email.trim().toLowerCase()),
        limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { uid: d.id, username: d.data().username };
}