<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Nouvel événement</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <!-- Titre -->
      <ion-input
          v-model="titre"
          class="champ"
          label="Titre"
          label-placement="floating"
          fill="outline"
      />

      <!-- Description (le champ grandit avec le texte) -->
      <ion-textarea
          v-model="description"
          class="champ"
          label="Description"
          label-placement="floating"
          fill="outline"
          :auto-grow="true"
      />

      <!-- Catégorie : liste déroulante -->
      <ion-select
          v-model="categorie"
          class="champ"
          label="Catégorie"
          label-placement="floating"
          fill="outline"
      >
        <ion-select-option value="concert">Concert</ion-select-option>
        <ion-select-option value="soiree">Soirée</ion-select-option>
        <ion-select-option value="bal">Bal</ion-select-option>
        <ion-select-option value="vacances">Vacances</ion-select-option>
        <ion-select-option value="autre">Autre</ion-select-option>
      </ion-select>

      <!-- Lieu -->
      <ion-input
          v-model="lieu"
          class="champ"
          label="Lieu"
          label-placement="floating"
          fill="outline"
      />

      <!--
        Date et heure de début.
        ion-datetime-button affiche un bouton ; l'attribut "datetime" doit être
        l'id de l'ion-datetime qui se trouve dans la fenêtre (ion-modal) juste dessous.
      -->
      <div class="champ ligne">
        <ion-label>Début</ion-label>
        <ion-datetime-button datetime="debut-picker"></ion-datetime-button>
      </div>
      <ion-modal :keep-contents-mounted="true">
        <ion-datetime
            id="debut-picker"
            presentation="date-time"
            :value="debut"
            @ionChange="changerDebut"
        />
      </ion-modal>

      <!-- Date et heure de fin (":min" empêche de choisir avant le début) -->
      <div class="champ ligne">
        <ion-label>Fin</ion-label>
        <ion-datetime-button datetime="fin-picker"></ion-datetime-button>
      </div>
      <ion-modal :keep-contents-mounted="true">
        <ion-datetime
            id="fin-picker"
            presentation="date-time"
            :value="fin"
            :min="debut"
            @ionChange="changerFin"
        />
      </ion-modal>

      <!-- Organisateurs : on tape un nom, on clique sur Ajouter (ou Entrée) -->
      <div class="champ ligne">
        <ion-input
            v-model="nouvelOrganisateur"
            label="Organisateur"
            label-placement="floating"
            fill="outline"
            @keyup.enter="ajouterOrganisateur"
        />
        <ion-button @click="ajouterOrganisateur">Ajouter</ion-button>
      </div>
      <!-- Un clic sur une pastille retire l'organisateur -->
      <ion-chip v-for="(nom, i) in organisateurs" :key="nom" @click="retirerOrganisateur(i)">
        <ion-label>{{ nom }} ✕</ion-label>
      </ion-chip>

      <!-- Photos : input HTML classique, "multiple" permet d'en choisir plusieurs -->
      <div class="champ">
        <ion-label>Photos ({{ photos.length }}/{{ MAX_PHOTOS }})</ion-label>
        <input type="file" accept="image/*" multiple @change="choisirPhotos" />

        <!-- Aperçu de chaque photo choisie, avec un bouton pour la retirer -->
        <div class="apercus">
          <div v-for="(p, i) in photos" :key="p.url" class="apercu">
            <img :src="p.url" alt="Aperçu" />
            <button type="button" @click="retirerPhoto(i)">✕</button>
          </div>
        </div>
      </div>

      <!-- Bouton désactivé pendant l'envoi : évite de créer l'événement deux fois -->
      <ion-button expand="block" :disabled="enCours" @click="creer">
        {{ enCours ? 'Création en cours...' : "Créer l'événement" }}
      </ion-button>

      <!-- Même système de toast que LoginPage : un seul toast, message et couleur variables -->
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
import { ref, watch, onBeforeUnmount } from 'vue';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent,
  IonInput, IonTextarea, IonSelect, IonSelectOption,
  IonDatetimeButton, IonModal, IonDatetime,
  IonChip, IonLabel, IonButton, IonToast,
} from '@ionic/vue';
import { creerEvenement } from '@/services/eventService';

// ---------- Constantes ----------
const MAX_PHOTOS = 5;
const TAILLE_MAX = 5 * 1024 * 1024; // 5 Mo par photo

