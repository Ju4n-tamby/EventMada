import { ref } from 'vue';
import { onAuthStateChanged } from 'firebase/auth';

import { auth } from '@/firebase';
import {
    lirePreferences,
    modifierPreferences
} from '@/services/preferenceService';

import type { ThemePreference } from '@/types/eventmada';

// Thème actuellement utilisé
const theme = ref<ThemePreference>('system');

// Vrai quand l'affichage est réellement sombre (utile pour l'icône du bouton de thème)
const sombre = ref(false);

// Choix mémorisé sur l'appareil pour les écrans sans compte (page de connexion)
const CLE_THEME_LOCAL = 'eventmada-theme';

function lireThemeLocal(): ThemePreference {
    try {
        const valeur = localStorage.getItem(CLE_THEME_LOCAL);
        return valeur === 'light' || valeur === 'dark' ? valeur : 'system';
    } catch {
        return 'system';
    }
}

const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

let initialisationFaite = false;
let dernierUid: string | null = null;

// Appliquer visuellement le thème
function appliquerClasseTheme(choix: ThemePreference): void {
    const estSombre =
        choix === 'dark' ||
        (choix === 'system' && mediaQuery.matches);

    sombre.value = estSombre;

    document.documentElement.classList.toggle(
        'ion-palette-dark',
        estSombre
    );
}

// Modifier le thème localement
function appliquerTheme(choix: ThemePreference): void {
    theme.value = choix;
    appliquerClasseTheme(choix);
}

// Charger le thème depuis Firebase
async function chargerTheme(uid: string): Promise<void> {
    try {
        const preferences = await lirePreferences();

        // Éviter d'appliquer les préférences d'un ancien compte
        if (auth.currentUser?.uid !== uid) return;

        appliquerTheme(preferences.theme);

    } catch (erreur) {
        console.error(
            'Erreur lors du chargement du thème :',
            erreur
        );

        appliquerTheme('system');
    }
}

// Initialiser la gestion globale du thème
export async function initialiserTheme(): Promise<void> {
    if (initialisationFaite) return;

    initialisationFaite = true;

    mediaQuery.addEventListener('change', () => {
        if (theme.value === 'system') {
            appliquerClasseTheme('system');
        }
    });

    const utilisateur = auth.currentUser;

    dernierUid = utilisateur?.uid ?? null;

    if (utilisateur) {
        await chargerTheme(utilisateur.uid);
    } else {
        appliquerTheme(lireThemeLocal());
    }

    // Suivre les connexions et déconnexions
    onAuthStateChanged(auth, async (user) => {
        const uid = user?.uid ?? null;

        if (uid === dernierUid) return;

        dernierUid = uid;

        if (user) {
            await chargerTheme(user.uid);
        } else {
            appliquerTheme(lireThemeLocal());
        }
    });
}

// Modifier et sauvegarder le thème
async function changerTheme(
    nouveauTheme: ThemePreference
): Promise<void> {
    const ancienTheme = theme.value;

    appliquerTheme(nouveauTheme);

    try {
        await modifierPreferences({
            theme: nouveauTheme
        });
    } catch (erreur) {
        appliquerTheme(ancienTheme);
        throw erreur;
    }
}

// Bascule clair <-> sombre SANS compte (page de connexion) :
// rien n'est envoyé à Firebase, le choix est gardé sur l'appareil.
function basculerThemeLocal(): void {
    const nouveau: ThemePreference = sombre.value ? 'light' : 'dark';
    appliquerTheme(nouveau);
    try {
        localStorage.setItem(CLE_THEME_LOCAL, nouveau);
    } catch {
        // stockage indisponible : le thème reste appliqué pour cette session
    }
}

// Composable utilisable dans les pages Vue
export function useTheme() {
    return {
        theme,
        sombre,
        changerTheme,
        basculerThemeLocal
    };
}