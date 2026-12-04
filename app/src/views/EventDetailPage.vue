<template>
  <ion-page>
    <ion-header class="detail-header">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/tabs/events" text="" />
        </ion-buttons>
        <ion-title>Détail événement</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true" class="detail-page">
      <!-- États : chargement, erreur / introuvable -->
      <div v-if="chargement" class="centre">
        <ion-spinner />
      </div>
      <p v-else-if="!evenement" class="centre message-erreur">
        {{ erreur || 'Cet événement est introuvable.' }}
      </p>

      <template v-else>
        <div class="carrousel-zone">
          <div v-if="evenement.photos.length" ref="carrousel" class="carrousel" @scroll="majIndexPhoto">
            <img
                v-for="(url, i) in evenement.photos"
                :key="url"
                :src="miniature(url, 1200)"
                :alt="`${evenement.titre} (${i + 1}/${evenement.photos.length})`"
                class="photo"
            />
          </div>
          <div v-else class="photo-sans-image">
            <ion-icon :icon="calendarOutline" aria-hidden="true" />
          </div>
          <div class="voile-photo" />
          <div v-if="evenement.photos.length > 1" class="points">
            <span
                v-for="(url, i) in evenement.photos"
                :key="url"
                class="point"
                :class="{ actif: i === indexPhoto }"
            />
          </div>
        </div>

        <main class="contenu">
          <section class="resume">
            <div class="resume-entete">
              <ion-note class="categorie">{{ libelleCategorie(evenement.categorie) }}</ion-note>
              <div class="badges">
                <ion-badge :color="ferme ? 'warning' : 'success'">{{ ferme ? 'Fermé' : 'Ouvert' }}</ion-badge>
                <ion-badge v-if="termine" color="medium">Terminé</ion-badge>
              </div>
            </div>
            <h1>{{ evenement.titre }}</h1>
          </section>

          <!-- Résumé : avatars de ceux qui participent, nombre de places prises -->
          <section class="participants-ligne">
            <div class="avatars" aria-hidden="true">
              <span v-for="p in presents.slice(0, 3)" :key="p.uid" class="avatar">
                {{ p.username.slice(0, 1).toLocaleUpperCase('fr') }}
              </span>
              <span v-if="presents.length === 0" class="avatar avatar-vide">
                <ion-icon :icon="peopleOutline" />
              </span>
            </div>
            <span class="nombre-participants">
              {{ presents.length }} participant{{ presents.length === 1 ? '' : 's' }}
              <template v-if="ferme"> sur {{ limite }} places</template>
            </span>
            <ion-badge v-if="complet" color="warning">Complet</ion-badge>
          </section>

          <!-- Jauge des places : seulement pour un événement fermé -->
          <section v-if="ferme && limite" class="places" aria-label="Places disponibles">
            <div
                class="jauge"
                role="progressbar"
                :aria-valuenow="presents.length"
                aria-valuemin="0"
                :aria-valuemax="limite"
            >
              <span class="jauge-remplie" :class="{ pleine: complet }" :style="{ width: pourcentage + '%' }" />
            </div>
            <p>
              {{ complet ? 'Complet' : `${placesRestantes} place${placesRestantes === 1 ? '' : 's'} restante${placesRestantes === 1 ? '' : 's'}` }}
            </p>
          </section>

          <!-- Invitation reçue, pas encore traitée -->
          <section v-if="invitationEnAttente && monInvitation" class="invitation-bandeau" aria-label="Invitation">
            <div class="invitation-texte">
              <span class="invitation-icone"><ion-icon :icon="mailOutline" aria-hidden="true" /></span>
              <p>
                <strong>{{ monInvitation.invite_par_nom || 'Un organisateur' }}</strong>
                vous invite à cet événement.
              </p>
            </div>
            <div class="choix-statut deux-choix" role="group" aria-label="Répondre à l'invitation">
              <button type="button" class="choix actif" :disabled="enCours" @click="accepterMonInvitation">Accepter</button>
              <button type="button" class="choix" :disabled="enCours" @click="refuserMonInvitation">Refuser</button>
            </div>
          </section>

          <!-- Réponse de l'utilisateur : 3 choix, celui en cours est mis en avant -->
          <section class="reponse" aria-label="Votre participation">
            <!-- Organisateur : il ne répond pas, il invite -->
            <template v-if="estOrganisateur">
              <p class="texte-secondaire">Vous organisez cet événement.</p>
              <button v-if="!termine" type="button" class="choix actif bouton-inviter" @click="router.push(`/events/${id}/invite`)">
                <ion-icon :icon="personAddOutline" aria-hidden="true" />
                Inviter des personnes
              </button>
            </template>

            <!-- Événement fermé sans invitation acceptée : accès restreint -->
            <template v-else-if="accesRestreint">
              <h2><ion-icon :icon="lockClosedOutline" aria-hidden="true" /> Sur invitation</h2>
              <p class="aide-reponse sans-marge">
                Cet événement est fermé : il faut une invitation d'un organisateur pour y répondre.
              </p>
              <template v-if="monInvitation?.statut === 'refusee'">
                <p class="aide-reponse">Vous avez refusé cette invitation.</p>
                <button type="button" class="retirer" :disabled="enCours" @click="accepterMonInvitation">
                  Finalement, j'accepte
                </button>
              </template>
              <button v-else-if="!invitationEnAttente" type="button" class="choix actif bouton-inviter" @click="router.push('/join')">
                <ion-icon :icon="keyOutline" aria-hidden="true" />
                Rejoindre avec un code
              </button>
            </template>

            <template v-else>
              <h2>Votre réponse</h2>
              <div class="choix-statut" role="group" aria-label="Votre réponse">
                <button
                    v-for="s in LISTE_STATUTS"
                    :key="s.cle"
                    type="button"
                    class="choix"
                    :class="{ actif: maReponse === s.cle }"
                    :disabled="bloque(s.cle)"
                    :aria-pressed="maReponse === s.cle"
                    @click="choisirStatut(s.cle)"
                >
                  {{ s.libelle }}
                </button>
              </div>
              <p v-if="termine" class="aide-reponse">L'événement est terminé : les réponses sont closes.</p>
              <p v-else-if="complet && maReponse !== 'participe'" class="aide-reponse">
                Il n'y a plus de place. Vous pouvez répondre « Peut-être ».
              </p>
              <button v-if="maReponse && !termine" type="button" class="retirer" :disabled="enCours" @click="retirerReponse">
                Retirer ma réponse
              </button>
            </template>
          </section>

          <section class="infos-evenement" aria-label="Informations sur l'événement">
            <div class="info-carte">
              <span class="info-icone"><ion-icon :icon="calendarOutline" aria-hidden="true" /></span>
              <div>
                <strong>{{ evenement.debut.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) }}</strong>
                <span class="info-libelle">{{ evenement.debut.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) }} – {{ evenement.fin.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) }}</span>
              </div>
            </div>
            <div class="info-carte">
              <span class="info-icone"><ion-icon :icon="locationOutline" aria-hidden="true" /></span>
              <div>
                <strong>{{ evenement.lieu }}</strong>
                <span class="info-libelle">Lieu de l'événement</span>
              </div>
            </div>
          </section>

          <section class="carte-plan" aria-label="Aperçu illustratif du lieu">
            <svg class="plan-rues" viewBox="0 0 640 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <path d="M-20 35 140 70 245 22 370 58 670 8M-10 145 120 102 240 158 360 112 655 164M65-15 110 200M230-20 275 200M440-15 400 205M555-10 510 195" />
              <path class="rue-principale" d="M-10 92 125 55 245 104 365 70 650 120M310-15 330 195" />
              <path class="rue-secondaire" d="M15 12 205 180M475 0 590 180" />
            </svg>
            <div class="plan-indication">
              <span><ion-icon :icon="locationOutline" /></span>
              <strong>{{ evenement.lieu }}</strong>
            </div>
          </section>

          <section class="section-detail about">
            <h2>À propos de l'événement</h2>
            <p v-if="evenement.description" class="description">{{ evenement.description }}</p>
            <p v-else class="texte-secondaire">Aucune description pour le moment.</p>
          </section>

          <section class="section-detail organisateurs">
            <h2>Organisateurs</h2>
            <div v-if="evenement.organisateurs.length" class="liste-organisateurs">
              <ion-chip v-for="(o, i) in evenement.organisateurs" :key="o.uid || i">
                <ion-label>{{ o.username }}</ion-label>
              </ion-chip>
            </div>
            <p v-else class="texte-secondaire">Aucun organisateur renseigné.</p>
          </section>

          <section v-if="participants.length" class="section-detail invites">
            <h2>Participants</h2>
            <div v-for="g in groupes" :key="g.cle" class="groupe-statut">
              <h3>{{ g.groupe }} · {{ g.membres.length }}</h3>
              <div class="liste-invites">
                <div v-for="p in g.membres" :key="p.uid" class="invite">
                  <span class="avatar">{{ p.username.slice(0, 1).toLocaleUpperCase('fr') }}</span>
                  <span class="nom-invite">{{ p.username }}<small v-if="p.uid === monUid">Vous</small></span>
                </div>
              </div>
            </div>
          </section>
        </main>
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
import { useRoute, useRouter } from 'vue-router';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent,
  IonSpinner, IonBadge, IonNote, IonChip, IonLabel, IonButton, IonIcon, IonToast,
} from '@ionic/vue';
import {
  calendarOutline, locationOutline, peopleOutline,
  mailOutline, lockClosedOutline, keyOutline, personAddOutline,
} from 'ionicons/icons';
import { auth } from '@/firebase';
import { ecouterEvenement, ecouterParticipants, repondre, quitter } from '@/services/eventService';
import { ecouterMonInvitation, accepterInvitation, refuserInvitation } from '@/services/invitationService';
import { synchroniserRappels } from '@/services/notificationService';
import { libelleCategorie, miniature } from '@/utils/format';
import { LISTE_STATUTS, resteDeLaPlace } from '@/utils/participation';
import type { Evenement, Invitation, Participant, StatutParticipation } from '@/types/eventmada';

