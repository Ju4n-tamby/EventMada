<template>
  <PageReglages
      titre="Notifications"
      :icone="notificationsOutline"
      description="Choisissez si EventMada peut vous prévenir : rappels, changements d'un événement, invitations."
  >
    <section>
      <ul class="rg-liste">
        <li>
          <div class="rg-ligne">
            <span class="rg-icone" style="--teinte: var(--ion-color-warning)">
              <ion-icon :icon="notificationsOutline" aria-hidden="true" />
            </span>
            <span class="rg-texte">
              <strong>Recevoir des notifications</strong>
              <small>{{ notifications ? 'Activées sur ce compte' : 'Désactivées' }}</small>
            </span>
            <!-- :checked reflète la valeur ; @ionChange se déclenche quand l'utilisateur bascule -->
            <ion-toggle
                :checked="notifications"
                :disabled="chargement || enregistrement"
                aria-label="Recevoir des notifications"
                @ionChange="changer($event.detail.checked)"
            />
          </div>
        </li>
        <li>
          <!-- Le test n'a de sens que si les notifications sont activées -->
          <button type="button" class="rg-ligne" :disabled="!notifications || enregistrement" @click="tester">
            <span class="rg-icone" style="--teinte: var(--ion-color-medium)">
              <ion-icon :icon="paperPlaneOutline" aria-hidden="true" />
            </span>
            <span class="rg-texte">
              <strong>Envoyer une notification de test</strong>
              <small>Elle arrive dans 5 secondes</small>
            </span>
          </button>
        </li>
      </ul>
    </section>

    <section>
      <h2 class="rg-titre">Ce que vous recevez</h2>
      <ul class="rg-liste">
        <li v-for="e in CONTENU" :key="e.titre">
          <div class="rg-ligne">
            <span class="rg-icone" :style="{ '--teinte': e.teinte }">
              <ion-icon :icon="e.icone" aria-hidden="true" />
            </span>
            <span class="rg-texte">
              <strong>{{ e.titre }}</strong>
              <small>{{ e.detail }}</small>
            </span>
          </div>
        </li>
      </ul>
      <p class="rg-note">
        Les rappels sont programmés sur le téléphone et arrivent même application fermée.
        Les autres alertes arrivent dès que l'application est ouverte ou en arrière-plan.
      </p>
    </section>
  </PageReglages>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { IonToggle, IonIcon } from '@ionic/vue';
import {
  notificationsOutline, paperPlaneOutline, alarmOutline, createOutline, mailOutline, sparklesOutline,
} from 'ionicons/icons';
import PageReglages from '@/components/PageReglages.vue';
import { lirePreferences, modifierPreferences } from '@/services/preferenceService';
import { demanderPermission, synchroniserRappels, envoyerNotificationTest } from '@/services/notificationService';
import { afficherToast } from '@/utils/toast';

const notifications = ref(false);
const chargement = ref(true);
const enregistrement = ref(false);

// Ce que l'application peut envoyer (décrit dans notificationService.ts)
const CONTENU = [
  { titre: 'Rappels', detail: 'La veille et 1 heure avant chaque événement auquel vous participez.', icone: alarmOutline, teinte: 'var(--ion-color-warning)' },
  { titre: 'Mises à jour', detail: "Quand la date ou le lieu change, ou qu'un événement est supprimé.", icone: createOutline, teinte: 'var(--ion-color-primary)' },
  { titre: 'Invitations', detail: "Quand on vous invite ou qu'on vous ajoute comme organisateur.", icone: mailOutline, teinte: 'var(--ion-color-secondary)' },
  { titre: 'Nouveaux événements', detail: 'Ceux de vos catégories favorites (ou tous, si vous n’en avez pas choisi).', icone: sparklesOutline, teinte: 'var(--ion-color-medium)' },
];

onMounted(async () => {
  try {
    notifications.value = (await lirePreferences()).notifications;
  } catch (e) {
    console.error('Lecture des préférences :', e);
    afficherToast('Impossible de charger vos préférences.', 'danger');
  } finally {
    chargement.value = false;
  }
});

const MESSAGE_PERMISSION =
    "Autorisation refusée : activez les notifications d'EventMada dans les réglages du téléphone.";

async function changer(actif: boolean) {
  // Le toggle redéclenche ionChange quand on remet sa valeur après un échec : on ignore ce cas
  if (actif === notifications.value) return;

  const ancienne = notifications.value;
  notifications.value = actif;
  enregistrement.value = true;
  try {
    // Pour activer, il faut d'abord l'autorisation du téléphone
    if (actif && !(await demanderPermission())) throw new Error('permission-refusee');
    await modifierPreferences({ notifications: actif });
    // Programme les rappels (si activé) ou les annule (si désactivé)
    await synchroniserRappels();
    afficherToast(actif ? 'Notifications activées.' : 'Notifications désactivées.');
  } catch (e: any) {
    console.error('Notifications :', e);
    notifications.value = ancienne; // l'écran retrouve l'ancienne valeur
    afficherToast(
        e?.message === 'permission-refusee' ? MESSAGE_PERMISSION : "Impossible d'enregistrer votre préférence.",
        'danger'
    );
  } finally {
    enregistrement.value = false;
  }
}

async function tester() {
  try {
    if (!(await demanderPermission())) throw new Error('permission-refusee');
    await envoyerNotificationTest();
    afficherToast('Notification de test programmée : elle arrive dans 5 secondes.');
  } catch (e: any) {
    console.error('Notification de test :', e);
    afficherToast(
        e?.message === 'permission-refusee' ? MESSAGE_PERMISSION : "Impossible d'envoyer la notification de test.",
        'danger'
    );
  }
}
</script>