// ---------- Dates ----------
// ion-datetime attend et renvoie une chaîne "2026-12-20T18:00:00" (heure locale, sans fuseau).
// On ne peut pas utiliser toISOString() : il convertit en UTC et décalerait l'heure affichée.
function versIsoLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`;
}

// Valeurs par défaut : début dans 1 heure pile, fin 2 heures plus tard.
function debutParDefaut(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return versIsoLocal(d);
}
function finParDefaut(debutIso: string): string {
  return versIsoLocal(new Date(new Date(debutIso).getTime() + 2 * 3600 * 1000));
}

// ---------- État du formulaire ----------
const titre = ref('');
const description = ref('');
const categorie = ref('');
const lieu = ref('');
const debut = ref(debutParDefaut());
const fin = ref(finParDefaut(debut.value));
const organisateurs = ref<string[]>([]);
const nouvelOrganisateur = ref('');
const photos = ref<{ fichier: File; url: string }[]>([]); // url = aperçu local (blob:)
const enCours = ref(false);

// Toast (même principe que LoginPage)
const toast = ref({ ouvert: false, message: '', couleur: 'danger' });
function afficherToast(message: string, couleur: 'success' | 'danger') {
  toast.value = { ouvert: true, message, couleur };
}

// Messages d'erreur : clé = code lancé par eventService / imageService / Firebase
const messagesErreur: Record<string, string> = {
  'non-connecte': 'Vous devez être connecté pour créer un événement.',
  'dates-invalides': 'La fin doit être après le début.',
  'upload-echoue': "L'envoi des photos a échoué. Réessayez.",
  'permission-denied': "Action refusée par les règles de sécurité Firestore.",
};

// ---------- Dates : réactions aux changements ----------
function changerDebut(e: CustomEvent) {
  debut.value = e.detail.value as string;
}
function changerFin(e: CustomEvent) {
  fin.value = e.detail.value as string;
}
// Si on déplace le début après la fin, on repousse automatiquement la fin
watch(debut, () => {
  if (new Date(fin.value) <= new Date(debut.value)) {
    fin.value = finParDefaut(debut.value);
  }
});

// ---------- Organisateurs ----------
function ajouterOrganisateur() {
  const nom = nouvelOrganisateur.value.trim();
  if (nom && !organisateurs.value.includes(nom)) organisateurs.value.push(nom);
  nouvelOrganisateur.value = '';
}
function retirerOrganisateur(index: number) {
  organisateurs.value.splice(index, 1);
}

// ---------- Photos ----------
function choisirPhotos(e: Event) {
  const input = e.target as HTMLInputElement;
  const choisies = Array.from(input.files ?? []);

  // On garde seulement les vraies images de moins de 5 Mo
  const valides = choisies.filter((f) => f.type.startsWith('image/') && f.size <= TAILLE_MAX);
  if (valides.length < choisies.length) {
    afficherToast('Certains fichiers ont été ignorés (pas une image, ou plus de 5 Mo).', 'danger');
  }

  // URL.createObjectURL crée une adresse temporaire pour afficher l'aperçu sans l'envoyer
  const nouvelles = valides.map((fichier) => ({ fichier, url: URL.createObjectURL(fichier) }));
  const toutes = [...photos.value, ...nouvelles];

  // On libère la mémoire des aperçus au-delà de la limite, puis on tronque à MAX_PHOTOS
  toutes.slice(MAX_PHOTOS).forEach((p) => URL.revokeObjectURL(p.url));
  photos.value = toutes.slice(0, MAX_PHOTOS);

  input.value = ''; // permet de re-choisir le même fichier après l'avoir retiré
}
function retirerPhoto(index: number) {
  URL.revokeObjectURL(photos.value[index].url);
  photos.value.splice(index, 1);
}
// Libère les aperçus quand on quitte la page
onBeforeUnmount(() => photos.value.forEach((p) => URL.revokeObjectURL(p.url)));

// ---------- Création ----------
function reinitialiser() {
  titre.value = '';
  description.value = '';
  categorie.value = '';
  lieu.value = '';
  debut.value = debutParDefaut();
  fin.value = finParDefaut(debut.value);
  organisateurs.value = [];
  nouvelOrganisateur.value = '';
  photos.value.forEach((p) => URL.revokeObjectURL(p.url));
  photos.value = [];
}

async function creer() {
  if (enCours.value) return;

  // Vérifications simples avant d'appeler Firebase
  if (!titre.value.trim()) return afficherToast('Le titre est obligatoire.', 'danger');
  if (!categorie.value) return afficherToast('Choisissez une catégorie.', 'danger');
  if (!lieu.value.trim()) return afficherToast('Le lieu est obligatoire.', 'danger');
  if (organisateurs.value.length === 0) return afficherToast('Ajoutez au moins un organisateur.', 'danger');

  enCours.value = true; // bloque le bouton
  try {
    await creerEvenement(
        {
          titre: titre.value.trim(),
          description: description.value.trim(),
          categorie: categorie.value,
          lieu: lieu.value.trim(),
          debut: new Date(debut.value), // chaîne locale -> objet Date
          fin: new Date(fin.value),
          organisateurs: organisateurs.value,
        },
        photos.value.map((p) => p.fichier) // on n'envoie que les fichiers, pas les aperçus
    );
    afficherToast('Événement créé avec succès.', 'success');
    reinitialiser();
  } catch (e: any) {
    console.error(e);
    // e.message pour nos erreurs, e.code pour celles de Firebase
    afficherToast(messagesErreur[e.message] ?? messagesErreur[e.code] ?? 'Une erreur est survenue.', 'danger');
  } finally {
    enCours.value = false; // le bouton redevient actif, succès ou échec
  }
}
</script>

<style scoped>
.champ {
  margin-bottom: 16px;
}
/* Ligne : éléments côte à côte */
.ligne {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
/* Aperçus des photos */
.apercus {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.apercu {
  position: relative;
  width: 80px;
  height: 80px;
}
.apercu img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 8px;
}
.apercu button {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 12px;
  line-height: 22px;
  padding: 0;
}
</style>