// On lit l'identifiant UNE fois, à l'ouverture : pendant la transition de sortie,
// Ionic peut vider route.params et on perdrait l'id.
const route = useRoute();
const router = useRouter();
const id = route.params.id as string;
const monUid = auth.currentUser?.uid ?? '';

// ---------- État de la page ----------
const evenement = ref<Evenement | null>(null);
const participants = ref<Participant[]>([]);
const monInvitation = ref<Invitation | null>(null); // mon invitation à cet événement (null = aucune)
const chargement = ref(true);
const erreur = ref('');
const enCours = ref(false); // bloque le bouton pendant une requête

const estOrganisateur = computed(() => {
  if (!evenement.value) return false;

  return evenement.value.createur_id === monUid
      || evenement.value.organisateurs.some(o => o.uid === monUid);
});

// Ma réponse (null = je n'ai pas encore répondu)
const maReponse = computed<StatutParticipation | null>(
    () => participants.value.find((p) => p.uid === monUid)?.statut ?? null
);

// Ceux qui ont répondu "je participe" : ce sont eux qui prennent les places
const presents = computed(() => participants.value.filter((p) => p.statut === 'participe'));

const ferme = computed(() => evenement.value?.acces === 'ferme');
const limite = computed(() => evenement.value?.limite ?? null);

