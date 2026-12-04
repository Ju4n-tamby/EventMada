// Accessibilité d'un événement :
// - ouvert : tout le monde peut participer, sans limite de places
// - ferme  : nombre de places limité (voir "limite")
export type AccesEvenement = 'ouvert' | 'ferme';

// Réponse d'un utilisateur à un événement
export type StatutParticipation = 'participe' | 'peut_etre' | 'ne_participe_pas';

export interface Organisateur {
    uid: string;
    username: string;
}

// Données saisies dans le formulaire (sans les photos ni le créateur, ajoutés par le service)
export interface EvenementForm {
    titre: string;
    description: string;
    categorie: string;      // concert, soiree, bal, vacances, autre
    lieu: string;
    debut: Date;            // Firestore convertit automatiquement un Date en Timestamp
    fin: Date;
    organisateurs: Organisateur[];
    acces: AccesEvenement;
    limite: number | null;  // nombre de places si l'événement est fermé, null s'il est ouvert
}

export interface Evenement extends EvenementForm {
    id: string;
    photos: string[];
    createur_id: string;
    nb_participants: number; // nombre de personnes qui ont répondu "je participe" (les places prises)
}

// Une réponse = un utilisateur qui a répondu à l'événement
// (stocké dans events/{id}/participants/{uid})
export interface Participant {
    uid: string;
    username: string;
    statut: StatutParticipation;
}


export type ThemePreference = 'light' | 'dark' | 'system';

export type CategorieEvenement =
    | 'concert'
    | 'soiree'
    | 'bal'
    | 'vacances'
    | 'autre';

export interface PreferencesUtilisateur {
    theme: ThemePreference;
    notifications: boolean;
    categories_favorites: CategorieEvenement[];
}

export const PREFERENCES_PAR_DEFAUT: PreferencesUtilisateur = {
    theme: 'system',
    notifications: true,
    categories_favorites: [],
};

// ===== Invitations =====

// Réponse de l'invité : en attente tant qu'il n'a rien choisi
export type StatutInvitation = 'en_attente' | 'acceptee' | 'refusee';

// Comment l'invitation est arrivée :
// - email : un organisateur a saisi l'adresse de l'invité
// - code  : l'invité a saisi le code d'invitation de l'événement
export type CanalInvitation = 'email' | 'code';

// Stockée dans invitations/{id événement}_{e-mail en minuscules}
// (cet identifiant fixe empêche les doublons et permet aux règles Firestore de retrouver
// l'invitation d'un utilisateur à partir de son adresse)
export interface Invitation {
    id: string;
    event_id: string;
    // Copie des infos de l'événement : la liste « Mes invitations » s'affiche sans lire chaque événement
    event_titre: string;
    event_debut: Date;
    event_fin: Date;
    event_lieu: string;
    email: string;
    canal: CanalInvitation;
    statut: StatutInvitation;
    invite_par: string;      // uid de l'organisateur ('' pour un code)
    invite_par_nom: string;  // nom de l'organisateur ('' pour un code)
    cree_le: number;         // millisecondes, pour trier
}