import { auth, db } from '@/firebase';
import {
    doc,
    getDoc,
    updateDoc,
} from 'firebase/firestore';

import {
    PreferencesUtilisateur,
    PREFERENCES_PAR_DEFAUT,
} from '@/types/eventmada';

// Récupérer les préférences de l'utilisateur connecté
export async function lirePreferences(): Promise<PreferencesUtilisateur> {
    const uid = auth.currentUser?.uid;

    if (!uid) {
        throw new Error('Utilisateur non connecté');
    }

    const ref = doc(db, 'users', uid);
    const snapshot = await getDoc(ref);

    if (!snapshot.exists()) {
        throw new Error('Profil utilisateur introuvable');
    }

    const donnees = snapshot.data();
    const preferences = donnees.preferences;

    // Compatibilité avec les anciens comptes
    // qui possèdent encore preferences: []
    if (!preferences || Array.isArray(preferences)) {
        return { ...PREFERENCES_PAR_DEFAUT };
    }

    return {
        ...PREFERENCES_PAR_DEFAUT,
        ...preferences,
        categories_favorites: Array.isArray(preferences.categories_favorites)
            ? preferences.categories_favorites
            : [],
    };
}


export async function modifierPreferences(
    modifications: Partial<PreferencesUtilisateur>
): Promise<void> {
    const uid = auth.currentUser?.uid;

    if (!uid) {
        throw new Error('Utilisateur non connecté');
    }

    const ref = doc(db, 'users', uid);
    const snapshot = await getDoc(ref);

    if (!snapshot.exists()) {
        throw new Error('Profil utilisateur introuvable');
    }

    const preferencesActuelles = snapshot.data().preferences;

    // Migration des anciens comptes
    if (!preferencesActuelles || Array.isArray(preferencesActuelles)) {
        await updateDoc(ref, {
            preferences: {
                ...PREFERENCES_PAR_DEFAUT,
                ...modifications,
            },
        });
        return;
    }

    // Mise à jour ciblée pour les comptes récents
    const misesAJour: Record<string, unknown> = {};

    for (const [cle, valeur] of Object.entries(modifications)) {
        misesAJour[`preferences.${cle}`] = valeur;
    }

    await updateDoc(ref, misesAJour);
}


// Nom d'utilisateur et e-mail du compte connecté (affichés dans les réglages)
export interface ProfilUtilisateur {
    username: string;
    email: string;
}

export async function lireProfil(): Promise<ProfilUtilisateur> {
    const user = auth.currentUser;

    if (!user) {
        throw new Error('Utilisateur non connecté');
    }

    const snapshot = await getDoc(doc(db, 'users', user.uid));
    const email = (user.email ?? '').toLowerCase();

    return {
        // Sans nom enregistré, on retombe sur le début de l'adresse e-mail
        username: (snapshot.data()?.username as string | undefined) || email.split('@')[0] || 'Utilisateur',
        email,
    };
}
 