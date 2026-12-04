// ===== Service de notifications LOCALES (Capacitor) =====
// Ces notifications sont créées sur le téléphone lui-même : aucun serveur n'est nécessaire.
//
// Ce que fait ce service :
//   1. Rappels       : 24 h puis 1 h avant chaque événement rejoint (programmés à l'avance,
//                      ils arrivent même application fermée).
//   2. Mises à jour  : date ou lieu modifié, événement supprimé (détectés à l'ouverture de
//                      l'application, ou en direct quand elle est ouverte).
//   3. Invitations   : quelqu'un vous ajoute comme organisateur d'un événement,
//                      ou vous invite par e-mail (onglet « Invitations »).
//   4. Nouvel événement dans vos catégories favorites.
//
// Limite à connaître : une notification qui doit arriver INSTANTANÉMENT quand l'application
// est fermée (2, 3 et 4) demanderait un serveur (push FCM + Cloud Function, plan Blaze).
// Ici, ces notifications arrivent dès que l'application est ouverte ou en arrière-plan.
import { LocalNotifications } from '@capacitor/local-notifications';
import type { LocalNotificationSchema } from '@capacitor/local-notifications';
import { collectionGroup, query, where, getDocs, getDoc } from 'firebase/firestore';
import type { Timestamp } from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { lirePreferences } from '@/services/preferenceService';
import { formaterHeure, formaterPeriode, libelleCategorie } from '@/utils/format';
import type { Evenement, Invitation } from '@/types/eventmada';

// ---------- Réglages des rappels ----------
const HEURE_MS = 60 * 60 * 1000;

// Chaque événement rejoint reçoit ces deux rappels (ceux déjà passés sont ignorés).
// "cle" sert à fabriquer un identifiant de notification différent pour chaque rappel.
const RAPPELS = [
    { cle: 'veille', delai: 24 * HEURE_MS },
    { cle: 'rappel', delai: 1 * HEURE_MS }, // garde l'ancienne clé "rappel-" : remplace les anciens rappels
];

// ---------- Mémoire locale (localStorage) ----------
// On garde sur le téléphone, par utilisateur :
//   - les "empreintes" des événements rejoints (titre, dates, lieu) pour repérer un changement ;
//   - les identifiants des rappels programmés, pour pouvoir les annuler ;
//   - les événements où l'on a déjà été invité, pour ne notifier qu'une fois.
interface Empreinte {
    titre: string;
    debut: number; // millisecondes
    fin: number;
    lieu: string;
}

const cleEmpreintes = (uid: string) => `eventmada_suivis_${uid}`;
const cleIdsRappels = (uid: string) => `eventmada_rappels_${uid}`;
const cleInvitations = (uid: string) => `eventmada_invitations_${uid}`;
const cleInvitationsRecues = (uid: string) => `eventmada_invitations_recues_${uid}`;

function lireJson<T>(cle: string, parDefaut: T): T {
    try {
        const brut = localStorage.getItem(cle);
        return brut ? (JSON.parse(brut) as T) : parDefaut;
    } catch {
        return parDefaut;
    }
}

function ecrireJson(cle: string, valeur: unknown): void {
    try {
        localStorage.setItem(cle, JSON.stringify(valeur));
    } catch (e) {
        console.error('Écriture locale impossible :', e);
    }
}

// ---------- Outils ----------

// Capacitor exige un identifiant NUMÉRIQUE pour chaque notification.
// On le calcule à partir d'un texte (ex. "rappel-" + id de l'événement) : le même texte
// donne toujours le même nombre, donc reprogrammer une notification la REMPLACE au lieu de la dupliquer.
function idNotification(cle: string): number {
    let h = 5381;
    for (let i = 0; i < cle.length; i++) {
        h = (h * 33 + cle.charCodeAt(i)) | 0; // "| 0" garde un entier 32 bits
    }
    return Math.abs(h) % 2147483647;
}

