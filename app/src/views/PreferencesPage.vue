<template>
  <ion-page>
    <ion-header class="rg-entete">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/tabs/events" text="" />
        </ion-buttons>
        <ion-title>Paramètres</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="rg-contenu">
      <div class="rg-page">
        <!-- Carte du compte connecté -->
        <button type="button" class="profil" @click="router.push('/preferences/compte')">
          <span class="avatar" aria-hidden="true">{{ initiales(profil.username) }}</span>
          <span class="identite">
            <strong>{{ profil.username }}</strong>
            <small>{{ profil.email }}</small>
          </span>
          <ion-icon :icon="chevronForwardOutline" class="rg-fleche" aria-hidden="true" />
          <span class="sr-only">Ouvrir mon compte</span>
        </button>

        <nav aria-label="Réglages" class="menu">
          <section>
            <h2 class="rg-titre">Préférences</h2>
            <ul class="rg-liste">
              <li>
                <button type="button" class="rg-ligne" @click="router.push('/preferences/apparence')">
                  <span class="rg-icone" style="--teinte: var(--ion-color-primary)">
                    <ion-icon :icon="colorPaletteOutline" aria-hidden="true" />
                  </span>
                  <span class="rg-texte">
                    <strong>Apparence</strong>
                    <small>Thème clair, sombre ou automatique</small>
                  </span>
                  <span class="rg-valeur">{{ libelleTheme }}</span>
                  <ion-icon :icon="chevronForwardOutline" class="rg-fleche" aria-hidden="true" />
                </button>
              </li>
              <li>
                <button type="button" class="rg-ligne" @click="router.push('/preferences/notifications')">
                  <span class="rg-icone" style="--teinte: var(--ion-color-warning)">
                    <ion-icon :icon="notificationsOutline" aria-hidden="true" />
                  </span>
                  <span class="rg-texte">
                    <strong>Notifications</strong>
                    <small>Rappels, mises à jour et invitations</small>
                  </span>
                  <span class="rg-valeur">{{ notifications ? 'Activées' : 'Désactivées' }}</span>
                  <ion-icon :icon="chevronForwardOutline" class="rg-fleche" aria-hidden="true" />
                </button>
              </li>
              <li>
                <button type="button" class="rg-ligne" @click="router.push('/preferences/categories')">
                  <span class="rg-icone" style="--teinte: var(--ion-color-secondary)">
                    <ion-icon :icon="heartOutline" aria-hidden="true" />
                  </span>
                  <span class="rg-texte">
                    <strong>Catégories favorites</strong>
                    <small>Filtrez la liste selon vos goûts</small>
                  </span>
                  <span class="rg-valeur">{{ resumeCategories }}</span>
                  <ion-icon :icon="chevronForwardOutline" class="rg-fleche" aria-hidden="true" />
                </button>
              </li>
            </ul>
          </section>

          <section>
            <h2 class="rg-titre">Application</h2>
            <ul class="rg-liste">
              <li>
                <button type="button" class="rg-ligne" @click="router.push('/preferences/compte')">
                  <span class="rg-icone" style="--teinte: var(--ion-color-medium)">
                    <ion-icon :icon="personCircleOutline" aria-hidden="true" />
                  </span>
                  <span class="rg-texte">
                    <strong>Mon compte</strong>
                    <small>Identifiants et mot de passe</small>
                  </span>
                  <ion-icon :icon="chevronForwardOutline" class="rg-fleche" aria-hidden="true" />
                </button>
              </li>
              <li>
                <button type="button" class="rg-ligne" @click="router.push('/preferences/aide')">
                  <span class="rg-icone" style="--teinte: var(--ion-color-tertiary, var(--ion-color-primary))">
                    <ion-icon :icon="helpCircleOutline" aria-hidden="true" />
                  </span>
                  <span class="rg-texte">
                    <strong>Aide et à propos</strong>
                    <small>Questions fréquentes, version</small>
                  </span>
                  <ion-icon :icon="chevronForwardOutline" class="rg-fleche" aria-hidden="true" />
                </button>
              </li>
            </ul>
          </section>
        </nav>

        <ul class="rg-liste">
          <li>
            <button type="button" class="rg-ligne rg-danger" :disabled="deconnexionEnCours" @click="confirmerDeconnexion">
              <span class="rg-icone" style="--teinte: var(--ion-color-danger)">
                <ion-icon :icon="logOutOutline" aria-hidden="true" />
              </span>
              <span class="rg-texte"><strong>Se déconnecter</strong></span>
            </button>
          </li>
        </ul>

        <p class="version">EventMada · version {{ version }}</p>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonIcon,
  alertController, onIonViewWillEnter,
} from '@ionic/vue';
import {
  chevronForwardOutline, colorPaletteOutline, notificationsOutline, heartOutline,
  personCircleOutline, helpCircleOutline, logOutOutline,
} from 'ionicons/icons';
import { useTheme } from '@/composables/useTheme';
import { lirePreferences, lireProfil, type ProfilUtilisateur } from '@/services/preferenceService';
import { annulerTousLesRappels } from '@/services/notificationService';
import { deconnecter } from '@/services/authService';
import { afficherToast } from '@/utils/toast';
import { initiales } from '@/utils/profil';
import { version } from '../../package.json';
import '@/theme/reglages.css';