// Complet = plus aucune place (un événement ouvert n'est jamais complet)
const complet = computed(() => !resteDeLaPlace(presents.value.length, limite.value));
const placesRestantes = computed(() =>
    limite.value === null ? null : Math.max(0, limite.value - presents.value.length)
);
const pourcentage = computed(() =>
    limite.value ? Math.min(100, Math.round((presents.value.length / limite.value) * 100)) : 0
);

// Participants regroupés par réponse : seuls les groupes non vides sont affichés
const groupes = computed(() =>
    LISTE_STATUTS
        .map((s) => ({ ...s, membres: participants.value.filter((p) => p.statut === s.cle) }))
        .filter((g) => g.membres.length > 0)
);
const termine = computed(() => !!evenement.value && evenement.value.fin < new Date());

// Invitation reçue et pas encore traitée (on propose Accepter / Refuser)
const invitationEnAttente = computed(
    () => monInvitation.value?.statut === 'en_attente' && !estOrganisateur.value && !termine.value
);

// Événement fermé : on ne peut répondre qu'avec une invitation acceptée.
// Une personne qui avait DÉJÀ répondu avant l'arrivée des invitations garde son accès.
const accesRestreint = computed(
    () => ferme.value
        && !estOrganisateur.value
        && monInvitation.value?.statut !== 'acceptee'
        && maReponse.value === null
);

