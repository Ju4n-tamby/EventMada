<template>
  <ion-page>
    <ion-content :fullscreen="true" class="invitations-page">
      <header class="invitations-hero">
        <p class="surtitre">RESTEZ CONNECTÉ</p>
        <h1>Invitations</h1>
        <button type="button" class="bouton-code" @click="router.push('/join')">
          <ion-icon :icon="keyOutline" aria-hidden="true" />
          Rejoindre avec un code
        </button>
      </header>

      <main class="contenu">
        <div v-if="chargement" class="centre">
          <ion-spinner />
        </div>
        <p v-else-if="erreur" class="centre message-erreur">{{ erreur }}</p>

        <section v-else-if="invitations.length === 0" class="etat-vide">
          <span class="icone">
            <ion-icon :icon="mailOutline" aria-hidden="true" />
          </span>
          <h2>Aucune invitation pour le moment</h2>
          <p>
            Quand un organisateur vous invite avec votre adresse e-mail, l'invitation apparaît ici.
            Vous avez reçu un code ? Utilisez « Rejoindre avec un code ».
          </p>
        </section>

        <template v-else>
          <section v-if="enAttente.length" aria-label="Invitations en attente">
            <h2 class="titre-groupe">En attente · {{ enAttente.length }}</h2>
            <article v-for="i in enAttente" :key="i.id" class="carte">
              <button type="button" class="carte-corps" @click="ouvrir(i)">
                <strong class="carte-titre">{{ i.event_titre }}</strong>
                <span class="carte-ligne">{{ formaterPeriode(i.event_debut, i.event_fin) }}</span>
                <span class="carte-ligne">{{ i.event_lieu }}</span>
                <span class="carte-de">Invité par {{ i.invite_par_nom || 'un organisateur' }}</span>
              </button>
              <div class="carte-actions">
                <button type="button" class="action action-principale" :disabled="enCoursId === i.id" @click="accepter(i)">
                  Accepter
                </button>
                <button type="button" class="action" :disabled="enCoursId === i.id" @click="refuser(i)">
                  Refuser
                </button>
              </div>
            </article>
          </section>

          <section v-if="reponses.length" aria-label="Invitations traitées">
            <h2 class="titre-groupe">Réponses · {{ reponses.length }}</h2>
            <article v-for="i in reponses" :key="i.id" class="carte">
              <button type="button" class="carte-corps" @click="ouvrir(i)">
                <span class="carte-entete">
                  <strong class="carte-titre">{{ i.event_titre }}</strong>
                  <ion-badge :color="i.statut === 'acceptee' ? 'success' : 'medium'">
                    {{ i.statut === 'acceptee' ? 'Acceptée' : 'Refusée' }}
                  </ion-badge>
                </span>
                <span class="carte-ligne">{{ formaterPeriode(i.event_debut, i.event_fin) }}</span>
                <span class="carte-ligne">{{ i.event_lieu }}</span>
                <span class="carte-de">
                  {{ i.canal === 'code' ? 'Rejoint avec un code' : `Invité par ${i.invite_par_nom || 'un organisateur'}` }}
                  <template v-if="termine(i)"> · Terminé</template>
                </span>
              </button>
              <div v-if="i.statut === 'refusee' && !termine(i)" class="carte-actions">
                <button type="button" class="action" :disabled="enCoursId === i.id" @click="accepter(i)">
                  Finalement, j'accepte
                </button>
              </div>
            </article>
          </section>
        </template>
      </main>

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
import { useRouter } from 'vue-router';
import { IonPage, IonContent, IonIcon, IonSpinner, IonBadge, IonToast } from '@ionic/vue';
import { mailOutline, keyOutline } from 'ionicons/icons';
import { ecouterMesInvitations, accepterInvitation, refuserInvitation } from '@/services/invitationService';
import { synchroniserRappels } from '@/services/notificationService';
import { formaterPeriode } from '@/utils/format';
import type { Invitation } from '@/types/eventmada';

const router = useRouter();

const invitations = ref<Invitation[]>([]);
const chargement = ref(true);
const erreur = ref('');
const enCoursId = ref(''); // invitation en cours de traitement : ses boutons sont bloqués

// Un événement terminé ne peut plus être accepté
function termine(i: Invitation): boolean {
  return i.event_fin <= new Date();
}

// À traiter : en attente ET événement pas encore terminé
const enAttente = computed(() => invitations.value.filter((i) => i.statut === 'en_attente' && !termine(i)));
// Le reste : déjà répondu, ou événement terminé
const reponses = computed(() => invitations.value.filter((i) => !enAttente.value.includes(i)));

const toast = ref({ ouvert: false, message: '', couleur: 'danger' });
function afficherToast(message: string, couleur: 'success' | 'danger') {
  toast.value = { ouvert: true, message, couleur };
}

