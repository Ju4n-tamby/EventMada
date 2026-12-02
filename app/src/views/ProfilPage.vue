<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Profil</ion-title>
        <ion-buttons slot="end" v-if="estMonProfil">
          <ion-button @click="sortir">Déconnexion</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <p v-if="chargement">Chargement...</p>
      <p v-else-if="!utilisateur">Utilisateur introuvable.</p>

      <template v-else>
        <!-- En-tête -->
        <div class="entete">
          <div class="avatar">{{ utilisateur.username.charAt(0).toUpperCase() }}</div>
          <h1>{{ utilisateur.username }}</h1>
          <p class="note">
            <template v-if="note.moyenne !== null">
              ★ {{ note.moyenne.toFixed(1) }} / 5 ({{ note.nombre }} avis)
            </template>
            <template v-else>Pas encore évalué</template>
          </p>
        </div>

        <!-- Bio -->
        <div class="bio">
          <template v-if="!edition">
            <p v-if="utilisateur.bio">{{ utilisateur.bio }}</p>
            <p v-else class="vide">Aucune biographie.</p>
            <ion-button v-if="estMonProfil" fill="outline" size="small" @click="debutEdition">
              Modifier la bio
            </ion-button>
          </template>
          <template v-else>
            <ion-textarea v-model="bioTemp" :rows="4" :maxlength="300" counter
              placeholder="Parle un peu de toi..." fill="outline" />
            <ion-button size="small" @click="enregistrerBio">Enregistrer</ion-button>
            <ion-button size="small" fill="clear" @click="edition = false">Annuler</ion-button>
          </template>
        </div>

        <!-- Historique -->
        <ion-segment v-model="onglet">
          <ion-segment-button value="organises"><ion-label>Organisés</ion-label></ion-segment-button>
          <ion-segment-button value="participes"><ion-label>Participés</ion-label></ion-segment-button>
        </ion-segment>

        <div v-if="onglet === 'organises'">
          <p class="vide" v-if="organises.length === 0">Aucun événement organisé pour le moment.</p>
          <ion-list v-else>
            <ion-item v-for="e in organises" :key="e.id">
              <ion-label>{{ e.titre }}</ion-label>
            </ion-item>
          </ion-list>
        </div>

        <div v-else>
          <p class="vide" v-if="participes.length === 0">Aucune participation pour le moment.</p>
          <ion-list v-else>
            <ion-item v-for="e in participes" :key="e.id">
              <ion-label>{{ e.titre }}</ion-label>
            </ion-item>
          </ion-list>
        </div>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent,
  IonTextarea, IonSegment, IonSegmentButton, IonLabel, IonList, IonItem, useIonRouter,
} from '@ionic/vue';
import { auth } from '@/firebase';
import { deconnecter } from '@/services/authService';
import { getUtilisateur, modifierBio, Utilisateur } from '@/services/userService';
import { getNoteMoyenne } from '@/services/noteService';

const route = useRoute();
const ionRouter = useIonRouter();

const utilisateur = ref<Utilisateur | null>(null);
const note = ref<{ moyenne: number | null; nombre: number }>({ moyenne: null, nombre: 0 });
const chargement = ref(true);
const onglet = ref<'organises' | 'participes'>('organises');

// À brancher quand le service des événements de ton binôme sera prêt
const organises = ref<{ id: string; titre: string }[]>([]);
const participes = ref<{ id: string; titre: string }[]>([]);

const edition = ref(false);
const bioTemp = ref('');

const estMonProfil = computed(() => auth.currentUser?.uid === route.params.uid);

async function charger(uid: string) {
  chargement.value = true;
  utilisateur.value = await getUtilisateur(uid);
  note.value = await getNoteMoyenne(uid);
  chargement.value = false;
}

// watch : la page est réutilisée quand on passe d'un profil à un autre
watch(() => route.params.uid, (uid) => { if (uid) charger(uid as string); }, { immediate: true });

function debutEdition() {
  bioTemp.value = utilisateur.value?.bio ?? '';
  edition.value = true;
}

async function enregistrerBio() {
  if (!utilisateur.value) return;
  await modifierBio(utilisateur.value.uid, bioTemp.value.trim());
  utilisateur.value.bio = bioTemp.value.trim();
  edition.value = false;
}

async function sortir() {
  await deconnecter();
  ionRouter.navigate('/login', 'root', 'replace');
}
</script>

<style scoped>
.entete { text-align: center; margin-bottom: 16px; }
.avatar {
  width: 80px; height: 80px; border-radius: 50%; margin: 0 auto 8px;
  background: var(--ion-color-primary); color: #fff;
  display: flex; align-items: center; justify-content: center; font-size: 2rem;
}
.note { color: var(--ion-color-medium); }
.bio { margin-bottom: 16px; }
.vide { color: var(--ion-color-medium); font-style: italic; }
</style>