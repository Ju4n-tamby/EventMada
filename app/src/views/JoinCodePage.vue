<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/tabs/invitations" text="" />
        </ion-buttons>
        <ion-title>Rejoindre avec un code</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <section class="intro">
        <span class="icone"><ion-icon :icon="keyOutline" aria-hidden="true" /></span>
        <h1>Entrez votre code</h1>
        <p>
          Saisissez le code d'invitation reçu de l'organisateur (8 caractères).
          Vous pouvez aussi coller tout le message : le code sera retrouvé automatiquement.
        </p>
      </section>

      <div class="champ-code">
        <ion-input
            :value="code"
            aria-label="Code d'invitation"
            placeholder="ABCD-1234"
            autocapitalize="characters"
            autocomplete="off"
            enterkeyhint="go"
            @ionInput="surSaisie"
            @keyup.enter="valider"
        />
      </div>

      <ion-button expand="block" class="cta" :disabled="enCours || code.length < 9" @click="valider">
        <ion-spinner v-if="enCours" name="crescent" />
        <template v-else>Rejoindre</template>
      </ion-button>

      <p v-if="erreur" class="erreur" role="alert">{{ erreur }}</p>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent,
  IonInput, IonButton, IonIcon, IonSpinner,
} from '@ionic/vue';
import { keyOutline } from 'ionicons/icons';
import { rejoindreAvecCode, formaterSaisieCode } from '@/services/invitationService';

const router = useRouter();

const code = ref('');        // toujours au format ABCD-1234 (formaté pendant la frappe)
const enCours = ref(false);
const erreur = ref('');

// Met en forme ce que l'utilisateur tape ou colle : majuscules, tiret au milieu, 8 caractères maximum
function surSaisie(ev: CustomEvent) {
  const formate = formaterSaisieCode(String(ev.detail.value ?? ''));
  code.value = formate;
  (ev.target as HTMLIonInputElement).value = formate; // sinon le champ garde le texte brut
  erreur.value = '';
}

const messagesErreur: Record<string, string> = {
  'non-connecte': 'Vous devez être connecté.',
  'code-invalide': 'Le code doit contenir 8 caractères.',
  'code-inconnu': "Ce code n'existe pas ou n'est plus valide. Vérifiez-le auprès de l'organisateur.",
  'evenement-introuvable': "Cet événement n'existe plus.",
  'evenement-termine': 'Cet événement est terminé.',
  'permission-denied': 'Accès refusé : le code a peut-être été remplacé par l\'organisateur.',
};

async function valider() {
  if (enCours.value || code.value.length < 9) return;
  enCours.value = true;
  erreur.value = '';
  try {
    const eventId = await rejoindreAvecCode(code.value);
    // "replace" : le bouton retour revient aux invitations, pas à cette page de saisie
    router.replace(`/events/${eventId}`);
  } catch (e: any) {
    console.error(e);
    erreur.value = messagesErreur[e.message] ?? messagesErreur[e.code] ?? 'Une erreur est survenue.';
  } finally {
    enCours.value = false;
  }
}
</script>

<style scoped>
.intro {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 16px 0 28px;
  text-align: center;
}
.icone {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border-radius: 19px;
  background: rgba(var(--ion-color-primary-rgb), 0.1);
  color: var(--ion-color-primary);
  font-size: 28px;
}
.intro h1 {
  margin: 16px 0 8px;
  color: var(--em-text);
  font-size: 22px;
  font-weight: 700;
}
.intro p {
  max-width: 300px;
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 13px;
  line-height: 1.5;
}
.champ-code {
  margin-bottom: 16px;
  padding: 0 16px;
  background: var(--em-champ);
  border: 1.5px solid transparent;
  border-radius: var(--em-radius-champ);
  transition: border-color 0.15s, box-shadow 0.15s;
}
.champ-code:focus-within {
  border-color: var(--ion-color-primary);
  box-shadow: 0 0 0 4px rgba(var(--ion-color-primary-rgb), 0.16);
}
.champ-code ion-input {
  --background: transparent;
  --color: var(--em-text);
  --placeholder-color: var(--em-muted);
  --placeholder-opacity: 1;
  --padding-start: 0;
  --padding-end: 0;
  min-height: 62px;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-align: center;
}
.cta {
  --background: linear-gradient(135deg, var(--em-cta-from), var(--em-cta-to));
  --color: var(--em-cta-text);
  --border-radius: var(--em-radius-champ);
  --box-shadow: var(--em-cta-shadow);
  height: 56px;
  font-size: 1rem;
  font-weight: 600;
}
.erreur {
  margin: 16px 4px 0;
  color: var(--ion-color-danger);
  font-size: 13px;
  line-height: 1.4;
  text-align: center;
}
</style>