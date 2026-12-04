<template>
  <ion-page>
    <ion-header class="creation-header">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/tabs/events"></ion-back-button>
        </ion-buttons>
        <ion-title>Nouvel événement</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="creation-page">
      <div class="formulaire">
        <section class="intro">
          <span class="intro-icone"><ion-icon :icon="sparklesOutline" aria-hidden="true" /></span>
          <p class="surtitre">FAITES-EN UN MOMENT INOUBLIABLE</p>
          <h1>Créez votre événement</h1>
          <p class="intro-texte">Partagez votre idée et invitez tout le monde à vous rejoindre.</p>
        </section>

        <section class="bloc-formulaire">
          <div class="titre-bloc">
            <span class="numero">01</span>
            <div>
              <h2>Les essentiels</h2>
              <p>Présentez votre événement</p>
            </div>
          </div>

          <ion-input
              v-model="titre"
              class="champ"
              label="Nom de l'événement"
              label-placement="floating"
              fill="outline"
              placeholder="Ex. Festival de musique"
          />

          <ion-textarea
              v-model="description"
              class="champ description-champ"
              label="Description"
              label-placement="floating"
              fill="outline"
              placeholder="Dites-en un peu plus..."
              :auto-grow="true"
          />

          <ion-select
              v-model="categorie"
              class="champ"
              label="Catégorie"
              label-placement="floating"
              fill="outline"
              interface="popover"
          >
            <ion-select-option value="concert">Concert</ion-select-option>
            <ion-select-option value="soiree">Soirée</ion-select-option>
            <ion-select-option value="bal">Bal</ion-select-option>
            <ion-select-option value="vacances">Vacances</ion-select-option>
            <ion-select-option value="autre">Autre</ion-select-option>
          </ion-select>

          <ion-input
              v-model="lieu"
              class="champ"
              label="Lieu"
              label-placement="floating"
              fill="outline"
              placeholder="Ex. Antananarivo"
          />
        </section>

        <section class="bloc-formulaire">
          <div class="titre-bloc">
            <span class="numero">02</span>
            <div>
              <h2>Date et heure</h2>
              <p>Choisissez le moment de votre événement</p>
            </div>
          </div>

          <div class="date-card">
            <span class="date-icone"><ion-icon :icon="calendarOutline" aria-hidden="true" /></span>
            <ion-label>
              <strong>Début</strong>
              <small>Quand commence-t-il ?</small>
            </ion-label>
            <ion-datetime-button datetime="debut-picker" />
          </div>
          <ion-modal :keep-contents-mounted="true">
            <ion-datetime
                id="debut-picker"
                presentation="date-time"
                :value="debut"
                @ionChange="changerDebut"
            />
          </ion-modal>

          <div class="date-card">
            <span class="date-icone fin-icone"><ion-icon :icon="timeOutline" aria-hidden="true" /></span>
            <ion-label>
              <strong>Fin</strong>
              <small>À quelle heure se termine-t-il ?</small>
            </ion-label>
            <ion-datetime-button datetime="fin-picker" />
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
        </section>

        <section class="bloc-formulaire">
          <div class="titre-bloc">
            <span class="numero">03</span>
            <div>
              <h2>Accessibilité</h2>
              <p>Qui peut participer ?</p>
            </div>
          </div>

          <!-- Ouvert / Fermé : :value affiche le choix, @ionChange le met à jour -->
          <ion-segment class="choix-acces" :value="acces" @ionChange="changerAcces($event.detail.value)">
            <ion-segment-button value="ouvert">
              <ion-label>Ouvert</ion-label>
            </ion-segment-button>
            <ion-segment-button value="ferme">
              <ion-label>Fermé</ion-label>
            </ion-segment-button>
          </ion-segment>
          <p class="aide-acces">
            {{ acces === 'ouvert'
              ? 'Tout le monde peut participer, sans limite de places.'
              : "Le nombre de places est limité : l'inscription est refusée quand l'événement est complet." }}
          </p>

          <!-- Visible seulement pour un événement fermé -->
          <ion-input
              v-if="acces === 'ferme'"
              v-model="limite"
              class="champ"
              type="number"
              inputmode="numeric"
              min="1"
              label="Nombre de places"
              label-placement="floating"
              fill="outline"
              placeholder="Ex. 50"
          />
        </section>

        <section class="bloc-formulaire">
          <div class="titre-bloc">
            <span class="numero">04</span>
            <div>
              <h2>Organisateurs</h2>
              <p>Ajoutez les personnes qui vous aident</p>
            </div>
          </div>

          <div class="recherche-organisateur">
            <ion-input
                v-model="emailRecherche"
                type="email"
                label="Adresse e-mail"
                label-placement="floating"
                fill="outline"
                placeholder="nom@exemple.com"
                @keyup.enter="chercherOrganisateur"
            />
            <ion-button class="bouton-recherche" :disabled="rechercheEnCours" @click="chercherOrganisateur">
              {{ rechercheEnCours ? '...' : 'Chercher' }}
            </ion-button>
          </div>

          <button v-if="resultat" class="resultat-organisateur" type="button" @click="selectionnerOrganisateur">
            <span class="avatar-organisateur">{{ resultat.username.slice(0, 1).toLocaleUpperCase('fr') }}</span>
            <span class="resultat-nom">{{ resultat.username }}<small>Ajouter comme organisateur</small></span>
            <ion-icon :icon="addCircleOutline" aria-hidden="true" />
          </button>

          <div v-if="organisateurs.length" class="liste-organisateurs">
            <ion-chip
                v-for="(o, i) in organisateurs"
                :key="o.uid"
                button
                @click="retirerOrganisateur(i)"
            >
              <ion-label>{{ o.username }}</ion-label>
              <ion-icon :icon="closeCircleOutline" />
            </ion-chip>
          </div>
        </section>

        <section class="bloc-formulaire">
          <div class="titre-bloc">
            <span class="numero">05</span>
            <div>
              <h2>Photos</h2>
              <p>Une image donne envie de participer</p>
            </div>
            <span class="compteur-photos">{{ photos.length }}/{{ MAX_PHOTOS }}</span>
          </div>

          <label class="zone-telechargement">
            <input type="file" accept="image/*" multiple @change="choisirPhotos" />
            <span class="upload-icone"><ion-icon :icon="cloudUploadOutline" aria-hidden="true" /></span>
            <strong>Ajouter des photos</strong>
            <small>Images JPG, PNG ou WEBP · 5 Mo maximum chacune</small>
          </label>

          <div v-if="photos.length" class="apercus">
            <div v-for="(p, i) in photos" :key="p.url" class="apercu">
              <img :src="p.url" alt="Aperçu de la photo sélectionnée" />
              <button type="button" :aria-label="`Retirer la photo ${i + 1}`" @click="retirerPhoto(i)">
                <ion-icon :icon="closeOutline" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        <ion-button class="bouton-creer" expand="block" :disabled="enCours" @click="creer">
          <ion-spinner v-if="enCours" name="crescent" />
          <template v-else>
            Créer l'événement
            <ion-icon slot="end" :icon="arrowForwardOutline" aria-hidden="true" />
          </template>
        </ion-button>
        <p class="note-bas">Vous pourrez toujours modifier les détails plus tard.</p>
      </div>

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
  IonButtons, IonBackButton, IonSegment, IonSegmentButton,
  IonInput, IonTextarea, IonSelect, IonSelectOption,
  IonDatetimeButton, IonModal, IonDatetime,
  IonChip, IonLabel, IonButton, IonToast, IonIcon, IonSpinner,
} from '@ionic/vue';
import {
  addCircleOutline, arrowForwardOutline, calendarOutline, closeCircleOutline,
  closeOutline, cloudUploadOutline, sparklesOutline, timeOutline,
} from 'ionicons/icons';
import {creerEvenement, trouverUtilisateurParEmail} from '@/services/eventService';
import { useRouter } from 'vue-router';
import type { Organisateur, AccesEvenement } from "@/types/eventmada";
const router = useRouter();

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
const organisateurs = ref<Organisateur[]>([]);
const acces = ref<AccesEvenement>('ouvert'); // ouvert ou fermé
const limite = ref('');                       // nombre de places (utilisé seulement si fermé)
const emailRecherche = ref('');
const resultat = ref<Organisateur | null>(null); // utilisateur trouvé, pas encore ajouté
const rechercheEnCours = ref(false);
const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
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
  'limite-invalide': 'Le nombre de places doit être un entier supérieur à 0.',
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

