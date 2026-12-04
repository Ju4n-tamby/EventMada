<template>
  <ion-page>
    <ion-content :fullscreen="true" class="page-accueil">
      <header class="hero">
        <div class="hero-top">
          <div>
            <p class="marque">EVENTMADA</p>
            <p class="bonjour">Bonjour 👋</p>
          </div>
          <ion-button class="action-hero" fill="clear" aria-label="Ouvrir les paramètres" @click="router.push('/preferences')">
            <ion-icon :icon="settingsOutline" slot="icon-only" />
          </ion-button>
        </div>
        <h1>Découvrez des événements <span>incroyables</span></h1>
        <p class="accroche">Trouvez votre prochaine sortie à Madagascar.</p>
        <ion-searchbar
            v-model="recherche"
            class="recherche"
            placeholder="Rechercher un événement"
            :debounce="0"
            aria-label="Rechercher un événement"
        />
      </header>

      <main class="contenu">
        <div class="titre-section">
          <div>
            <p class="surtitre">À NE PAS MANQUER</p>
            <h2>Événements</h2>
          </div>
          <ion-button fill="clear" class="deconnexion" @click="seDeconnecter">Déconnexion</ion-button>
        </div>

        <ion-segment v-if="favoris.length" :value="filtre" @ionChange="changerFiltre($event.detail.value)">
          <ion-segment-button value="favoris">
            <ion-label>Mes catégories</ion-label>
          </ion-segment-button>
          <ion-segment-button value="tous">
            <ion-label>Tous</ion-label>
          </ion-segment-button>
        </ion-segment>

        <div v-if="chargement" class="centre">
          <ion-spinner />
        </div>
        <p v-else-if="erreur" class="centre message-erreur">{{ erreur }}</p>
        <p v-else-if="evenementsAffiches.length === 0" class="centre message-vide">
          {{ recherche ? 'Aucun événement ne correspond à votre recherche.' : filtre === 'favoris' ? 'Aucun événement dans vos catégories favorites.' : 'Aucun événement pour le moment.' }}
        </p>

        <template v-else>
          <article
              class="carte-vedette"
              @click="router.push(`/events/${evenementsAffiches[0].id}`)"
          >
            <img
                v-if="evenementsAffiches[0].photos.length"
                :src="miniature(evenementsAffiches[0].photos[0], 1000)"
                :alt="evenementsAffiches[0].titre"
                loading="lazy"
            />
            <div v-else class="image-sans-photo" />
            <div class="voile" />
            <div class="vedette-contenu">
              <span class="badge-categorie">{{ libelleCategorie(evenementsAffiches[0].categorie) }}</span>
              <h3>{{ evenementsAffiches[0].titre }}</h3>
              <p>{{ formaterPeriode(evenementsAffiches[0].debut, evenementsAffiches[0].fin) }}</p>
              <span class="lieu-vedette">📍 {{ evenementsAffiches[0].lieu }}</span>
            </div>
            <ion-badge v-if="estTermine(evenementsAffiches[0])" class="badge-termine" color="medium">Terminé</ion-badge>
            <ion-badge v-else-if="estComplet(evenementsAffiches[0])" class="badge-termine" color="warning">Complet</ion-badge>
          </article>

          <div class="titre-section tendance-heading">
            <div>
              <p class="surtitre">À EXPLORER</p>
              <h2>À la une</h2>
            </div>
            <span class="compte">{{ evenementsAffiches.length }} événements</span>
          </div>

          <article
              v-for="e in evenementsAffiches.slice(1)"
              :key="e.id"
              class="carte-evenement"
              @click="router.push(`/events/${e.id}`)"
          >
            <div class="vignette">
              <img v-if="e.photos.length" :src="miniature(e.photos[0], 500)" :alt="e.titre" loading="lazy" />
              <div v-else class="image-sans-photo" />
              <span class="date-vignette">{{ e.debut.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) }}</span>
            </div>
            <div class="infos-evenement">
              <span class="categorie">{{ libelleCategorie(e.categorie) }}</span>
              <h3>{{ e.titre }}</h3>
              <p>{{ e.lieu }}</p>
              <p v-if="e.acces === 'ferme'">{{ e.nb_participants }}/{{ e.limite }} places</p>
              <div class="ligne-date">
                <span>{{ formaterPeriode(e.debut, e.fin) }}</span>
                <ion-badge v-if="estTermine(e)" color="medium">Terminé</ion-badge>
                <ion-badge v-else-if="estComplet(e)" color="warning">Complet</ion-badge>
              </div>
            </div>
          </article>
        </template>
      </main>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  IonPage, IonButton, IonIcon, IonContent, IonSpinner, IonBadge,
  IonSegment, IonSegmentButton, IonLabel, IonSearchbar,
  onIonViewWillEnter,
} from '@ionic/vue';
import { settingsOutline } from 'ionicons/icons';
import { auth } from '@/firebase';
import { ecouterEvenements } from '@/services/eventService';
import { deconnecter } from '@/services/authService';
import { lirePreferences } from '@/services/preferenceService';
import {
  notifierNouvelEvenement, notifierInvitations, synchroniserRappels, annulerTousLesRappels,
} from '@/services/notificationService';
import { formaterPeriode, libelleCategorie, miniature } from '@/utils/format';
import { resteDeLaPlace} from "@/utils/participation";
import type { Evenement, CategorieEvenement } from '@/types/eventmada';

