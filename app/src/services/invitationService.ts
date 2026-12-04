// ===== Service des invitations (Firestore + partage Capacitor) =====
//
// Deux façons d'inviter :
//   1. Par e-mail : l'organisateur saisit une adresse -> document invitations/{eventId}_{email}
//      (statut « en_attente »). L'invité la retrouve dans « Mes invitations » en se connectant
//      avec cette adresse. AUCUN e-mail n'est envoyé.
//   2. Par code   : chaque événement a un code secret (collection codes). L'organisateur le partage
//      (WhatsApp, SMS...). L'invité le saisit : son invitation est créée directement « acceptée ».
//
// Pour un événement FERMÉ, une invitation acceptée est nécessaire pour répondre
// (voir firestore.rules : fonction invitationAcceptee).
import { auth, db } from '@/firebase';
import {
    collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch,
    onSnapshot, query, where, limit, serverTimestamp, Timestamp,
    type DocumentData, type Unsubscribe,
} from 'firebase/firestore';
import { Share } from '@capacitor/share';
import { repondre, quitter, trouverUtilisateurParEmail } from '@/services/eventService';
import { formaterPeriode } from '@/utils/format';
import type { Evenement, Invitation } from '@/types/eventmada';

// ---------- Outils ----------

const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normaliserEmail(email: string): string {
    return email.trim().toLowerCase();
}

export function emailValide(email: string): boolean {
    return EMAIL_VALIDE.test(email);
}

// Adresse du compte connecté, en minuscules (lance 'non-connecte' sinon)
function monEmail(): string {
    const email = auth.currentUser?.email;
    if (!email) throw new Error('non-connecte');
    return email.toLowerCase();
}

// Identifiant fixe d'une invitation : un seul document par (événement, adresse)
function idInvitation(eventId: string, email: string): string {
    return `${eventId}_${email}`;
}

function estOrganisateur(e: Evenement, uid: string): boolean {
    return e.createur_id === uid || e.organisateurs.some((o) => o.uid === uid);
}

async function lireNomUtilisateur(uid: string): Promise<string> {
    const profil = await getDoc(doc(db, 'users', uid));
    return (profil.data()?.username as string | undefined) ?? 'Utilisateur';
}

// Document Firestore -> objet Invitation
function versInvitation(id: string, data: DocumentData): Invitation {
    return {
        id,
        event_id: data.event_id,
        event_titre: data.event_titre,
        event_debut: (data.event_debut as Timestamp).toDate(),
        event_fin: (data.event_fin as Timestamp).toDate(),
        event_lieu: data.event_lieu,
        email: data.email,
        canal: data.canal ?? 'email',
        statut: data.statut,
        invite_par: data.invite_par ?? '',
        invite_par_nom: data.invite_par_nom ?? '',
        // created_at est null un instant, juste après l'écriture, tant que le serveur n'a pas répondu
        cree_le: (data.created_at as Timestamp | null)?.toMillis() ?? Date.now(),
    };
}

function plusRecentesDAbord(liste: Invitation[]): Invitation[] {
    return [...liste].sort((a, b) => b.cree_le - a.cree_le);
}

// ---------- Invitation par e-mail (côté organisateur) ----------

// Erreurs lancées : 'non-connecte', 'email-invalide', 'pas-organisateur', 'evenement-termine',
// 'soi-meme', 'deja-organisateur', 'deja-invite'.
export async function inviterParEmail(evenement: Evenement, emailSaisi: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) throw new Error('non-connecte');

    const email = normaliserEmail(emailSaisi);
    if (!emailValide(email)) throw new Error('email-invalide');
    if (!estOrganisateur(evenement, user.uid)) throw new Error('pas-organisateur');
    if (evenement.fin <= new Date()) throw new Error('evenement-termine');
    if (email === (user.email ?? '').toLowerCase()) throw new Error('soi-meme');

    // Un organisateur n'a pas besoin d'invitation : si l'adresse est celle d'un compte organisateur, on refuse
    const compte = await trouverUtilisateurParEmail(email);
    if (compte && estOrganisateur(evenement, compte.uid)) throw new Error('deja-organisateur');

    const ref = doc(db, 'invitations', idInvitation(evenement.id, email));
    const existante = await getDoc(ref);
    if (existante.exists()) {
        // Déjà invité (en attente ou accepté) : rien à refaire
        if (existante.data().statut !== 'refusee') throw new Error('deja-invite');
        // Invitation refusée : on la supprime pour la remplacer par une nouvelle, « en attente »
        await deleteDoc(ref);
    }

    await setDoc(ref, {
        event_id: evenement.id,
        event_titre: evenement.titre,
        event_debut: evenement.debut,
        event_fin: evenement.fin,
        event_lieu: evenement.lieu,
        email,
        canal: 'email',
        statut: 'en_attente',
        invite_par: user.uid,
        invite_par_nom: await lireNomUtilisateur(user.uid),
        created_at: serverTimestamp(),
    });
}