// ---------- Accessibilité ----------
function changerAcces(valeur: unknown) {
  if (valeur === 'ouvert' || valeur === 'ferme') acces.value = valeur;
}

// ---------- Organisateurs ----------
async function chercherOrganisateur() {
  if (rechercheEnCours.value) return;
  const email = emailRecherche.value.trim();
  resultat.value = null;

  if (!EMAIL_VALIDE.test(email)) return afficherToast("Saisissez une adresse email valide.", 'danger');

  rechercheEnCours.value = true;
  try {
    const user = await trouverUtilisateurParEmail(email);
    if (!user) return afficherToast('Aucun utilisateur avec cet email.', 'danger');
    if (organisateurs.value.some((o) => o.uid === user.uid)) {
      return afficherToast('Cet organisateur est déjà dans la liste.', 'danger');
    }
    resultat.value = user;
  } catch (e: any) {
    console.error(e);
    afficherToast(messagesErreur[e.code] ?? 'Recherche impossible.', 'danger');
  } finally {
    rechercheEnCours.value = false;
  }
}

function selectionnerOrganisateur() {
  if (!resultat.value) return;
  organisateurs.value.push(resultat.value);
  resultat.value = null;
  emailRecherche.value = '';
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
  acces.value = 'ouvert';
  limite.value = '';
  emailRecherche.value = '';
  resultat.value = null;
  rechercheEnCours.value = false;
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

  // Événement fermé : le nombre de places est obligatoire (entier entre 1 et 100 000)
  const nombrePlaces = Number(limite.value);
  if (acces.value === 'ferme' && (!Number.isInteger(nombrePlaces) || nombrePlaces < 1 || nombrePlaces > 100000)) {
    return afficherToast('Indiquez un nombre de places entre 1 et 100 000.', 'danger');
  }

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
          acces: acces.value,
          limite: acces.value === 'ferme' ? nombrePlaces : null, // pas de limite si ouvert
        },
        photos.value.map((p) => p.fichier) // on n'envoie que les fichiers, pas les aperçus
    );
    afficherToast('Événement créé avec succès.', 'success');
    reinitialiser();
    router.back();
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
.creation-page {
  --background: var(--ion-background-color, #f7f8fc);
}
.creation-page::part(scroll) {
  padding-bottom: env(safe-area-inset-bottom);
}
.creation-header {
  box-shadow: none;
}
.creation-header ion-toolbar {
  --background: var(--em-surface, #fff);
  --color: var(--em-text, #1c1f33);
  --border-color: transparent;
}
.creation-header ion-back-button {
  --color: var(--ion-color-primary);
}
.creation-header ion-title {
  font-size: 15px;
  font-weight: 600;
}
.formulaire {
  max-width: 680px;
  margin: 0 auto;
  padding: 18px 17px calc(28px + env(safe-area-inset-bottom));
}
.intro {
  position: relative;
  overflow: hidden;
  margin-bottom: 20px;
  padding: 21px 20px 22px;
  border-radius: 22px;
  background:
      radial-gradient(ellipse at 100% 0%, var(--em-blob-a), transparent 46%),
      var(--em-hero);
  color: var(--em-hero-text);
}
.intro-icone {
  position: absolute;
  top: 17px;
  right: 17px;
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border: 1px solid var(--em-hero-glass-bord);
  border-radius: 14px;
  background: var(--em-hero-glass);
  color: var(--em-accent);
  font-size: 21px;
}
.surtitre {
  margin: 0 46px 8px 0;
  color: var(--em-accent);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.intro h1 {
  max-width: 300px;
  margin: 0;
  font-size: clamp(22px, 6vw, 27px);
  font-weight: 700;
  line-height: 1.15;
}
.intro-texte {
  max-width: 300px;
  margin: 8px 0 0;
  color: var(--em-hero-soft);
  font-size: 12px;
  line-height: 1.5;
}
.bloc-formulaire {
  margin-bottom: 15px;
  padding: 17px 15px 15px;
  border-radius: 19px;
  background: var(--em-surface);
  box-shadow: 0 5px 18px rgba(31, 39, 90, 0.055);
}
.titre-bloc {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 16px;
}
.numero {
  display: grid;
  flex: 0 0 36px;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: rgba(var(--ion-color-primary-rgb), 0.1);
  color: var(--ion-color-primary);
  font-size: 11px;
  font-weight: 700;
}
.titre-bloc h2 {
  margin: 0;
  color: var(--em-text);
  font-size: 14px;
  font-weight: 700;
}
.titre-bloc p {
  margin: 3px 0 0;
  color: var(--ion-color-medium);
  font-size: 10px;
}
.champ {
  --background: var(--em-champ);
  --border-color: transparent;
  --border-radius: 13px;
  --highlight-color-focused: var(--ion-color-primary);
  --color: var(--em-text);
  --placeholder-color: var(--em-muted);
  --placeholder-opacity: 0.8;
  margin: 0 0 11px;
  font-size: 13px;
}
.champ:last-child {
  margin-bottom: 0;
}
.description-champ {
  min-height: 88px;
}
.date-card {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin-top: 9px;
  padding: 11px;
  border: 1px solid rgba(var(--ion-color-primary-rgb), 0.1);
  border-radius: 14px;
  background: var(--em-surface);
}
.date-icone {
  display: grid;
  flex: 0 0 36px;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: rgba(var(--ion-color-primary-rgb), 0.1);
  color: var(--ion-color-primary);
  font-size: 18px;
}
.fin-icone {
  background: rgba(245, 165, 36, 0.14);
  color: #b77900;
}
.date-card ion-label {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 3px;
}
.date-card ion-label strong {
  color: var(--em-text);
  font-size: 12px;
  font-weight: 600;
}
.date-card ion-label small {
  color: var(--ion-color-medium);
  font-size: 9px;
}
.date-card ion-datetime-button {
  flex: none;
  --background: rgba(var(--ion-color-primary-rgb), 0.1);
  --color: var(--ion-color-primary);
  border-radius: 9px;
  font-size: 10px;
}
.recherche-organisateur {
  display: flex;
  align-items: center;
  gap: 8px;
}
.recherche-organisateur ion-input {
  --background: var(--em-champ);
  --border-color: transparent;
  --border-radius: 13px;
  --highlight-color-focused: var(--ion-color-primary);
  --color: var(--em-text);
  --placeholder-color: var(--em-muted);
  --placeholder-opacity: 0.8;
  min-width: 0;
  flex: 1;
  font-size: 12px;
}
.bouton-recherche {
  --border-radius: 12px;
  --box-shadow: none;
  height: 48px;
  margin: 0;
  font-size: 11px;
  font-weight: 600;
}
.resultat-organisateur {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  margin-top: 11px;
  padding: 10px;
  border: 1px solid rgba(var(--ion-color-primary-rgb), 0.13);
  border-radius: 14px;
  background: var(--em-surface);
  color: var(--ion-color-primary);
  text-align: left;
  cursor: pointer;
}
.avatar-organisateur {
  display: grid;
  flex: 0 0 36px;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: rgba(var(--ion-color-primary-rgb), 0.1);
  font-size: 14px;
  font-weight: 700;
}
.resultat-nom {
  display: grid;
  flex: 1;
  gap: 3px;
  color: var(--em-text);
  font-size: 12px;
  font-weight: 600;
}
.resultat-nom small {
  color: var(--ion-color-medium);
  font-size: 10px;
  font-weight: 400;
}
.resultat-organisateur > ion-icon {
  font-size: 21px;
}
.liste-organisateurs {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 10px;
}
.liste-organisateurs ion-chip {
  --background: rgba(var(--ion-color-primary-rgb), 0.1);
  --color: var(--ion-color-primary);
  margin: 0;
  font-size: 11px;
}
.liste-organisateurs ion-chip ion-icon {
  color: var(--ion-color-primary);
  font-size: 17px;
}
.compteur-photos {
  margin-left: auto;
  color: var(--ion-color-medium);
  font-size: 10px;
  font-weight: 600;
}
.zone-telechargement {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 18px 12px;
  border: 1.5px dashed rgba(var(--ion-color-primary-rgb), 0.3);
  border-radius: 15px;
  background: rgba(var(--ion-color-primary-rgb), 0.035);
  color: var(--em-text);
  text-align: center;
  cursor: pointer;
}
.zone-telechargement input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  clip-path: inset(50%);
}
.zone-telechargement:focus-within {
  outline: 2px solid var(--ion-color-primary);
  outline-offset: 2px;
}
.upload-icone {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-bottom: 2px;
  border-radius: 13px;
  background: rgba(var(--ion-color-primary-rgb), 0.1);
  color: var(--ion-color-primary);
  font-size: 20px;
}
.zone-telechargement strong {
  font-size: 12px;
  font-weight: 600;
}
.zone-telechargement small {
  color: var(--ion-color-medium);
  font-size: 9px;
}
.apercus {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
  gap: 8px;
  margin-top: 11px;
}
.apercu {
  position: relative;
  overflow: hidden;
  aspect-ratio: 1;
  border-radius: 12px;
  background: var(--em-champ);
}
.apercu img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.apercu button {
  position: absolute;
  top: 5px;
  right: 5px;
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  padding: 0;
  border: 0;
  border-radius: 9px;
  background: rgba(12, 16, 43, 0.72);
  color: #fff;
  font-size: 16px;
  cursor: pointer;
}
.bouton-creer {
  --background: linear-gradient(135deg, var(--em-cta-from), var(--em-cta-to));
  --background-activated: var(--em-cta-to);
  --color: var(--em-cta-text);
  --border-radius: 15px;
  --box-shadow: var(--em-cta-shadow);
  height: 53px;
  margin: 20px 0 0;
  font-size: 14px;
  font-weight: 600;
}
.bouton-creer ion-spinner {
  width: 21px;
  height: 21px;
}
.note-bas {
  margin: 10px 0 0;
  color: var(--ion-color-medium);
  font-size: 10px;
  text-align: center;
}
.choix-acces {
  --background: var(--em-champ);
  margin-bottom: 8px;
  border-radius: var(--em-radius-champ);
}
.aide-acces {
  margin: 8px 4px 14px;
  color: var(--ion-color-medium);
  font-size: 12px;
  line-height: 1.5;
}
@media (min-width: 600px) {
  .formulaire {
    padding-top: 24px;
  }
  .bloc-formulaire {
    padding: 20px;
  }
}
</style>