// Notification qui s'affiche dans 1 seconde. "eventId" permet d'ouvrir la fiche au toucher.
function immediate(cle: string, title: string, body: string, eventId?: string): LocalNotificationSchema {
    return {
        id: idNotification(cle),
        title,
        body,
        schedule: { at: new Date(Date.now() + 1000) },
        extra: eventId ? { eventId } : undefined,
    };
}

// ---------- Permission ----------

// Demande l'autorisation d'afficher des notifications (obligatoire sur Android 13+).
// Retourne true si l'utilisateur a accepté (ou avait déjà accepté).
export async function demanderPermission(): Promise<boolean> {
    const etat = await LocalNotifications.checkPermissions();
    if (etat.display === 'granted') return true;

    const reponse = await LocalNotifications.requestPermissions();
    return reponse.display === 'granted';
}

// Vrai si l'autorisation est déjà accordée (sans jamais la redemander).
async function permissionAccordee(): Promise<boolean> {
    const etat = await LocalNotifications.checkPermissions();
    return etat.display === 'granted';
}

// ---------- Annulation ----------

// Annule les RAPPELS programmés par cette application pour l'utilisateur connecté.
// Ne lance jamais d'erreur : on l'appelle aussi à la déconnexion, qui ne doit pas être bloquée.
export async function annulerTousLesRappels(): Promise<void> {
    try {
        const uid = auth.currentUser?.uid;
        if (!uid) return;

        const ids = lireJson<number[]>(cleIdsRappels(uid), []);
        if (ids.length > 0) {
            await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) });
        }
        localStorage.removeItem(cleIdsRappels(uid));
    } catch (e) {
        console.error('Annulation des rappels :', e);
    }
}

// ---------- Rappels + mises à jour des événements rejoints ----------

