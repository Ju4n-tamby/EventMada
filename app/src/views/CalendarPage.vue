<template>
  <ion-page>
    <ion-content :fullscreen="true" class="calendar-page">
      <header class="calendar-hero">
        <p class="surtitre">ORGANISEZ VOS SORTIES</p>
        <h1>Calendrier</h1>
        <p class="intro">Retrouvez les événements à venir en un coup d'œil.</p>
      </header>

      <main class="calendar-content">
        <section class="calendar-card">
          <div class="month-nav">
            <ion-button fill="clear" aria-label="Mois précédent" @click="changerMois(-1)">
              <ion-icon :icon="chevronBackOutline" slot="icon-only" />
            </ion-button>
            <h2>{{ moisActuel }}</h2>
            <ion-button fill="clear" aria-label="Mois suivant" @click="changerMois(1)">
              <ion-icon :icon="chevronForwardOutline" slot="icon-only" />
            </ion-button>
          </div>

          <div class="calendar-grid" role="grid" aria-label="Calendrier mensuel">
            <span v-for="jour in joursSemaine" :key="jour" class="jour-semaine">{{ jour }}</span>
            <button
                v-for="jour in joursCalendrier"
                :key="jour.date.getTime()"
                type="button"
                class="jour"
                :class="{
                  'hors-mois': !jour.dansMois,
                  'aujourd-hui': jour.aujourdHui,
                  'selectionne': estMemeJour(jour.date, jourSelectionne),
                  'a-evenement': jour.aEvenement,
                }"
                :aria-label="libelleJour(jour.date)"
                :aria-pressed="estMemeJour(jour.date, jourSelectionne)"
                @click="jourSelectionne = jour.date"
            >
              <span>{{ jour.date.getDate() }}</span>
              <i v-if="jour.aEvenement" aria-hidden="true" />
            </button>
          </div>
          <div class="legende"><span /> Événement prévu</div>
        </section>

        <section class="liste-jour">
          <div class="titre-section">
            <div>
              <p class="surtitre">VOTRE PROGRAMME</p>
              <h2>{{ jourSelectionne.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) }}</h2>
            </div>
            <span class="compteur">{{ programme.length }}</span>
          </div>

          <div v-if="chargement" class="etat"><ion-spinner /></div>
          <p v-else-if="erreur" class="etat erreur">{{ erreur }}</p>
          <p v-else-if="!programme.length" class="vide">
            Aucun événement prévu ce jour-là.
          </p>
          <article
              v-for="{ evenement, horaire } in programme"
              :key="evenement.id"
              class="carte-evenement"
              @click="router.push(`/events/${evenement.id}`)"
          >
            <div class="heure">
              <strong>{{ horaire.haut }}</strong>
              <span>{{ horaire.bas }}</span>
            </div>
            <div class="separateur" />
            <div class="infos">
              <span>{{ libelleCategorie(evenement.categorie) }}</span>
              <h3>{{ evenement.titre }}</h3>
              <p>📍 {{ evenement.lieu }}</p>
            </div>
            <ion-icon :icon="chevronForwardOutline" class="fleche" aria-hidden="true" />
          </article>
        </section>
      </main>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  IonPage, IonContent, IonButton, IonIcon, IonSpinner,
} from '@ionic/vue';
import { chevronBackOutline, chevronForwardOutline } from 'ionicons/icons';
import { ecouterEvenements } from '@/services/eventService';
import { libelleCategorie, horaireDuJour } from '@/utils/format';
import {
  estMemeJour, evenementCouvreJour, evenementsDuJour, joursDuMois,
} from '@/utils/calendrier';
import type { Evenement } from '@/types/eventmada';

const router = useRouter();
const aujourdhui = new Date();
const moisAffiche = ref(new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1));
const jourSelectionne = ref(new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate()));
const evenements = ref<Evenement[]>([]);
const chargement = ref(true);
const erreur = ref('');
const joursSemaine = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const moisActuel = computed(() => moisAffiche.value.toLocaleDateString('fr-FR', {
  month: 'long',
  year: 'numeric',
}));

// Les 42 cases de la grille. "aEvenement" est vrai pour TOUS les jours couverts par un
// événement : un événement sur 2 jours affiche donc un point sur chacun des 2 jours.
const joursCalendrier = computed(() =>
    joursDuMois(moisAffiche.value).map((date) => ({
      date,
      dansMois: date.getMonth() === moisAffiche.value.getMonth(),
      aujourdHui: estMemeJour(date, aujourdhui),
      aEvenement: evenements.value.some((evenement) => evenementCouvreJour(evenement, date)),
    }))
);

// Le programme du jour sélectionné : chaque événement avec son horaire pour CE jour
// (ex. "Jour 2/3" pour un événement qui dure 3 jours).
const programme = computed(() =>
    evenementsDuJour(evenements.value, jourSelectionne.value).map((evenement) => ({
      evenement,
      horaire: horaireDuJour(evenement, jourSelectionne.value),
    }))
);

// Texte lu par les lecteurs d'écran pour chaque jour de la grille
function libelleJour(date: Date): string {
  const nombre = evenements.value.filter((evenement) => evenementCouvreJour(evenement, date)).length;
  const libelle = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return nombre ? `${libelle}, ${nombre} événement${nombre > 1 ? 's' : ''}` : libelle;
}