const router = useRouter();

// ---------- État de la page ----------
const evenements = ref<Evenement[]>([]);
const chargement = ref(true);   // vrai tant que Firestore n'a pas répondu
const erreur = ref('');

// ---------- Préférences de l'utilisateur ----------
const favoris = ref<CategorieEvenement[]>([]);   // catégories favorites
const notificationsActives = ref(false);          // préférence "notifications"
const filtre = ref<'favoris' | 'tous'>('tous');
const recherche = ref('');
let filtreInitialise = false;

// Liste réellement affichée : filtrée par catégories favorites si le filtre est actif
const evenementsAffiches = computed(() => {
  const maintenant = Date.now();
  return evenements.value
      .filter((e) => filtre.value !== 'favoris' || favoris.value.length === 0
          || (favoris.value as string[]).includes(e.categorie))
      .filter((e) => {
        const terme = recherche.value.trim().toLocaleLowerCase('fr');
        return !terme || `${e.titre} ${e.lieu} ${e.categorie}`.toLocaleLowerCase('fr').includes(terme);
      })
      .sort((a, b) =>
          Number(a.fin.getTime() < maintenant) - Number(b.fin.getTime() < maintenant)
          || a.debut.getTime() - b.debut.getTime()
      );
});

function changerFiltre(valeur: unknown) {
  if (valeur === 'favoris' || valeur === 'tous') filtre.value = valeur;
}

// Relit les préférences. Appelée à CHAQUE fois que la page redevient visible
// (par exemple en revenant de la page Paramètres, où elles ont pu changer).
async function chargerPreferences() {
  try {
    const p = await lirePreferences();
    favoris.value = p.categories_favorites;
    notificationsActives.value = p.notifications;
  } catch (e) {
    console.error('Lecture des préférences :', e);
  }
  // Première ouverture : si l'utilisateur a des favoris, on filtre par défaut.
  if (!filtreInitialise && favoris.value.length > 0) filtre.value = 'favoris';
  filtreInitialise = true;
  // Plus aucun favori : le filtre n'a plus de sens
  if (favoris.value.length === 0) filtre.value = 'tous';
}

// Chaque fois que la page s'affiche : préférences + mise à jour des rappels sur le téléphone
onIonViewWillEnter(() => {
  chargerPreferences();
  synchroniserRappels();
});

// ---------- Notifications déclenchées par la liste en temps réel ----------
// Appelée à chaque fois que Firestore envoie la liste (au démarrage, puis à chaque changement).
const idsVus = new Set<string>();
let empreintes = new Map<string, string>();   // id -> "début|fin|lieu" à la dernière réception
let premierChargement = true;

// Résumé de ce qui compte pour l'utilisateur : si ça change, l'événement a été modifié
function empreinte(e: Evenement): string {
  return `${e.debut.getTime()}|${e.fin.getTime()}|${e.lieu}`;
}

