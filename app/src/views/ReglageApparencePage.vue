<template>
  <PageReglages
      titre="Apparence"
      :icone="colorPaletteOutline"
      description="Choisissez l'aspect d'EventMada. Votre choix est enregistré sur votre compte et suit votre téléphone."
  >
    <div class="choix-theme" role="radiogroup" aria-label="Thème de l'application">
      <button
          v-for="t in THEMES"
          :key="t.cle"
          type="button"
          role="radio"
          class="tuile"
          :class="{ actif: theme === t.cle }"
          :aria-checked="theme === t.cle"
          :disabled="enregistrement"
          @click="choisir(t.cle)"
      >
        <!-- Mini aperçu : une carte et deux lignes de texte, dans les couleurs du thème -->
        <span class="apercu" :class="t.cle" aria-hidden="true">
          <span class="apercu-barre" />
          <span class="apercu-ligne" />
          <span class="apercu-ligne courte" />
        </span>
        <span class="tuile-texte">
          <strong><ion-icon :icon="t.icone" aria-hidden="true" /> {{ t.libelle }}</strong>
          <small>{{ t.description }}</small>
        </span>
        <ion-icon v-if="theme === t.cle" :icon="checkmarkCircle" class="coche" aria-hidden="true" />
      </button>
    </div>
  </PageReglages>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonIcon } from '@ionic/vue';
import { colorPaletteOutline, sunnyOutline, moonOutline, phonePortraitOutline, checkmarkCircle } from 'ionicons/icons';
import PageReglages from '@/components/PageReglages.vue';
import { useTheme } from '@/composables/useTheme';
import { afficherToast } from '@/utils/toast';
import type { ThemePreference } from '@/types/eventmada';

const { theme, changerTheme } = useTheme();
const enregistrement = ref(false);

const THEMES: { cle: ThemePreference; libelle: string; description: string; icone: string }[] = [
  { cle: 'light', libelle: 'Clair', description: 'Toujours le thème clair.', icone: sunnyOutline },
  { cle: 'dark', libelle: 'Sombre', description: 'Toujours le thème sombre.', icone: moonOutline },
  { cle: 'system', libelle: 'Automatique', description: 'Suit le réglage de votre téléphone.', icone: phonePortraitOutline },
];

async function choisir(cle: ThemePreference) {
  if (enregistrement.value || cle === theme.value) return;
  enregistrement.value = true;
  try {
    // changerTheme applique le thème tout de suite, puis l'enregistre (et revient en arrière si ça échoue)
    await changerTheme(cle);
    afficherToast('Thème enregistré.');
  } catch (e) {
    console.error('Thème :', e);
    afficherToast("Impossible d'enregistrer le thème.", 'danger');
  } finally {
    enregistrement.value = false;
  }
}
</script>

<style scoped>
.choix-theme {
  display: grid;
  gap: 12px;
}
.tuile {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px;
  border: 2px solid transparent;
  border-radius: 18px;
  background: var(--em-surface, #fff);
  box-shadow: 0 6px 20px rgba(31, 39, 90, 0.07);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s;
}
.tuile.actif {
  border-color: var(--ion-color-primary);
}
.tuile:focus-visible {
  outline: 2px solid var(--ion-color-primary);
  outline-offset: 2px;
}
.tuile:disabled {
  opacity: 0.6;
}

/* Mini aperçu du thème */
.apercu {
  display: grid;
  flex: none;
  align-content: center;
  gap: 5px;
  width: 78px;
  height: 58px;
  padding: 9px;
  border: 1px solid rgba(120, 125, 160, 0.3);
  border-radius: 12px;
}
.apercu.light {
  background: #f0f1f7;
}
.apercu.dark {
  background: #161828;
}
/* Automatique : moitié claire, moitié sombre */
.apercu.system {
  background: linear-gradient(135deg, #f0f1f7 50%, #161828 50%);
}
.apercu-barre {
  width: 55%;
  height: 8px;
  border-radius: 4px;
  background: #3d4fd0;
}
.apercu-ligne {
  height: 5px;
  border-radius: 3px;
  background: rgba(120, 125, 160, 0.55);
}
.apercu-ligne.courte {
  width: 65%;
}

.tuile-texte {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 3px;
}
.tuile-texte strong {
  color: var(--em-text, #1c1f33);
  font-size: 15px;
  font-weight: 600;
}
.tuile-texte strong ion-icon {
  vertical-align: -3px;
  margin-right: 3px;
}
.tuile-texte small {
  color: var(--ion-color-medium);
  font-size: 12px;
}
.coche {
  flex: none;
  color: var(--ion-color-primary);
  font-size: 24px;
}
</style>