// ===== Fonctions d'affichage du profil =====

// "marie.rakoto" -> "MR" ; "Alina" -> "A"
export function initiales(nom: string): string {
    const mots = nom.split(/[ ._-]+/).filter(Boolean).slice(0, 2);
    return mots.map((m) => m[0].toLocaleUpperCase('fr')).join('') || '?';
}