function traiterNotifications(liste: Evenement[]) {
  // 1. Invitations (ajouté comme organisateur) : vérifiées aussi au premier chargement,
  //    pour rattraper celles reçues pendant que l'application était fermée
  notifierInvitations(liste, notificationsActives.value);

  if (!premierChargement) {
    const monUid = auth.currentUser?.uid;

    // 2. Nouveaux événements (le premier chargement contient tous les anciens : on l'ignore)
    if (notificationsActives.value) {
      for (const e of liste) {
        if (idsVus.has(e.id)) continue;                               // déjà connu
        const estMoi = e.createur_id === monUid || e.organisateurs.some((o) => o.uid === monUid);
        const interesse = favoris.value.length === 0 || (favoris.value as string[]).includes(e.categorie);
        if (!estMoi && interesse && e.fin > new Date()) notifierNouvelEvenement(e);
      }
    }

    // 3. Événement modifié ou supprimé : on relance la synchronisation, qui compare avec
    //    les événements que j'ai rejoints et envoie la notification si ça me concerne
    const modifie = liste.some((e) => empreintes.has(e.id) && empreintes.get(e.id) !== empreinte(e));
    const supprime = [...empreintes.keys()].some((id) => !liste.some((e) => e.id === id));
    if (modifie || supprime) synchroniserRappels();
  }

  liste.forEach((e) => idsVus.add(e.id));
  empreintes = new Map(liste.map((e) => [e.id, empreinte(e)]));
  premierChargement = false;
}

// Fonction pour arrêter l'écoute Firestore (retournée par ecouterEvenements)
let arreter: (() => void) | null = null;

// ---------- Chargement ----------
// À l'ouverture de la page, on s'abonne aux événements.
// La liste se met à jour toute seule : un événement créé ailleurs apparaît sans recharger.
onMounted(async () => {
  // Les préférences doivent être connues avant la première réception de la liste
  await chargerPreferences();

  arreter = ecouterEvenements(
      (liste: Evenement[]) => {
        traiterNotifications(liste);
        evenements.value = liste;
        chargement.value = false;
      },
      (e: any) => {
        console.error(e);
        erreur.value =
            e.code === 'permission-denied'
                ? "Accès refusé : vérifiez les règles Firestore et votre connexion."
                : 'Impossible de charger les événements.';
        chargement.value = false;
      }
  );
});

// Quand la page est détruite, on arrête l'écoute (évite de consommer des lectures pour rien)
onUnmounted(() => arreter?.());

// ---------- Actions ----------
// Un événement est terminé si sa date de fin est passée
function estTermine(e: Evenement): boolean {
  return e.fin < new Date();
}

// Un événement fermé est complet quand toutes ses places sont prises
function estComplet(e: Evenement): boolean {
  return e.acces === 'ferme' && !resteDeLaPlace(e.nb_participants, e.limite);
}

async function seDeconnecter() {
  arreter?.();                      // on arrête l'écoute AVANT de se déconnecter, sinon Firestore
                                    // renverrait une erreur "permission-denied" à cause de la déconnexion
  await annulerTousLesRappels();    // les rappels appartiennent à ce compte : on les retire du téléphone
  await deconnecter();
  router.replace('/login');
}
</script>