// Toast (même principe que les autres pages)
const toast = ref({ ouvert: false, message: '', couleur: 'danger' });
function afficherToast(message: string, couleur: 'success' | 'danger') {
  toast.value = { ouvert: true, message, couleur };
}

// ---------- Écoute Firestore ----------
let arreterEvenement: (() => void) | null = null;
let arreterParticipants: (() => void) | null = null;
let arreterInvitation: (() => void) | null = null;

onMounted(() => {
  arreterEvenement = ecouterEvenement(
      id,
      (e) => {
        evenement.value = e;
        chargement.value = false;
      },
      (err: any) => {
        console.error(err);
        erreur.value =
            err.code === 'permission-denied'
                ? 'Accès refusé : vérifiez les règles Firestore et votre connexion.'
                : "Impossible de charger l'événement.";
        chargement.value = false;
      }
  );

  arreterParticipants = ecouterParticipants(
      id,
      (liste) => (participants.value = liste),
      (err) => console.error(err)
  );

  arreterInvitation = ecouterMonInvitation(
      id,
      (inv) => (monInvitation.value = inv),
      (err) => console.error('Invitation :', err)
  );
});

onUnmounted(() => {
  arreterEvenement?.();
  arreterParticipants?.();
  arreterInvitation?.();
});

// ---------- Carrousel ----------
const carrousel = ref<HTMLElement | null>(null);
const indexPhoto = ref(0);

// À chaque défilement : photo affichée = position / largeur d'une photo
function majIndexPhoto() {
  const el = carrousel.value;
  if (!el || el.clientWidth === 0) return;
  indexPhoto.value = Math.round(el.scrollLeft / el.clientWidth);
}

// ---------- Participation ----------
const messagesErreur: Record<string, string> = {
  'non-connecte': 'Vous devez être connecté.',
  'complet': "L'événement est complet : il n'y a plus de place.",
  'evenement-termine': "L'événement est terminé : les réponses sont closes.",
  'evenement-introuvable': "Cet événement n'existe plus.",
  'organisateur': 'Vous organisez cet événement : vous ne pouvez pas y répondre.',
  'permission-denied': 'Action refusée (événement terminé, complet ou sur invitation).',
};

const messagesSucces: Record<StatutParticipation, string> = {
  participe: 'Vous participez à cet événement.',
  peut_etre: 'Réponse enregistrée : peut-être.',
  ne_participe_pas: 'Réponse enregistrée : vous ne participez pas.',
};

// Un bouton est bloqué : pendant une requête, quand l'événement est terminé, ou quand il est
// complet (sauf si je participe déjà : ma place m'appartient, je peux seulement changer d'avis).
function bloque(statut: StatutParticipation): boolean {
  return enCours.value
      || termine.value
      || (statut === 'participe' && complet.value && maReponse.value !== 'participe');
}