// Remet tout à jour pour qu'on corresponde EXACTEMENT aux événements rejoints.
// À appeler après : connexion, rejoindre/quitter, changement de la préférence
// "notifications", et quand un événement change.
//
// Principe :
//   1. notifications désactivées -> on annule les rappels et on s'arrête ;
//   2. on cherche tous les événements rejoints (requête sur TOUTES les sous-collections "participants") ;
//   3. pour chacun, on compare avec l'empreinte mémorisée : date/lieu changés ou événement supprimé
//      -> notification de mise à jour ;
//   4. on programme les rappels des événements à venir (en remplaçant les anciens).
export async function synchroniserRappels(): Promise<void> {
    try {
        const uid = auth.currentUser?.uid;
        if (!uid) return;

        // 1. Préférence de l'utilisateur
        const preferences = await lirePreferences();
        if (!preferences.notifications) {
            await annulerTousLesRappels();
            return;
        }
        if (!(await demanderPermission())) return;

        // 2. Mes participations : un document par événement rejoint.
        //    collectionGroup = "toutes les collections nommées participants, quel que soit l'événement".
        //    Cette requête demande une règle Firestore dédiée ET un index (voir firestore.rules).
        const participations = await getDocs(
            query(collectionGroup(db, 'participants'), where('uid', '==', uid))
        );

        const anciens = lireJson<Record<string, Empreinte>>(cleEmpreintes(uid), {});
        const nouveaux: Record<string, Empreinte> = {};
        const rappels: LocalNotificationSchema[] = [];
        const miseAJour: LocalNotificationSchema[] = [];
        const maintenant = Date.now();

        for (const participation of participations.docs) {
            // participation.ref.parent = la sous-collection "participants"
            // participation.ref.parent.parent = le document de l'événement
            const refEvenement = participation.ref.parent.parent;
            if (!refEvenement) continue;

            // "Je ne participe pas" : ni rappel ni suivi pour cet événement
            if (participation.data().statut === 'ne_participe_pas') continue;

            const eventId = refEvenement.id;
            const snap = await getDoc(refEvenement);
            const ancien = anciens[eventId];

            // --- Événement supprimé : on prévient une seule fois (l'empreinte disparaît ensuite) ---
            if (!snap.exists()) {
                if (ancien && ancien.fin > maintenant) {
                    miseAJour.push(
                        immediate('maj-' + eventId, 'Événement annulé', `« ${ancien.titre} » a été supprimé par son organisateur.`)
                    );
                }
                continue;
            }

            const e = snap.data();
            const debut = (e.debut as Timestamp).toDate();
            const fin = (e.fin as Timestamp).toDate();
            nouveaux[eventId] = { titre: e.titre, debut: debut.getTime(), fin: fin.getTime(), lieu: e.lieu };

            // --- Événement modifié : date ou lieu différents de la dernière fois ---
            if (ancien && fin.getTime() > maintenant) {
                const changements: string[] = [];
                if (ancien.debut !== debut.getTime() || ancien.fin !== fin.getTime()) {
                    changements.push(`Nouvelle date : ${formaterPeriode(debut, fin)}`);
                }
                if (ancien.lieu !== e.lieu) {
                    changements.push(`Nouveau lieu : ${e.lieu}`);
                }
                if (changements.length > 0) {
                    miseAJour.push(immediate('maj-' + eventId, `Événement modifié : ${e.titre}`, changements.join(' · '), eventId));
                }
            }

            // --- Rappels (seulement ceux qui sont encore dans le futur) ---
            for (const r of RAPPELS) {
                const heure = debut.getTime() - r.delai;
                if (heure <= maintenant) continue;

                rappels.push({
                    id: idNotification(`${r.cle}-${eventId}`),
                    title: r.cle === 'veille' ? `Demain : ${e.titre}` : `Dans 1 heure : ${e.titre}`,
                    body: `Commence à ${formaterHeure(debut)} · ${e.lieu}`,
                    schedule: { at: new Date(heure), allowWhileIdle: true },
                    extra: { eventId },
                });
            }
        }

        // 3. On remplace les anciens rappels par la liste à jour, et on affiche les mises à jour
        await annulerTousLesRappels();
        const tout = [...rappels, ...miseAJour];
        if (tout.length > 0) {
            await LocalNotifications.schedule({ notifications: tout });
        }

        // 4. On mémorise l'état actuel (APRÈS la programmation : si elle échoue, on réessaiera)
        ecrireJson(cleIdsRappels(uid), rappels.map((r) => r.id));
        ecrireJson(cleEmpreintes(uid), nouveaux);
    } catch (e) {
        // Une erreur de synchronisation ne doit jamais casser l'application
        console.error('Synchronisation des rappels :', e);
    }
}

// ---------- Invitation : être ajouté comme organisateur ----------

// Dans l'application, "inviter" quelqu'un = l'ajouter comme organisateur d'un événement.
// Cette fonction repère les événements où l'utilisateur est organisateur SANS en être le créateur,
// et le prévient UNE SEULE FOIS pour chacun.
// - evenements : la liste complète reçue de Firestore
// - actif : préférence "notifications" de l'utilisateur
// La toute première exécution sur un téléphone mémorise l'existant sans rien notifier
// (sinon on recevrait une notification pour chaque ancien événement).
export async function notifierInvitations(evenements: Evenement[], actif: boolean): Promise<void> {
    try {
        const uid = auth.currentUser?.uid;
        if (!uid) return;

        const cle = cleInvitations(uid);
        const premiereFois = localStorage.getItem(cle) === null;
        const dejaVus = new Set<string>(lireJson<string[]>(cle, []));
        const notifications: LocalNotificationSchema[] = [];

        for (const e of evenements) {
            const invite = e.createur_id !== uid && e.organisateurs.some((o) => o.uid === uid);
            if (!invite || dejaVus.has(e.id)) continue;

            dejaVus.add(e.id);
            if (premiereFois || !actif || e.fin <= new Date()) continue;

            const createur = e.organisateurs.find((o) => o.uid === e.createur_id)?.username ?? 'Un utilisateur';
            notifications.push(
                immediate('invitation-' + e.id, 'Invitation', `${createur} vous a ajouté comme organisateur de « ${e.titre} ».`, e.id)
            );
        }

        // On mémorise d'abord : même si l'affichage échoue, on ne renotifiera pas en boucle
        ecrireJson(cle, [...dejaVus]);

        if (notifications.length > 0 && (await permissionAccordee())) {
            await LocalNotifications.schedule({ notifications });
        }
    } catch (e) {
        console.error('Notification des invitations :', e);
    }
}

