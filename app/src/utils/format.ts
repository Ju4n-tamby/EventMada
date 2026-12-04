// ===== Fonctions d'affichage réutilisables (liste, fiche, calendrier...) =====

import type { CategorieEvenement, Evenement } from '@/types/eventmada';
import { estMemeJour, jourDeLEvenement } from '@/utils/calendrier';

// ---------- Dates ----------

// Ex. : "sam. 20 décembre 2026"
export function formaterDate(d: Date): string {
    return d.toLocaleDateString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

// Ex. : "18:00"
export function formaterHeure(d: Date): string {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

// Affiche la période d'un événement :
// - même jour : "sam. 20 décembre 2026, 18:00 – 22:00"
// - sur plusieurs jours : "sam. 20 décembre 2026 18:00 → dim. 21 décembre 2026 02:00"
export function formaterPeriode(debut: Date, fin: Date): string {
    if (estMemeJour(debut, fin)) {
        return `${formaterDate(debut)}, ${formaterHeure(debut)} – ${formaterHeure(fin)}`;
    }
    return `${formaterDate(debut)} ${formaterHeure(debut)} → ${formaterDate(fin)} ${formaterHeure(fin)}`;
}

// Texte du bloc horaire d'un événement POUR UN JOUR PRÉCIS (liste du calendrier) :
// - événement d'un jour           : haut "18:00",     bas "22:00"
// - événement sur plusieurs jours : 1er jour  -> haut "18:00",    bas "Jour 1/3"
//                                   jours du milieu -> haut "Journée", bas "Jour 2/3"
//                                   dernier jour -> haut "→ 02:00", bas "Jour 3/3"
export function horaireDuJour(evenement: Evenement, jour: Date): { haut: string; bas: string } {
    const { numero, total } = jourDeLEvenement(evenement, jour);

    if (total === 1) {
        return { haut: formaterHeure(evenement.debut), bas: formaterHeure(evenement.fin) };
    }

    const bas = `Jour ${numero}/${total}`;
    if (numero === 1) return { haut: formaterHeure(evenement.debut), bas };
    if (numero === total) return { haut: `→ ${formaterHeure(evenement.fin)}`, bas };
    return { haut: 'Journée', bas };
}

// ---------- Catégories ----------

// Liste ordonnée des catégories : clé stockée dans Firestore + texte affiché.
// Exportée pour être réutilisée (page des préférences, formulaire, filtres...).
export const LISTE_CATEGORIES: { cle: CategorieEvenement; libelle: string }[] = [
    { cle: 'concert', libelle: 'Concert' },
    { cle: 'soiree', libelle: 'Soirée' },
    { cle: 'bal', libelle: 'Bal' },
    { cle: 'vacances', libelle: 'Vacances' },
    { cle: 'autre', libelle: 'Autre' },
];

export function libelleCategorie(cle: string): string {
    // si la clé est inconnue, on l'affiche telle quelle
    return LISTE_CATEGORIES.find((c) => c.cle === cle)?.libelle ?? cle;
}

// ---------- Images ----------

// Demande à Cloudinary une version redimensionnée et allégée de l'image
// (largeur donnée, qualité et format automatiques) : liste plus rapide sur mobile.
// Seules les URLs Cloudinary (contenant "/upload/") sont modifiées.
export function miniature(url: string, largeur = 800): string {
    if (!url.includes('/upload/')) return url;
    return url.replace('/upload/', `/upload/w_${largeur},q_auto,f_auto/`);
}