async function choisirStatut(statut: StatutParticipation) {
  if (bloque(statut) || statut === maReponse.value) return;
  enCours.value = true;
  try {
    await repondre(id, statut);
    afficherToast(messagesSucces[statut], 'success');
    // Programme (ou annule) le rappel de cet événement sur le téléphone.
    // Pas de await : l'écran ne doit pas attendre cette synchronisation.
    synchroniserRappels();
    // Pas besoin de mettre la liste à jour à la main : l'écoute temps réel s'en charge.
  } catch (e: any) {
    console.error(e);
    afficherToast(messagesErreur[e.message] ?? messagesErreur[e.code] ?? 'Une erreur est survenue.', 'danger');
  } finally {
    enCours.value = false;
  }
}

// ---------- Invitation ----------
async function accepterMonInvitation() {
  if (!monInvitation.value || enCours.value) return;
  enCours.value = true;
  try {
    const resultat = await accepterInvitation(monInvitation.value);
    afficherToast(
        resultat === 'inscrit'
            ? 'Invitation acceptée : vous participez à cet événement.'
            : resultat === 'complet'
                ? "Invitation acceptée, mais l'événement est complet. Vous pouvez répondre « Peut-être »."
                : 'Invitation acceptée.',
        'success'
    );
    synchroniserRappels();
  } catch (e: any) {
    console.error(e);
    afficherToast(messagesErreur[e.message] ?? messagesErreur[e.code] ?? 'Une erreur est survenue.', 'danger');
  } finally {
    enCours.value = false;
  }
}

async function refuserMonInvitation() {
  if (!monInvitation.value || enCours.value) return;
  enCours.value = true;
  try {
    await refuserInvitation(monInvitation.value);
    afficherToast('Invitation refusée.', 'success');
    synchroniserRappels();
  } catch (e: any) {
    console.error(e);
    afficherToast(messagesErreur[e.message] ?? messagesErreur[e.code] ?? 'Une erreur est survenue.', 'danger');
  } finally {
    enCours.value = false;
  }
}

async function retirerReponse() {
  if (enCours.value) return;
  enCours.value = true;
  try {
    await quitter(id);
    afficherToast('Votre réponse a été retirée.', 'success');
    synchroniserRappels();
  } catch (e: any) {
    console.error(e);
    afficherToast(messagesErreur[e.message] ?? messagesErreur[e.code] ?? 'Une erreur est survenue.', 'danger');
  } finally {
    enCours.value = false;
  }
}
</script>