// Invitations envoyées pour un événement (réservé aux organisateurs par les règles Firestore)
export function ecouterInvitationsEvenement(
    eventId: string,
    onData: (liste: Invitation[]) => void,
    onError: (e: any) => void
): Unsubscribe {
    const q = query(collection(db, 'invitations'), where('event_id', '==', eventId));
    return onSnapshot(
        q,
        (snap) => onData(plusRecentesDAbord(snap.docs.map((d) => versInvitation(d.id, d.data())))),
        onError
    );
}

// L'organisateur retire une invitation (ou l'accès obtenu avec le code)
export async function annulerInvitation(id: string): Promise<void> {
    await deleteDoc(doc(db, 'invitations', id));
}

// ---------- Mes invitations (côté invité) ----------

// Toutes les invitations adressées à l'e-mail du compte connecté, en temps réel
export function ecouterMesInvitations(
    onData: (liste: Invitation[]) => void,
    onError: (e: any) => void
): Unsubscribe {
    const email = auth.currentUser?.email?.toLowerCase();
    if (!email) {
        onData([]);
        return () => {};
    }
    const q = query(collection(db, 'invitations'), where('email', '==', email));
    return onSnapshot(
        q,
        (snap) => onData(plusRecentesDAbord(snap.docs.map((d) => versInvitation(d.id, d.data())))),
        onError
    );
}

// Mon invitation à UN événement (null s'il n'y en a pas) : sert à la fiche de l'événement
export function ecouterMonInvitation(
    eventId: string,
    onData: (inv: Invitation | null) => void,
    onError: (e: any) => void
): Unsubscribe {
    const email = auth.currentUser?.email?.toLowerCase();
    if (!email) {
        onData(null);
        return () => {};
    }
    return onSnapshot(
        doc(db, 'invitations', idInvitation(eventId, email)),
        (snap) => onData(snap.exists() ? versInvitation(snap.id, snap.data()) : null),
        onError
    );
}

// Accepte l'invitation, puis enregistre « Je participe » s'il reste de la place.
// Résultat : 'inscrit', ou 'complet' / 'termine' (invitation acceptée mais pas de place prise).
export async function accepterInvitation(inv: Pick<Invitation, 'id' | 'event_id'>): Promise<'inscrit' | 'complet' | 'termine'> {
    await updateDoc(doc(db, 'invitations', inv.id), { statut: 'acceptee', repondu_at: serverTimestamp() });
    try {
        await repondre(inv.event_id, 'participe');
        return 'inscrit';
    } catch (e: any) {
        if (e.message === 'complet') return 'complet';
        if (e.message === 'evenement-termine') return 'termine';
        throw e;
    }
}

// Refuse l'invitation. Si l'invité avait déjà une réponse, elle est retirée (sa place est libérée).
export async function refuserInvitation(inv: Pick<Invitation, 'id' | 'event_id'>): Promise<void> {
    await updateDoc(doc(db, 'invitations', inv.id), { statut: 'refusee', repondu_at: serverTimestamp() });
    try {
        await quitter(inv.event_id);
    } catch (e) {
        console.error('Retrait de la réponse :', e); // le refus est enregistré : on ne bloque pas
    }
}

// ---------- Code d'invitation ----------
// Le code est un secret : il vit dans codes/{code}, que n'importe qui peut LIRE s'il connaît le code
// (get) mais que personne ne peut LISTER (sauf les organisateurs, pour retrouver le code de leur événement).
// On ne le met donc surtout pas dans le document de l'événement, lisible par tous.

// 8 caractères parmi 31 : sans 0/O ni 1/I/L, faciles à dicter ou à recopier (31^8 ≈ 850 milliards de codes)
const ALPHABET_CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LONGUEUR_CODE = 8;

function nouveauCode(): string {
    const octets = new Uint8Array(LONGUEUR_CODE);
    crypto.getRandomValues(octets);
    return Array.from(octets, (o) => ALPHABET_CODE[o % ALPHABET_CODE.length]).join('');
}

