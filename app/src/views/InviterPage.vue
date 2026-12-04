<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button :default-href="`/events/${id}`" text="" />
        </ion-buttons>
        <ion-title>Inviter</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div v-if="chargement" class="centre">
        <ion-spinner />
      </div>
      <p v-else-if="!evenement" class="centre message-erreur">{{ erreur || 'Cet événement est introuvable.' }}</p>
      <p v-else-if="!estOrganisateur" class="centre message-erreur">
        Seuls les organisateurs peuvent inviter des personnes.
      </p>

      <template v-else>
        <p class="evenement-nom">{{ evenement.titre }}</p>

        <!-- ===== Par e-mail ===== -->
        <section class="bloc" aria-labelledby="titre-email">
          <h2 id="titre-email">Inviter par e-mail</h2>
          <p class="aide">
            L'invité retrouvera l'invitation dans l'application, onglet « Invitations », en se connectant avec cette adresse.
            Aucun e-mail n'est envoyé.
          </p>

          <div class="champ">
            <ion-icon :icon="mailOutline" aria-hidden="true" />
            <ion-input
                v-model="email"
                type="email"
                aria-label="Adresse e-mail de l'invité"
                placeholder="adresse@exemple.com"
                autocomplete="off"
                enterkeyhint="send"
                @keyup.enter="inviter"
            />
          </div>
          <ion-button expand="block" class="cta" :disabled="enCours || termine" @click="inviter">
            <ion-spinner v-if="enCours" name="crescent" />
            <template v-else>Envoyer l'invitation</template>
          </ion-button>
          <p v-if="termine" class="aide">L'événement est terminé : on ne peut plus inviter.</p>

          <!-- Invitations déjà envoyées -->
          <div v-if="invitations.length" class="liste">
            <h3>Invitations · {{ invitations.length }}</h3>
            <div v-for="i in invitations" :key="i.id" class="ligne">
              <div class="ligne-texte">
                <span class="ligne-email">{{ i.email }}</span>
                <span class="ligne-detail">{{ i.canal === 'code' ? 'A utilisé le code' : 'Invitée par e-mail' }}</span>
              </div>
              <ion-badge :color="couleurStatut(i.statut)">{{ libelleStatut(i.statut) }}</ion-badge>
              <button type="button" class="retirer" :aria-label="`Retirer l'invitation de ${i.email}`" @click="retirer(i)">
                <ion-icon :icon="closeOutline" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        <!-- ===== Par code ===== -->
        <section class="bloc" aria-labelledby="titre-code">
          <h2 id="titre-code">Inviter par code</h2>
          <p class="aide">
            Partagez ce code par WhatsApp, SMS, e-mail... Chaque personne le saisit dans
            « Rejoindre avec un code » pour accéder à l'événement.
          </p>

          <div class="code" aria-live="polite">
            <template v-if="code">{{ formaterCode(code) }}</template>
            <ion-spinner v-else-if="!erreurCode" name="dots" />
            <span v-else class="code-erreur">{{ erreurCode }}</span>
          </div>

          <div class="boutons-code">
            <ion-button class="cta" :disabled="!code || termine" @click="partager">
              <ion-icon slot="start" :icon="shareOutline" aria-hidden="true" />
              Partager
            </ion-button>
            <ion-button fill="outline" class="secondaire" :disabled="!code || enCours" @click="demanderNouveauCode">
              <ion-icon slot="start" :icon="refreshOutline" aria-hidden="true" />
              Nouveau code
            </ion-button>
          </div>
        </section>
      </template>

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
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent,
  IonInput, IonButton, IonIcon, IonSpinner, IonBadge, IonToast, alertController,
} from '@ionic/vue';
import { mailOutline, closeOutline, shareOutline, refreshOutline } from 'ionicons/icons';
import { auth } from '@/firebase';
import { ecouterEvenement } from '@/services/eventService';
import {
  inviterParEmail, ecouterInvitationsEvenement, annulerInvitation,
  codeInvitation, renouvelerCode, partagerInvitation, formaterCode,
} from '@/services/invitationService';
import type { Evenement, Invitation, StatutInvitation } from '@/types/eventmada';

// Identifiant lu une seule fois, à l'ouverture (voir EventDetailPage)
const route = useRoute();
const id = route.params.id as string;
const monUid = auth.currentUser?.uid ?? '';

