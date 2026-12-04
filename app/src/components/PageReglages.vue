<template>
  <!-- Gabarit commun des sous-pages de réglages : en-tête avec retour, bandeau d'introduction, contenu -->
  <ion-page>
    <ion-header class="rg-entete">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button :default-href="retour" text="" />
        </ion-buttons>
        <ion-title>{{ titre }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="rg-contenu">
      <div class="rg-page">
        <section class="rg-intro">
          <span class="rg-intro-icone"><ion-icon :icon="icone" aria-hidden="true" /></span>
          <p>{{ description }}</p>
        </section>

        <!-- Ici : le contenu propre à chaque sous-page -->
        <slot />
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonIcon,
} from '@ionic/vue';
import '@/theme/reglages.css';

withDefaults(
    defineProps<{
      titre: string;
      description: string;
      icone: string;     // une icône ionicons (ex. : colorPaletteOutline)
      retour?: string;   // où aller si l'historique est vide (ouverture directe de la page)
    }>(),
    { retour: '/preferences' }
);
</script>