// ---------- Invitation reçue par e-mail ----------

// Prévient l'invité UNE SEULE FOIS pour chaque invitation « en attente » (onglet Invitations).
// Appelée par la barre d'onglets à chaque mise à jour de la liste « Mes invitations » :
// une invitation envoyée pendant que l'application était fermée est donc notifiée à l'ouverture.
// Les invitations sont mémorisées comme « vues » même si les notifications sont désactivées :
// les réactiver plus tard ne déclenche pas une avalanche d'anciennes notifications.
export async function notifierInvitationsRecues(invitations: Invitation[]): Promise<void> {
    try {
        const uid = auth.currentUser?.uid;
        if (!uid) return;

        const cle = cleInvitationsRecues(uid);
        const dejaVues = new Set<string>(lireJson<string[]>(cle, []));
        const nouvelles = invitations.filter(
            (i) => i.canal === 'email' && i.statut === 'en_attente' && !dejaVues.has(i.id)
        );
        if (nouvelles.length === 0) return;

        // On mémorise d'abord : même si l'affichage échoue, on ne renotifiera pas en boucle
        nouvelles.forEach((i) => dejaVues.add(i.id));
        ecrireJson(cle, [...dejaVues]);

        const preferences = await lirePreferences();
        if (!preferences.notifications || !(await permissionAccordee())) return;

        const aVenir = nouvelles.filter((i) => i.event_fin > new Date());
        if (aVenir.length === 0) return;

        await LocalNotifications.schedule({
            notifications: aVenir.map((i) =>
                immediate(
                    'invitation-email-' + i.id,
                    'Nouvelle invitation',
                    `${i.invite_par_nom || 'Un organisateur'} vous invite à « ${i.event_titre} ».`,
                    i.event_id
                )
            ),
        });
    } catch (e) {
        console.error('Notification des invitations reçues :', e);
    }
}

// ---------- Nouvel événement ----------

// Affiche tout de suite une notification pour un événement qui vient d'être créé.
// Appelée par la liste quand un NOUVEL événement arrive en temps réel.
// L'appelant vérifie déjà la préférence "notifications" et les catégories favorites.
export async function notifierNouvelEvenement(e: Evenement): Promise<void> {
    try {
        if (!(await permissionAccordee())) return; // pas d'autorisation : on ne redemande pas ici

        await LocalNotifications.schedule({
            notifications: [
                immediate('nouveau-' + e.id, 'Nouvel événement', `${e.titre} · ${libelleCategorie(e.categorie)} · ${e.lieu}`, e.id),
            ],
        });
    } catch (err) {
        console.error('Notification de nouvel événement :', err);
    }
}

// ---------- Test ----------

// Programme une notification dans 5 secondes : pratique pour vérifier que tout marche.
export async function envoyerNotificationTest(): Promise<void> {
    await LocalNotifications.schedule({
        notifications: [
            {
                id: idNotification('test'),
                title: 'EventMada',
                body: 'Les notifications fonctionnent !',
                schedule: { at: new Date(Date.now() + 5000) },
            },
        ],
    });
}

// ---------- Toucher une notification ----------

// Appelle "naviguer" avec l'id de l'événement quand l'utilisateur touche une notification.
// Branchée une seule fois, dans main.ts.
export function ecouterClicNotification(naviguer: (eventId: string) => void): void {
    LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const eventId = action.notification.extra?.eventId as string | undefined;
        if (eventId) naviguer(eventId);
    });
}