<style scoped>
.detail-header {
  position: absolute;
  z-index: 5;
  inset: 0 0 auto;
  box-shadow: none;
}
.detail-header ion-toolbar {
  --background: rgba(13, 30, 66, 0.18);
  --color: #fff;
  --border-color: transparent;
  --min-height: 56px;
  --padding-top: env(safe-area-inset-top);
  backdrop-filter: blur(7px);
}
.detail-header ion-back-button {
  --color: #fff;
  --background: rgba(255, 255, 255, 0.2);
  --border-radius: 12px;
  margin-left: 8px;
}
.detail-header ion-title {
  color: #fff;
  font-size: 14px;
  font-weight: 600;
}
.detail-page {
  --background: var(--em-surface);
}
.centre {
  display: flex;
  justify-content: center;
  margin: 40px 20px;
  text-align: center;
}
.message-erreur {
  color: var(--ion-color-danger);
}
.carrousel-zone {
  position: relative;
  overflow: hidden;
  height: 310px;
  background: var(--em-hero);
}
.carrousel {
  display: flex;
  width: 100%;
  height: 100%;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  background: var(--em-hero);
}
.carrousel::-webkit-scrollbar {
  display: none;
}
.photo-sans-image {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  background:
      radial-gradient(ellipse at 75% 20%, rgba(119, 111, 255, 0.4), transparent 40%),
      linear-gradient(145deg, #141b52, #222e76 68%, #303b91);
  color: rgba(255, 255, 255, 0.78);
}
.photo-sans-image ion-icon {
  font-size: 58px;
}
.photo {
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  object-fit: cover;
  scroll-snap-align: start;
}
.voile-photo {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(7, 17, 47, 0.12), transparent 45%, rgba(7, 17, 47, 0.28));
}
.points {
  position: absolute;
  bottom: 43px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 6px;
  pointer-events: none;
}
.point {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.55);
}
.point.actif {
  background: #fff;
}
.contenu {
  position: relative;
  padding: 0 15px calc(30px + env(safe-area-inset-bottom));
  background: var(--em-surface);
}
.resume {
  position: relative;
  z-index: 1;
  margin: -29px 0 12px;
  padding: 16px 15px 15px;
  border-radius: 17px;
  background: var(--em-surface);
  box-shadow: 0 8px 24px rgba(20, 27, 82, 0.15);
}
.resume-entete {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.resume .categorie {
  color: var(--ion-color-primary);
  font-size: 11px;
  font-weight: 700;
}
.contenu h1 {
  margin: 7px 0 0;
  color: var(--em-text);
  font-size: clamp(18px, 5vw, 22px);
  line-height: 1.2;
  font-weight: 700;
}
.resume ion-badge {
  font-size: 10px;
}
.participants-ligne {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 46px;
  margin: 0 2px 16px;
}
.avatars {
  display: flex;
  align-items: center;
  padding-left: 2px;
}
.avatar {
  display: grid;
  flex: 0 0 30px;
  place-items: center;
  width: 30px;
  height: 30px;
  margin-left: -4px;
  border: 2px solid var(--em-surface);
  border-radius: 50%;
  background: linear-gradient(145deg, #f3c7a6, #a56a58);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
}
.avatar:nth-child(2) {
  background: linear-gradient(145deg, #e6c1a8, #575d80);
}
.avatar:nth-child(3) {
  background: linear-gradient(145deg, #edd1ad, #94704b);
}
.avatar-vide {
  margin-left: 0;
  background: rgba(var(--ion-color-primary-rgb), 0.12);
  color: var(--ion-color-primary);
}
.nombre-participants {
  flex: 1;
  min-width: 0;
  color: var(--ion-color-primary);
  font-size: 11px;
  font-weight: 600;
}
.infos-evenement {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-bottom: 15px;
  padding: 8px 0 12px;
}
.info-carte {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding: 5px 10px;
  text-align: center;
}
.info-carte + .info-carte {
  border-left: 1px solid rgba(var(--ion-color-primary-rgb), 0.1);
}
.info-icone {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 11px;
  background: rgba(var(--ion-color-primary-rgb), 0.1);
  color: var(--ion-color-primary);
  font-size: 17px;
}
.info-carte > div {
  display: grid;
  min-width: 0;
  gap: 3px;
}
.info-libelle {
  color: var(--ion-color-medium);
  font-size: 9px;
  font-weight: 500;
}
.info-carte strong {
  overflow: hidden;
  color: var(--em-text);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.carte-plan {
  position: relative;
  overflow: hidden;
  height: 136px;
  border-radius: 14px;
  background-color: #f0f2f1;
  background-image:
      linear-gradient(25deg, transparent 47%, rgba(139, 173, 155, 0.17) 48%, rgba(139, 173, 155, 0.17) 53%, transparent 54%),
      linear-gradient(115deg, transparent 43%, rgba(173, 184, 183, 0.22) 44%, rgba(173, 184, 183, 0.22) 49%, transparent 50%),
      repeating-linear-gradient(0deg, transparent 0 28px, rgba(164, 174, 178, 0.13) 29px 30px);
}
.plan-rues {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: none;
  stroke: rgba(255, 255, 255, 0.95);
  stroke-width: 8;
}
.plan-rues .rue-principale {
  stroke: rgba(255, 255, 255, 0.95);
  stroke-width: 15;
}
.plan-rues .rue-secondaire {
  stroke: rgba(195, 205, 198, 0.75);
  stroke-width: 5;
}
.plan-indication {
  position: absolute;
  top: 50%;
  left: 50%;
  display: grid;
  justify-items: center;
  gap: 5px;
  max-width: 85%;
  transform: translate(-50%, -50%);
}
.plan-indication span {
  display: grid;
  place-items: center;
  width: 31px;
  height: 31px;
  border: 3px solid #fff;
  border-radius: 10px;
  background: var(--ion-color-primary);
  color: #fff;
  font-size: 16px;
  box-shadow: 0 3px 8px rgba(20, 27, 82, 0.2);
}
.plan-indication strong {
  overflow: hidden;
  max-width: 100%;
  padding: 4px 8px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--em-text);
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.section-detail {
  margin-top: 18px;
}
.section-detail h2 {
  margin: 0 0 7px;
  color: var(--em-text);
  font-size: 15px;
  font-weight: 700;
}
.about .description,
.about .texte-secondaire {
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-line;
}
.liste-organisateurs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.contenu ion-chip {
  --background: rgba(var(--ion-color-primary-rgb), 0.1);
  --color: var(--ion-color-primary);
  margin: 0 5px 0 0;
  font-size: 10px;
}
.texte-secondaire {
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 12px;
  line-height: 1.5;
}
.liste-invites {
  display: grid;
  gap: 10px;
}
.invite {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.nom-invite {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  overflow: hidden;
  color: var(--em-text);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nom-invite small {
  color: var(--ion-color-primary);
  font-size: 10px;
}
.badges {
  display: flex;
  gap: 6px;
}
.places {
  margin: -6px 2px 16px;
}
.jauge {
  height: 8px;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--ion-color-primary-rgb), 0.12);
}
.jauge-remplie {
  display: block;
  height: 100%;
  border-radius: 8px;
  background: var(--ion-color-primary);
  transition: width 0.3s ease;
}
.jauge-remplie.pleine {
  background: var(--ion-color-warning);
}
.places p {
  margin: 6px 0 0;
  color: var(--ion-color-medium);
  font-size: 11px;
}
.reponse {
  margin: 0 2px 8px;
  padding: 14px;
  border-radius: 16px;
  background: rgba(var(--ion-color-primary-rgb), 0.06);
}
.reponse h2 {
  margin: 0 0 10px;
  color: var(--em-text);
  font-size: 14px;
  font-weight: 700;
}
.choix-statut {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.choix {
  min-height: 44px;
  padding: 6px 4px;
  border: 1px solid rgba(var(--ion-color-primary-rgb), 0.25);
  border-radius: 12px;
  background: var(--em-surface);
  color: var(--ion-color-primary);
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.25;
  cursor: pointer;
}
.choix.actif {
  border-color: var(--ion-color-primary);
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
}
.choix:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.aide-reponse {
  margin: 10px 0 0;
  color: var(--ion-color-medium);
  font-size: 11px;
  line-height: 1.4;
}
.retirer {
  margin: 10px 0 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ion-color-medium);
  font: inherit;
  font-size: 11px;
  text-decoration: underline;
  cursor: pointer;
}
.groupe-statut + .groupe-statut {
  margin-top: 14px;
}
.groupe-statut h3 {
  margin: 0 0 8px;
  color: var(--ion-color-medium);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
/* ----- Invitation ----- */
.invitation-bandeau {
  margin: 0 2px 12px;
  padding: 14px;
  border: 1px solid rgba(var(--ion-color-primary-rgb), 0.25);
  border-radius: 16px;
  background: rgba(var(--ion-color-primary-rgb), 0.08);
}
.invitation-texte {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.invitation-texte p {
  margin: 0;
  color: var(--em-text);
  font-size: 13px;
  line-height: 1.4;
}
.invitation-icone {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
  font-size: 18px;
}
.deux-choix {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.reponse h2 ion-icon {
  vertical-align: -2px;
}
.aide-reponse.sans-marge {
  margin-top: 0;
}
.bouton-inviter {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-top: 12px;
  font-size: 13px;
}
.bouton-inviter ion-icon {
  font-size: 18px;
}
@media (max-width: 360px) {
  .carrousel-zone {
    height: 280px;
  }
  .contenu {
    padding-right: 12px;
    padding-left: 12px;
  }
  .info-carte {
    padding-right: 5px;
    padding-left: 5px;
  }
}
</style>