const evenement = ref<Evenement | null>(null);
const invitations = ref<Invitation[]>([]);
const code = ref('');
const chargement = ref(true);
const erreur = ref('');
const erreurCode = ref('');
const email = ref('');
const enCours = ref(false);

const estOrganisateur = computed(
    () => !!evenement.value
        && (evenement.value.createur_id === monUid || evenement.value.organisateurs.some((o) => o.uid === monUid))
);
const termine = computed(() => !!evenement.value && evenement.value.fin <= new Date());

const toast = ref({ ouvert: false, message: '', couleur: 'danger' });
function afficherToast(message: string, couleur: 'success' | 'danger') {
  toast.value = { ouvert: true, message, couleur };
}

function libelleStatut(s: StatutInvitation): string {
  return s === 'en_attente' ? 'En attente' : s === 'acceptee' ? 'Acceptée' : 'Refusée';
}
function couleurStatut(s: StatutInvitation): string {
  return s === 'acceptee' ? 'success' : s === 'refusee' ? 'medium' : 'warning';
}

const messagesErreur: Record<string, string> = {
  'non-connecte': 'Vous devez être connecté.',
  'email-invalide': "Cette adresse e-mail n'est pas valide.",
  'pas-organisateur': 'Seuls les organisateurs peuvent inviter.',
  'evenement-termine': "L'événement est terminé.",
  'soi-meme': "C'est votre propre adresse : vous organisez déjà cet événement.",
  'deja-organisateur': 'Cette personne organise déjà cet événement.',
  'deja-invite': 'Cette adresse a déjà reçu une invitation.',
  'code-indisponible': 'Impossible de générer un code. Réessayez.',
  'permission-denied': 'Action refusée par les règles de sécurité Firestore.',
};
function messageErreur(e: any): string {
  return messagesErreur[e.message] ?? messagesErreur[e.code] ?? 'Une erreur est survenue.';
}

// ---------- Écoute Firestore ----------
let arreterEvenement: (() => void) | null = null;
let arreterInvitations: (() => void) | null = null;
let invitationsDemarrees = false;

// Les invitations et le code ne sont chargés qu'une fois sûr que l'utilisateur est organisateur
// (sinon les règles Firestore refuseraient la lecture et on afficherait une erreur inutile).
async function demarrerOrganisateur() {
  if (invitationsDemarrees) return;
  invitationsDemarrees = true;

  arreterInvitations = ecouterInvitationsEvenement(
      id,
      (liste) => (invitations.value = liste),
      (e) => console.error('Invitations :', e)
  );

  try {
    code.value = await codeInvitation(id);
  } catch (e: any) {
    console.error(e);
    erreurCode.value = messageErreur(e);
  }
}

onMounted(() => {
  arreterEvenement = ecouterEvenement(
      id,
      (e) => {
        evenement.value = e;
        chargement.value = false;
        if (estOrganisateur.value) demarrerOrganisateur();
      },
      (err: any) => {
        console.error(err);
        erreur.value = "Impossible de charger l'événement.";
        chargement.value = false;
      }
  );
});

onUnmounted(() => {
  arreterEvenement?.();
  arreterInvitations?.();
});

// ---------- Actions ----------
async function inviter() {
  if (enCours.value || !evenement.value) return;
  enCours.value = true;
  try {
    await inviterParEmail(evenement.value, email.value);
    afficherToast(`Invitation enregistrée pour ${email.value.trim().toLowerCase()}.`, 'success');
    email.value = '';
  } catch (e: any) {
    console.error(e);
    afficherToast(messageErreur(e), 'danger');
  } finally {
    enCours.value = false;
  }
}

async function retirer(i: Invitation) {
  try {
    await annulerInvitation(i.id);
    afficherToast('Invitation retirée.', 'success');
  } catch (e: any) {
    console.error(e);
    afficherToast(messageErreur(e), 'danger');
  }
}

async function partager() {
  if (!evenement.value || !code.value) return;
  try {
    const resultat = await partagerInvitation(evenement.value, code.value);
    if (resultat === 'copie') afficherToast('Message copié : collez-le où vous voulez.', 'success');
  } catch (e: any) {
    console.error(e);
    afficherToast("Le partage n'a pas pu s'ouvrir.", 'danger');
  }
}