<style scoped>
.page-accueil {
  --background: var(--ion-background-color, #f7f8fc);
}
.hero {
  position: relative;
  overflow: hidden;
  padding: calc(env(safe-area-inset-top) + 22px) 22px 50px;
  color: #fff;
  background:
      radial-gradient(ellipse at 100% 0%, rgba(119, 111, 255, 0.34), transparent 42%),
      linear-gradient(145deg, #141b52 0%, #222e76 62%, #303b91 100%);
  border-radius: 0 0 30px 30px;
}
.hero-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}
.marque,
.bonjour,
.accroche,
.surtitre {
  margin: 0;
}
.marque {
  color: rgba(255, 255, 255, 0.72);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
}
.bonjour {
  margin-top: 5px;
  font-size: 15px;
  font-weight: 500;
}
.action-hero {
  --color: white;
  width: 42px;
  height: 42px;
  --background: rgba(255, 255, 255, 0.13);
  --border-radius: 14px;
  margin: 0;
}
.hero h1 {
  max-width: 360px;
  margin: 0;
  font-size: clamp(26px, 7vw, 34px);
  line-height: 1.17;
  font-weight: 700;
  letter-spacing: -0.035em;
}
.hero h1 span {
  color: #f5b843;
}
.accroche {
  margin-top: 9px;
  color: rgba(255, 255, 255, 0.75);
  font-size: 13px;
}
.recherche {
  --background: #fff;
  --color: #20233a;
  --placeholder-color: #8a8da2;
  --icon-color: #73778d;
  --clear-button-color: #73778d;
  --border-radius: 15px;
  padding: 0;
  margin-top: 22px;
  min-height: 50px;
  box-shadow: 0 8px 20px rgba(6, 12, 49, 0.17);
}
.contenu {
  padding: 24px 18px calc(28px + env(safe-area-inset-bottom));
  margin-top: -1px;
}
.titre-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 2px 16px;
}
.titre-section h2 {
  margin: 3px 0 0;
  color: var(--em-text, #1c1f33);
  font-size: 21px;
  font-weight: 700;
}
.surtitre {
  color: var(--ion-color-primary);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.deconnexion {
  --color: var(--ion-color-medium);
  margin: 0 -8px 0 0;
  font-size: 12px;
}
.centre {
  display: flex;
  justify-content: center;
  margin-top: 36px;
  text-align: center;
}
.message-vide {
  color: var(--ion-color-medium);
}
.message-erreur {
  color: var(--ion-color-danger);
}
.carte-vedette {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-height: 215px;
  margin: 0 0 27px;
  border-radius: 22px;
  background: #222e76;
  box-shadow: 0 12px 25px rgba(24, 34, 97, 0.2);
  color: #fff;
  cursor: pointer;
}
.carte-vedette > img,
.image-sans-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.image-sans-photo {
  background: linear-gradient(135deg, #116963, #4cb5ba 55%, #f5a524);
}
.voile {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(7, 18, 60, 0.85), rgba(7, 18, 60, 0.1)),
  linear-gradient(0deg, rgba(7, 18, 60, 0.38), transparent 60%);
}
.vedette-contenu {
  position: absolute;
  z-index: 1;
  left: 18px;
  right: 16px;
  bottom: 17px;
}
.badge-categorie {
  display: inline-flex;
  padding: 5px 9px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 10px;
  font-weight: 600;
}
.vedette-contenu h3 {
  max-width: 90%;
  margin: 10px 0 5px;
  font-size: 21px;
  line-height: 1.2;
  font-weight: 700;
}
.vedette-contenu p,
.lieu-vedette {
  display: block;
  margin: 4px 0 0;
  color: rgba(255, 255, 255, 0.9);
  font-size: 11px;
}
.badge-termine {
  position: absolute;
  top: 12px;
  right: 12px;
}
.tendance-heading {
  margin-top: 4px;
}
.compte {
  color: var(--ion-color-medium);
  font-size: 11px;
}
.carte-evenement {
  display: flex;
  gap: 13px;
  margin-bottom: 13px;
  padding: 10px;
  border-radius: 18px;
  background: var(--em-surface, #fff);
  box-shadow: 0 5px 18px rgba(31, 39, 90, 0.07);
  cursor: pointer;
}
.vignette {
  position: relative;
  flex: 0 0 108px;
  height: 116px;
  overflow: hidden;
  border-radius: 13px;
  background: #e8ebf7;
}
.vignette img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.date-vignette {
  position: absolute;
  top: 7px;
  left: 7px;
  padding: 4px 6px;
  border-radius: 7px;
  background: #fff;
  color: var(--ion-color-primary);
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
}
.infos-evenement {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  justify-content: center;
}
.categorie {
  color: var(--ion-color-primary);
  font-size: 10px;
  font-weight: 600;
}
.infos-evenement h3 {
  overflow: hidden;
  margin: 4px 0;
  color: var(--em-text, #1c1f33);
  font-size: 14px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.infos-evenement p,
.ligne-date {
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 10px;
}
.ligne-date {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  margin-top: 8px;
}
.ligne-date ion-badge {
  font-size: 9px;
}
</style>