// ===== Logique de dates du calendrier (fonctions pures, sans Firebase ni Vue) =====
// Même rôle que format.ts : des petites fonctions réutilisables, testables à part.
// La page CalendarPage.vue ne contient plus aucun calcul de date : elle appelle ces fonctions.
import type { Evenement } from '@/types/eventmada';

// ---------- Jours ----------

// Le jour à 00:00 (heure locale)
export function debutDeJour(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Le lendemain à 00:00. On passe par le calendrier (getDate() + 1) plutôt que "+ 24 h",
// ce qui reste correct même les jours de changement d'heure.
export function jourSuivant(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

// Vrai si les deux dates tombent le même jour (année, mois et jour identiques)
export function estMemeJour(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear()
        && a.getMonth() === b.getMonth()
        && a.getDate() === b.getDate();
}

// Nombre de jours entiers entre deux jours (a et b sont des "débuts de jour")
function joursEntre(a: Date, b: Date): number {
    return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

// ---------- Grille du mois ----------

// Les 42 jours (6 semaines) affichés pour un mois, en commençant par le lundi
// de la semaine du 1er : ils incluent la fin du mois précédent et le début du suivant.
export function joursDuMois(mois: Date): Date[] {
    const premier = new Date(mois.getFullYear(), mois.getMonth(), 1);
    const decalage = (premier.getDay() + 6) % 7; // getDay() : 0 = dimanche -> on veut lundi = 0

    const jours: Date[] = [];
    for (let i = 0; i < 42; i++) {
        jours.push(new Date(premier.getFullYear(), premier.getMonth(), 1 - decalage + i));
    }
    return jours;
}

// ---------- Événements d'un jour ----------

// Vrai si l'événement se déroule, même en partie, pendant ce jour.
// Un événement du 20 à 22:00 au 21 à 02:00 couvre donc le 20 ET le 21.
// Règle : il commence avant la fin du jour ET se termine après le début du jour.
// Cas limite voulu : un événement qui finit pile à minuit n'apparaît pas le jour suivant.
export function evenementCouvreJour(evenement: Evenement, jour: Date): boolean {
    return evenement.debut < jourSuivant(jour) && evenement.fin > debutDeJour(jour);
}

// Les événements d'un jour, du plus tôt au plus tard
export function evenementsDuJour(evenements: Evenement[], jour: Date): Evenement[] {
    return evenements
        .filter((e) => evenementCouvreJour(e, jour))
        .sort((a, b) => a.debut.getTime() - b.debut.getTime());
}

// Position d'un jour dans un événement : { numero: 2, total: 3 } = "jour 2 sur 3".
// Un événement d'une seule journée donne { numero: 1, total: 1 }.
export function jourDeLEvenement(evenement: Evenement, jour: Date): { numero: number; total: number } {
    const premier = debutDeJour(evenement.debut);
    // "fin - 1 ms" : un événement qui finit pile à minuit ne compte pas le jour suivant
    const dernier = debutDeJour(new Date(evenement.fin.getTime() - 1));

    const total = Math.max(1, joursEntre(premier, dernier) + 1);
    const numero = Math.min(total, Math.max(1, joursEntre(premier, debutDeJour(jour)) + 1));
    return { numero, total };
}