const router = useRouter();
const { theme } = useTheme();

// ---------- Résumés affichés à droite de chaque ligne ----------
const profil = ref<ProfilUtilisateur>({ username: '…', email: '' });
const notifications = ref(false);
const nbFavoris = ref(0);

const libelleTheme = computed(() =>
    theme.value === 'light' ? 'Clair' : theme.value === 'dark' ? 'Sombre' : 'Automatique'
);
const resumeCategories = computed(() =>
    nbFavoris.value === 0 ? 'Toutes' : `${nbFavoris.value} choisie${nbFavoris.value > 1 ? 's' : ''}`
);

// À CHAQUE affichage de la page, donc aussi au retour d'une sous-page où une valeur a pu changer
async function charger() {
  try {
    const [preferences, infos] = await Promise.all([lirePreferences(), lireProfil()]);
    notifications.value = preferences.notifications;
    nbFavoris.value = preferences.categories_favorites.length;
    profil.value = infos;
  } catch (e) {
    console.error('Chargement des réglages :', e);
  }
}
onIonViewWillEnter(charger);

// ---------- Déconnexion (avec confirmation) ----------
const deconnexionEnCours = ref(false);

async function confirmerDeconnexion() {
  const alerte = await alertController.create({
    header: 'Se déconnecter ?',
    message: 'Les rappels programmés sur ce téléphone seront retirés.',
    buttons: [
      { text: 'Annuler', role: 'cancel' },
      { text: 'Se déconnecter', role: 'confirm' },
    ],
  });
  await alerte.present();
  const { role } = await alerte.onDidDismiss();
  if (role !== 'confirm') return;

  deconnexionEnCours.value = true;
  try {
    await annulerTousLesRappels(); // AVANT la déconnexion : les rappels appartiennent à ce compte
    await deconnecter();
    router.replace('/login');
  } catch (e) {
    console.error('Déconnexion :', e);
    afficherToast('La déconnexion a échoué. Réessayez.', 'danger');
  } finally {
    deconnexionEnCours.value = false;
  }
}
</script>

<style scoped>
.profil {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 16px;
  border: 0;
  border-radius: 20px;
  background: var(--em-surface, #fff);
  box-shadow: 0 6px 20px rgba(31, 39, 90, 0.07);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.profil:focus-visible {
  outline: 2px solid var(--ion-color-primary);
  outline-offset: 2px;
}
.avatar {
  display: grid;
  flex: 0 0 54px;
  place-items: center;
  width: 54px;
  height: 54px;
  border-radius: 18px;
  background: linear-gradient(145deg, #3d4fd0, #222e76);
  color: #fff;
  font-size: 18px;
  font-weight: 700;
}
.identite {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 4px;
}
.identite strong {
  overflow: hidden;
  color: var(--em-text, #1c1f33);
  font-size: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.identite small {
  overflow: hidden;
  color: var(--ion-color-medium);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.menu {
  display: grid;
  gap: 20px;
}
.version {
  margin: 4px 0 0;
  color: var(--ion-color-medium);
  font-size: 11px;
  text-align: center;
}
/* Texte lu par les lecteurs d'écran seulement */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>