// Ce que l'utilisateur a tapé -> code propre : majuscules, sans tiret ni espace
export function normaliserCode(saisie: string): string {
    return saisie.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// "ABCD1234" -> "ABCD-1234" (affichage)
export function formaterCode(code: string): string {
    return code.length === LONGUEUR_CODE ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

// Mise en forme PENDANT la frappe. Si l'utilisateur colle tout le message reçu,
// on retrouve le code qu'il contient (format ABCD-1234).
export function formaterSaisieCode(saisie: string): string {
    if (saisie.length > 12) {
        const trouve = saisie.match(/\b[A-Za-z0-9]{4}-[A-Za-z0-9]{4}\b/);
        if (trouve) saisie = trouve[0];
    }
    const code = normaliserCode(saisie).slice(0, LONGUEUR_CODE);
    return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

// Le code actuel d'un événement (null s'il n'en a pas encore). Réservé aux organisateurs.
async function lireCode(eventId: string): Promise<string | null> {
    const snap = await getDocs(query(collection(db, 'codes'), where('event_id', '==', eventId), limit(1)));
    return snap.empty ? null : snap.docs[0].id;
}

// Cherche un code libre (une collision est quasi impossible, mais on vérifie)
async function codeLibre(): Promise<string> {
    for (let essai = 0; essai < 5; essai++) {
        const code = nouveauCode();
        if (!(await getDoc(doc(db, 'codes', code))).exists()) return code;
    }
    throw new Error('code-indisponible');
}

// Retourne le code de l'événement, en le créant la première fois.
export async function codeInvitation(eventId: string): Promise<string> {
    const user = auth.currentUser;
    if (!user) throw new Error('non-connecte');

    const existant = await lireCode(eventId);
    if (existant) return existant;

    const code = await codeLibre();
    await setDoc(doc(db, 'codes', code), {
        event_id: eventId,
        created_by: user.uid,
        created_at: serverTimestamp(),
    });
    return code;
}

// Remplace le code (si l'ancien a fuité) : l'ancien cesse de fonctionner,
// mais ceux qui l'ont déjà utilisé gardent leur accès (leur invitation existe déjà).
export async function renouvelerCode(eventId: string): Promise<string> {
    const user = auth.currentUser;
    if (!user) throw new Error('non-connecte');

    const ancien = await lireCode(eventId);
    const code = await codeLibre();

    // Les deux écritures réussissent ensemble ou pas du tout
    const lot = writeBatch(db);
    if (ancien) lot.delete(doc(db, 'codes', ancien));
    lot.set(doc(db, 'codes', code), { event_id: eventId, created_by: user.uid, created_at: serverTimestamp() });
    await lot.commit();
    return code;
}

// Message d'invitation, prêt à envoyer par WhatsApp, SMS, e-mail...
export function messageInvitation(e: Evenement, code: string): string {
    return [
        `Tu es invité(e) à « ${e.titre} » !`,
        formaterPeriode(e.debut, e.fin),
        e.lieu,
        '',
        `Code d'invitation : ${formaterCode(code)}`,
        "Dans EventMada : onglet Invitations › « Rejoindre avec un code ».",
    ].join('\n');
}

// Ouvre la feuille de partage du téléphone (@capacitor/share).
// Résultat : 'partage', 'annule' (l'utilisateur a fermé la feuille), ou 'copie'
// (navigateur sans partage : le message est copié dans le presse-papiers).
export async function partagerInvitation(e: Evenement, code: string): Promise<'partage' | 'annule' | 'copie'> {
    const texte = messageInvitation(e, code);
    try {
        const { value: partageDisponible } = await Share.canShare();
        if (partageDisponible) {
            await Share.share({ title: `Invitation : ${e.titre}`, text: texte, dialogTitle: 'Inviter des personnes' });
            return 'partage';
        }
        await navigator.clipboard.writeText(texte);
        return 'copie';
    } catch (err: any) {
        if (/cancel/i.test(err?.message ?? '')) return 'annule';
        throw err;
    }
}

// ---------- Rejoindre avec un code (côté invité) ----------

// Vérifie le code et donne accès à l'événement : crée (ou accepte) l'invitation de l'utilisateur.
// Retourne l'identifiant de l'événement, pour ouvrir sa fiche.
// Erreurs lancées : 'non-connecte', 'code-invalide', 'code-inconnu', 'evenement-introuvable', 'evenement-termine'.
export async function rejoindreAvecCode(saisie: string): Promise<string> {
    const user = auth.currentUser;
    if (!user) throw new Error('non-connecte');

    const code = normaliserCode(saisie);
    if (code.length !== LONGUEUR_CODE) throw new Error('code-invalide');

    const snapCode = await getDoc(doc(db, 'codes', code));
    if (!snapCode.exists()) throw new Error('code-inconnu');
    const eventId = snapCode.data().event_id as string;

    const snapEvenement = await getDoc(doc(db, 'events', eventId));
    if (!snapEvenement.exists()) throw new Error('evenement-introuvable');
    const ev = snapEvenement.data();
    if ((ev.fin as Timestamp).toDate() <= new Date()) throw new Error('evenement-termine');

    // Un organisateur n'a pas besoin d'invitation : on ouvre simplement la fiche
    if (ev.createur_id === user.uid || (ev.organisateurs_ids ?? []).includes(user.uid)) return eventId;

    const email = monEmail();
    const ref = doc(db, 'invitations', idInvitation(eventId, email));
    const existante = await getDoc(ref);

    if (existante.exists()) {
        // Déjà invité par e-mail (ou déjà passé par ici) : le code vaut acceptation
        if (existante.data().statut !== 'acceptee') {
            await updateDoc(ref, { statut: 'acceptee', repondu_at: serverTimestamp() });
        }
    } else {
        await setDoc(ref, {
            event_id: eventId,
            event_titre: ev.titre,
            event_debut: ev.debut,
            event_fin: ev.fin,
            event_lieu: ev.lieu,
            email,
            canal: 'code',
            code, // preuve : les règles Firestore vérifient que ce code existe vraiment pour cet événement
            statut: 'acceptee',
            invite_par: '',
            invite_par_nom: '',
            created_at: serverTimestamp(),
        });
    }
    return eventId;
}