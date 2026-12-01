<template>
  <ion-page>
    <ion-content class="ion-padding">
      <h1>EventMada</h1>

      <ion-input
          v-if="modeInscription"
          v-model="username"
          label="Nom d'utilisateur"
          label-placement="floating"
          fill="outline"
      />

      <ion-input
          v-model="email"
          label="Email"
          label-placement="floating"
          fill="outline"
          type="email"
      />

      <ion-input
          v-model="password"
          label="Mot de passe"
          label-placement="floating"
          fill="outline"
          type="password"
      />

      <ion-button expand="block" @click="valider">
        {{ modeInscription ? "S'inscrire" : 'Se connecter' }}
      </ion-button>

      <ion-button fill="clear" expand="block" @click="modeInscription = !modeInscription">
        {{ modeInscription ? 'Déjà un compte ? Se connecter' : "Pas de compte ? S'inscrire" }}
      </ion-button>

      <ion-toast
          :is-open="toast.ouvert"
          :message="toast.message"
          :color="toast.couleur"
          :duration="3000"
          @didDismiss="toast.ouvert = false"
      />
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonPage, IonContent, IonInput, IonButton, IonToast } from '@ionic/vue';
import { connecter, inscrire } from '@/services/authService';

const modeInscription = ref(false);
const username = ref('');
const email = ref('');
const password = ref('');
const toast = ref({ ouvert: false, message: '', couleur: 'danger' });

function afficherToast(message: string, couleur: 'success' | 'danger') {
  toast.value = { ouvert: true, message, couleur };
}

const messages: Record<string, string> = {
  'auth/invalid-credential': 'Email ou mot de passe incorrect.',
  'auth/email-already-in-use': 'Cet email est déjà utilisé.',
  'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
  'auth/invalid-email': "L'adresse email n'est pas valide.",
  'auth/missing-password': 'Veuillez saisir votre mot de passe.',
};

async function valider() {
  try {
    if (modeInscription.value) {
      await inscrire(username.value.trim(), email.value.trim(), password.value);
      afficherToast('Compte créé avec succès.', 'success');
    } else {
      await connecter(email.value.trim(), password.value);
      afficherToast('Connexion réussie.', 'success');
    }
    // TODO : rediriger vers l'accueil quand il existera
  } catch (e: any) {
    afficherToast(messages[e.code] ?? 'Une erreur est survenue.', 'danger');
  }
}
</script>