// Confirmation avant de remplacer le code : l'ancien cessera de fonctionner
async function demanderNouveauCode() {
  const alerte = await alertController.create({
    header: 'Générer un nouveau code ?',
    message: "L'ancien code ne fonctionnera plus. Les personnes qui l'ont déjà utilisé gardent leur accès.",
    buttons: [
      { text: 'Annuler', role: 'cancel' },
      { text: 'Générer', role: 'confirm' },
    ],
  });
  await alerte.present();
  const { role } = await alerte.onDidDismiss();
  if (role !== 'confirm') return;

  enCours.value = true;
  try {
    code.value = await renouvelerCode(id);
    afficherToast('Nouveau code généré.', 'success');
  } catch (e: any) {
    console.error(e);
    afficherToast(messageErreur(e), 'danger');
  } finally {
    enCours.value = false;
  }
}
</script>

<style scoped>
.centre {
  display: flex;
  justify-content: center;
  margin: 40px 20px;
  text-align: center;
}
.message-erreur {
  color: var(--ion-color-danger);
}
.evenement-nom {
  margin: 4px 2px 16px;
  color: var(--ion-color-primary);
  font-size: 13px;
  font-weight: 600;
}
.bloc {
  margin-bottom: 18px;
  padding: 16px;
  border-radius: 18px;
  background: var(--em-surface);
  box-shadow: 0 6px 20px rgba(31, 39, 90, 0.07);
}
.bloc h2 {
  margin: 0 0 6px;
  color: var(--em-text);
  font-size: 16px;
  font-weight: 700;
}
.aide {
  margin: 0 0 14px;
  color: var(--ion-color-medium);
  font-size: 12px;
  line-height: 1.5;
}
.champ {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  padding: 0 12px 0 16px;
  background: var(--em-champ);
  border: 1.5px solid transparent;
  border-radius: var(--em-radius-champ);
  color: var(--em-muted);
  transition: border-color 0.15s, box-shadow 0.15s, color 0.15s;
}
.champ:focus-within {
  border-color: var(--ion-color-primary);
  box-shadow: 0 0 0 4px rgba(var(--ion-color-primary-rgb), 0.16);
  color: var(--ion-color-primary);
}
.champ ion-icon {
  flex: none;
  font-size: 20px;
}
.champ ion-input {
  --background: transparent;
  --color: var(--em-text);
  --placeholder-color: var(--em-muted);
  --placeholder-opacity: 1;
  --padding-start: 0;
  --padding-end: 0;
  min-height: 54px;
}
.cta {
  --background: linear-gradient(135deg, var(--em-cta-from), var(--em-cta-to));
  --color: var(--em-cta-text);
  --border-radius: var(--em-radius-champ);
  --box-shadow: var(--em-cta-shadow);
  height: 52px;
  margin: 0;
  font-weight: 600;
}
.secondaire {
  --border-radius: var(--em-radius-champ);
  height: 52px;
  margin: 0;
  font-weight: 600;
}
.liste {
  margin-top: 18px;
}
.liste h3 {
  margin: 0 0 8px;
  color: var(--ion-color-medium);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.ligne {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 52px;
  border-top: 1px solid rgba(var(--ion-color-primary-rgb), 0.08);
}
.ligne-texte {
  display: grid;
  flex: 1;
  min-width: 0;
}
.ligne-email {
  overflow: hidden;
  color: var(--em-text);
  font-size: 13px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ligne-detail {
  color: var(--ion-color-medium);
  font-size: 11px;
}
.retirer {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-right: -10px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ion-color-medium);
  font-size: 20px;
  cursor: pointer;
}
.retirer:focus-visible {
  outline: 2px solid var(--ion-color-primary);
  border-radius: 12px;
}
.code {
  display: grid;
  place-items: center;
  min-height: 70px;
  margin-bottom: 14px;
  border: 1.5px dashed rgba(var(--ion-color-primary-rgb), 0.35);
  border-radius: 16px;
  background: rgba(var(--ion-color-primary-rgb), 0.06);
  color: var(--ion-color-primary);
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 0.18em;
  user-select: all; /* un appui long sélectionne tout le code */
}
.code-erreur {
  padding: 0 12px;
  color: var(--ion-color-danger);
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0;
  text-align: center;
}
.boutons-code {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
</style>