function changerMois(delta: number) {
  moisAffiche.value = new Date(moisAffiche.value.getFullYear(), moisAffiche.value.getMonth() + delta, 1);
  jourSelectionne.value = new Date(moisAffiche.value.getFullYear(), moisAffiche.value.getMonth(), 1);
}

let arreter: (() => void) | null = null;
onMounted(() => {
  arreter = ecouterEvenements(
      (liste) => {
        evenements.value = liste;
        chargement.value = false;
      },
      (e: any) => {
        console.error(e);
        erreur.value = e.code === 'permission-denied'
            ? 'Accès refusé : vérifiez votre connexion.'
            : 'Impossible de charger les événements.';
        chargement.value = false;
      }
  );
});
onUnmounted(() => arreter?.());
</script>

<style scoped>
.calendar-page {
  --background: var(--ion-background-color, #f7f8fc);
}
.calendar-hero {
  padding: calc(env(safe-area-inset-top) + 26px) 22px 40px;
  border-radius: 0 0 28px 28px;
  background:
      radial-gradient(ellipse at 100% 0%, rgba(119, 111, 255, 0.3), transparent 44%),
      linear-gradient(145deg, #141b52, #222e76 68%, #303b91);
  color: #fff;
}
.surtitre {
  margin: 0;
  color: var(--ion-color-primary);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.calendar-hero .surtitre {
  color: #f5b843;
}
.calendar-hero h1 {
  margin: 6px 0 4px;
  font-size: 28px;
  font-weight: 700;
}
.intro {
  margin: 0;
  color: rgba(255, 255, 255, 0.75);
  font-size: 13px;
}
.calendar-content {
  padding: 18px 17px calc(28px + env(safe-area-inset-bottom));
  margin-top: -1px;
}
.calendar-card {
  padding: 14px 14px 12px;
  border-radius: 22px;
  background: var(--em-surface, #fff);
  box-shadow: 0 8px 25px rgba(31, 39, 90, 0.08);
}
.month-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 11px;
}
.month-nav h2 {
  margin: 0;
  color: var(--em-text, #1c1f33);
  font-size: 16px;
  font-weight: 700;
  text-transform: capitalize;
}
.month-nav ion-button {
  --color: var(--ion-color-primary);
  width: 34px;
  height: 34px;
  margin: 0;
}
.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  justify-items: center;
  row-gap: 5px;
}
.jour-semaine {
  padding: 6px 0;
  color: var(--ion-color-medium);
  font-size: 10px;
  font-weight: 500;
}
.jour {
  position: relative;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--em-text, #1c1f33);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.jour.hors-mois {
  color: var(--ion-color-medium);
  opacity: 0.48;
}
.jour.aujourd-hui:not(.selectionne) {
  box-shadow: inset 0 0 0 1px var(--ion-color-primary);
  color: var(--ion-color-primary);
  font-weight: 700;
}
.jour.selectionne {
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
  font-weight: 700;
}
.jour i {
  position: absolute;
  bottom: 4px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #f5a524;
}
.jour.selectionne i {
  background: #fff;
}
.legende {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 12px 4px 0;
  color: var(--ion-color-medium);
  font-size: 10px;
}
.legende span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f5a524;
}
.liste-jour {
  margin-top: 25px;
}
.titre-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 2px 14px;
}
.titre-section h2 {
  margin: 3px 0 0;
  color: var(--em-text, #1c1f33);
  font-size: 17px;
  font-weight: 700;
  text-transform: capitalize;
}
.compteur {
  display: grid;
  place-items: center;
  min-width: 28px;
  height: 28px;
  padding: 0 8px;
  border-radius: 10px;
  background: rgba(var(--ion-color-primary-rgb), 0.1);
  color: var(--ion-color-primary);
  font-size: 11px;
  font-weight: 700;
}
.etat {
  display: flex;
  justify-content: center;
  margin: 24px 0;
}
.erreur {
  color: var(--ion-color-danger);
  text-align: center;
}
.vide {
  padding: 18px;
  border-radius: 16px;
  background: var(--em-surface, #fff);
  color: var(--ion-color-medium);
  font-size: 13px;
  text-align: center;
}
.carte-evenement {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 11px;
  padding: 14px 12px;
  border-radius: 17px;
  background: var(--em-surface, #fff);
  box-shadow: 0 5px 16px rgba(31, 39, 90, 0.06);
  cursor: pointer;
}
.heure {
  display: flex;
  flex: 0 0 58px;
  flex-direction: column;
  gap: 3px;
}
.heure strong {
  color: var(--em-text, #1c1f33);
  font-size: 12px;
}
.heure span,
.infos p {
  color: var(--ion-color-medium);
  font-size: 10px;
}
.separateur {
  width: 3px;
  align-self: stretch;
  border-radius: 3px;
  background: var(--ion-color-primary);
}
.infos {
  min-width: 0;
  flex: 1;
}
.infos > span {
  color: var(--ion-color-primary);
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
}
.infos h3 {
  overflow: hidden;
  margin: 3px 0;
  color: var(--em-text, #1c1f33);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.infos p {
  overflow: hidden;
  margin: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fleche {
  flex: none;
  color: var(--ion-color-medium);
  font-size: 17px;
}
</style>