<template>
  <ion-page>
    <ion-tabs>
      <ion-router-outlet />

      <ion-tab-bar slot="bottom" class="event-tab-bar">
        <ion-tab-button tab="events" href="/tabs/events">
          <ion-icon :icon="listOutline" />
          <ion-label>Liste</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="calendar" href="/tabs/calendar">
          <ion-icon :icon="calendarOutline" />
          <ion-label>Calendrier</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="new" href="/tabs/new" class="add-tab">
          <div class="add-button">
            <ion-icon :icon="addOutline" />
          </div>
          <ion-label>Créer</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="invitations" href="/tabs/invitations">
          <ion-icon :icon="mailOutline" />
          <ion-label>Invitations</ion-label>
          <!-- Nombre d'invitations à traiter -->
          <ion-badge v-if="enAttente > 0" color="danger">{{ enAttente }}</ion-badge>
        </ion-tab-button>

        <ion-tab-button tab="profile" href="/tabs/profile">
          <ion-icon :icon="personOutline" />
          <ion-label>Profil</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import {
  IonPage,
  IonTabs,
  IonRouterOutlet,
  IonTabBar,
  IonTabButton,
  IonIcon,
  IonLabel,
  IonBadge,
} from '@ionic/vue';

import {
  listOutline,
  calendarOutline,
  addOutline,
  mailOutline,
  personOutline,
} from 'ionicons/icons';
import { ecouterMesInvitations } from '@/services/invitationService';
import { notifierInvitationsRecues } from '@/services/notificationService';
import type { Invitation } from '@/types/eventmada';

// Cette page reste affichée tant que l'utilisateur est connecté : c'est l'endroit idéal pour
// surveiller ses invitations en continu (pastille sur l'onglet + notification des nouvelles).
const invitations = ref<Invitation[]>([]);

const enAttente = computed(
    () => invitations.value.filter((i) => i.statut === 'en_attente' && i.event_fin > new Date()).length
);

let arreter: (() => void) | null = null;

onMounted(() => {
  arreter = ecouterMesInvitations(
      (liste) => {
        invitations.value = liste;
        notifierInvitationsRecues(liste); // une seule notification par invitation
      },
      (e) => console.error('Invitations :', e)
  );
});

onUnmounted(() => arreter?.());
</script>

<style scoped>
.event-tab-bar {
  --background: var(--em-surface);
  --border: 0;
  height: calc(68px + env(safe-area-inset-bottom));
  padding: 5px 8px calc(5px + env(safe-area-inset-bottom));
  box-shadow: 0 -8px 26px rgba(20, 27, 82, 0.1);
}

ion-tab-button {
  --color: var(--ion-color-medium);
  --color-selected: var(--ion-color-primary);
  --ripple-color: rgba(var(--ion-color-primary-rgb), 0.12);
  font-size: 10px;
  font-weight: 500;
}

ion-tab-button ion-icon {
  font-size: 21px;
}

.add-tab {
  --color-selected: var(--ion-color-primary);
}

.add-button {
  width: 46px;
  height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #3d4fd0, #222e76);
  color: white;
  border-radius: 16px;
  margin-top: -17px;
  border: 4px solid var(--em-surface);
  box-shadow: 0 6px 14px rgba(34, 46, 118, 0.26);
}

.add-button ion-icon {
  font-size: 27px;
}

.add-tab ion-label {
  margin-top: 0;
}
</style>