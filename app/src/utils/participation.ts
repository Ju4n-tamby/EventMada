// ===== Règles et libellés de la participation (fonctions pures, sans Firebase ni Vue) =====
// Mêmes principes que format.ts et calendrier.ts : petites fonctions réutilisables et testables.
// Règle de base : SEUL "je participe" prend une place. "Peut-être" et "je ne participe pas" n'en prennent pas.
import type { StatutParticipation } from '@/types/eventmada';

// Les trois réponses possibles : clé stockée dans Firestore, texte du bouton,
// et titre du groupe dans la liste des participants.
export const LISTE_STATUTS: { cle: StatutParticipation; libelle: string; groupe: string }[] = [
    { cle: 'participe', libelle: 'Je participe', groupe: 'Participent' },
    { cle: 'peut_etre', libelle: 'Peut-être', groupe: 'Peut-être' },
    { cle: 'ne_participe_pas', libelle: 'Je ne participe pas', groupe: 'Ne participent pas' },
];

function prendUnePlace(statut: StatutParticipation | null): boolean {
    return statut === 'participe';
}

// Variation du nombre de places prises quand on passe d'une réponse à une autre.
// null = pas de réponse (avant de répondre, ou après avoir retiré sa réponse).
// Résultat : +1 (une place de plus), -1 (une place libérée) ou 0.
export function variationPlaces(
    ancien: StatutParticipation | null,
    nouveau: StatutParticipation | null
): number {
    return (prendUnePlace(nouveau) ? 1 : 0) - (prendUnePlace(ancien) ? 1 : 0);
}

// Reste-t-il au moins une place ? limite = null signifie "pas de limite" (événement ouvert).
export function resteDeLaPlace(nbParticipants: number, limite: number | null): boolean {
    return limite === null || nbParticipants < limite;
}