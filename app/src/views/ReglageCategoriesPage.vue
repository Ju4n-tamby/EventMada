<template>
  <PageReglages
      titre="Catégories favorites"
      :icone="heartOutline"
      description="Choisissez les thèmes qui vous intéressent. Ils filtrent la liste et vous aident à découvrir les événements qui vous correspondent."
  >
    <section>
      <h2 class="rg-titre">Vos centres d'intérêt</h2>
      <div class="categories" aria-label="Catégories favorites">
        <button
            v-for="categorie in CATEGORIES"
            :key="categorie.cle"
            type="button"
            class="categorie"
            :class="{ selectionnee: favoris.includes(categorie.cle) }"
            :aria-pressed="favoris.includes(categorie.cle)"
            :disabled="chargement || enregistrement"
            @click="basculer(categorie.cle)"
        >
          <span class="categorie-icone" :style="{ '--teinte': categorie.teinte }">
            <ion-icon :icon="categorie.icone" aria-hidden="true" />
          </span>
          <span class="categorie-texte">
            <strong>{{ categorie.libelle }}</strong>
            <small>{{ categorie.description }}</small>
          </span>
          <ion-icon
              :icon="favoris.includes(categorie.cle) ? checkmarkCircle : ellipseOutline"
              class="selection"
              aria-hidden="true"
          />
        </button>
      </div>
      <p class="rg-note">
        {{ favoris.length
          ? `${favoris.length} catégorie${favoris.length > 1 ? 's' : ''} sélectionnée${favoris.length > 1 ? 's' : ''}. Vous pouvez modifier votre choix à tout moment.`
          : 'Aucune catégorie sélectionnée : tous les événements seront affichés.' }}
      </p>
    </section>
  </PageReglages>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { IonIcon } from '@ionic/vue';
import {
  checkmarkCircle, ellipseOutline, heartOutline, musicalNotes, people, sunny, wine,
} from 'ionicons/icons';
import PageReglages from '@/components/PageReglages.vue';
import { lirePreferences, modifierPreferences } from '@/services/preferenceService';
import { afficherToast } from '@/utils/toast';
import type { CategorieEvenement } from '@/types/eventmada';

const CATEGORIES: {
  cle: CategorieEvenement;
  libelle: string;
  description: string;
  icone: string;
  teinte: string;
}[] = [
  { cle: 'concert', libelle: 'Concert', description: 'Musique et spectacles live', icone: musicalNotes, teinte: 'var(--ion-color-primary)' },
  { cle: 'soiree', libelle: 'Soirée', description: 'Sorties et rencontres', icone: wine, teinte: 'var(--ion-color-tertiary, #8554a8)' },
  { cle: 'bal', libelle: 'Bal', description: 'Danse et fêtes', icone: people, teinte: 'var(--ion-color-warning)' },
  { cle: 'vacances', libelle: 'Vacances', description: 'Voyages et activités', icone: sunny, teinte: 'var(--ion-color-secondary)' },
  { cle: 'autre', libelle: 'Autre', description: 'Toutes les autres idées', icone: heartOutline, teinte: 'var(--ion-color-medium)' },
];

const favoris = ref<CategorieEvenement[]>([]);
const chargement = ref(true);
const enregistrement = ref(false);

onMounted(async () => {
  try {
    favoris.value = (await lirePreferences()).categories_favorites;
  } catch (e) {
    console.error('Lecture des catégories favorites :', e);
    afficherToast('Impossible de charger vos catégories favorites.', 'danger');
  } finally {
    chargement.value = false;
  }
});

async function basculer(cle: CategorieEvenement) {
  if (chargement.value || enregistrement.value) return;

  const anciennes = favoris.value;
  const nouvelles = anciennes.includes(cle)
      ? anciennes.filter((categorie) => categorie !== cle)
      : [...anciennes, cle];

  favoris.value = nouvelles;
  enregistrement.value = true;
  try {
    await modifierPreferences({ categories_favorites: nouvelles });
    afficherToast('Catégories favorites enregistrées.');
  } catch (e) {
    console.error('Enregistrement des catégories favorites :', e);
    favoris.value = anciennes;
    afficherToast("Impossible d'enregistrer vos catégories favorites.", 'danger');
  } finally {
    enregistrement.value = false;
  }
}
</script>

<style scoped>
.categories {
  display: grid;
  gap: 10px;
}
.categorie {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 72px;
  padding: 12px;
  border: 2px solid transparent;
  border-radius: 17px;
  background: var(--em-surface, #fff);
  box-shadow: 0 6px 20px rgba(31, 39, 90, 0.07);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s, transform 0.15s;
}
.categorie.selectionnee {
  border-color: var(--ion-color-primary);
}
.categorie:active {
  transform: scale(0.99);
}
.categorie:focus-visible {
  outline: 2px solid var(--ion-color-primary);
  outline-offset: 2px;
}
.categorie:disabled {
  opacity: 0.65;
  cursor: wait;
}
.categorie-icone {
  position: relative;
  display: grid;
  flex: 0 0 42px;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 14px;
  color: var(--teinte);
  font-size: 21px;
}
.categorie-icone::before {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--teinte);
  content: '';
  opacity: 0.13;
}
.categorie-icone ion-icon {
  position: relative;
}
.categorie-texte {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 4px;
}
.categorie-texte strong {
  color: var(--em-text, #1c1f33);
  font-size: 13px;
  font-weight: 600;
}
.categorie-texte small {
  color: var(--ion-color-medium);
  font-size: 10px;
}
.selection {
  flex: none;
  color: var(--ion-color-medium);
  font-size: 21px;
}
.categorie.selectionnee .selection {
  color: var(--ion-color-primary);
}
</style>