let arreter: (() => void) | null = null;
onMounted(() => {
  arreter = ecouterMesInvitations(
      (liste) => {
        invitations.value = liste;
        chargement.value = false;
      },
      (e: any) => {
        console.error(e);
        erreur.value =
            e.code === 'permission-denied'
                ? 'Accès refusé : vérifiez les règles Firestore et votre connexion.'
                : 'Impossible de charger vos invitations.';
        chargement.value = false;
      }
  );
});
onUnmounted(() => arreter?.());

function ouvrir(i: Invitation) {
  router.push(`/events/${i.event_id}`);
}

const messagesErreur: Record<string, string> = {
  'non-connecte': 'Vous devez être connecté.',
  'permission-denied': 'Action refusée.',
};

async function accepter(i: Invitation) {
  if (enCoursId.value) return;
  enCoursId.value = i.id;
  try {
    const resultat = await accepterInvitation(i);
    afficherToast(
        resultat === 'inscrit'
            ? `Invitation acceptée : vous participez à « ${i.event_titre} ».`
            : resultat === 'complet'
                ? "Invitation acceptée, mais l'événement est complet. Répondez « Peut-être » depuis sa fiche."
                : 'Invitation acceptée.',
        'success'
    );
    synchroniserRappels(); // programme le rappel de l'événement (sans attendre)
  } catch (e: any) {
    console.error(e);
    afficherToast(messagesErreur[e.message] ?? messagesErreur[e.code] ?? 'Une erreur est survenue.', 'danger');
  } finally {
    enCoursId.value = '';
  }
}

async function refuser(i: Invitation) {
  if (enCoursId.value) return;
  enCoursId.value = i.id;
  try {
    await refuserInvitation(i);
    afficherToast('Invitation refusée.', 'success');
    synchroniserRappels();
  } catch (e: any) {
    console.error(e);
    afficherToast(messagesErreur[e.message] ?? messagesErreur[e.code] ?? 'Une erreur est survenue.', 'danger');
  } finally {
    enCoursId.value = '';
  }
}
</script>

<style scoped>
.invitations-page {
  --background: var(--ion-background-color, #f7f8fc);
}
.invitations-hero {
  padding: calc(env(safe-area-inset-top) + 26px) 22px 26px;
  border-radius: 0 0 28px 28px;
  background:
      radial-gradient(ellipse at 100% 0%, rgba(119, 111, 255, 0.3), transparent 44%),
      linear-gradient(145deg, #141b52, #222e76 68%, #303b91);
  color: #fff;
}
.surtitre {
  margin: 0;
  color: #f5b843;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.invitations-hero h1 {
  margin: 6px 0 16px;
  font-size: 28px;
  font-weight: 700;
}
/* Bouton « verre dépoli » : même langage visuel que le reste de l'en-tête */
.bouton-code {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.bouton-code ion-icon {
  font-size: 18px;
}
.bouton-code:focus-visible,
.action:focus-visible,
.carte-corps:focus-visible {
  outline: 2px solid #f5b843;
  outline-offset: 2px;
}
.contenu {
  padding: 20px 17px calc(28px + env(safe-area-inset-bottom));
}
.centre {
  display: flex;
  justify-content: center;
  margin: 30px 0;
  text-align: center;
}
.message-erreur {
  color: var(--ion-color-danger);
}
.etat-vide {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 34px 22px;
  border-radius: 20px;
  background: var(--em-surface, #fff);
  box-shadow: 0 6px 20px rgba(31, 39, 90, 0.07);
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
.etat-vide h2 {
  margin: 17px 0 7px;
  color: var(--em-text, #1c1f33);
  font-size: 16px;
  font-weight: 700;
}
.etat-vide p {
  max-width: 290px;
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 12px;
  line-height: 1.5;
}
.titre-groupe {
  margin: 4px 2px 10px;
  color: var(--ion-color-medium);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
section + section {
  margin-top: 22px;
}
.carte {
  margin-bottom: 12px;
  padding: 14px;
  border-radius: 18px;
  background: var(--em-surface, #fff);
  box-shadow: 0 6px 20px rgba(31, 39, 90, 0.07);
}
.carte-corps {
  display: grid;
  gap: 4px;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.carte-entete {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.carte-titre {
  color: var(--em-text, #1c1f33);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.25;
}
.carte-ligne {
  color: var(--ion-color-medium);
  font-size: 12px;
}
.carte-de {
  margin-top: 4px;
  color: var(--ion-color-primary);
  font-size: 11px;
  font-weight: 600;
}
.carte-actions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;
}
.action {
  min-height: 44px;
  padding: 6px 10px;
  border: 1px solid rgba(var(--ion-color-primary-rgb), 0.25);
  border-radius: 12px;
  background: var(--em-surface, #fff);
  color: var(--ion-color-primary);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.action-principale {
  border-color: var(--ion-color-primary);
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
}
.action:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>