<template>
  <ion-page>
    <ion-content :fullscreen="true" class="connexion">
      <div class="ecran">
        <!-- ===== Haut de page : marque, bouton de thème, accroche ===== -->
        <header class="hero">
          <div class="barre">
            <div class="marque">
              <span class="marque-icone"><ion-icon :icon="calendar" aria-hidden="true" /></span>
              <span class="marque-nom">EventMada</span>
            </div>

            <!-- Bascule clair / sombre (locale : rien n'est envoyé à Firebase) -->
            <button
                type="button"
                class="bouton-theme"
                :aria-label="sombre ? 'Passer au thème clair' : 'Passer au thème sombre'"
                @click="basculerThemeLocal"
            >
              <Transition name="icone" mode="out-in">
                <ion-icon :key="sombre ? 'soleil' : 'lune'" :icon="sombre ? sunnyOutline : moonOutline" aria-hidden="true" />
              </Transition>
            </button>
          </div>

          <p class="accueil">{{ modeInscription ? 'Bienvenue' : 'Bon retour' }}</p>
          <h1 class="titre">
            <span class="accent">{{ modeInscription ? 'Rejoignez' : 'Découvrez' }}</span>
            {{ modeInscription ? 'la communauté EventMada' : 'des événements incroyables' }}
          </h1>

          <!-- Décoratif : les catégories d'événements de l'application -->
          <ul class="categories" aria-hidden="true">
            <li><ion-icon :icon="musicalNotes" /> Concert</li>
            <li><ion-icon :icon="wine" /> Soirée</li>
            <li><ion-icon :icon="people" /> Bal</li>
            <li><ion-icon :icon="sunny" /> Vacances</li>
          </ul>
        </header>

        <!-- ===== Feuille avec le formulaire ===== -->
        <section class="feuille">
          <!-- Onglets : Connexion / Inscription -->
          <div class="onglets" role="tablist" aria-label="Mode d'accès">
            <span class="indicateur" :class="{ droite: modeInscription }" aria-hidden="true" />
            <button
                type="button"
                role="tab"
                class="onglet"
                :aria-selected="!modeInscription"
                @click="modeInscription = false"
            >
              Connexion
            </button>
            <button
                type="button"
                role="tab"
                class="onglet"
                :aria-selected="modeInscription"
                @click="modeInscription = true"
            >
              Inscription
            </button>
          </div>

          <!-- Le champ "nom d'utilisateur" se déplie en mode inscription -->
          <div class="pliable" :class="{ ouvert: modeInscription }" :inert="!modeInscription">
            <div class="pliable-contenu">
              <div class="champ">
                <ion-icon :icon="personOutline" aria-hidden="true" />
                <ion-input
                    v-model="username"
                    aria-label="Nom d'utilisateur"
                    placeholder="Nom d'utilisateur"
                    autocomplete="username"
                    @keyup.enter="valider"
                />
              </div>
            </div>
          </div>

          <div class="champ">
            <ion-icon :icon="mailOutline" aria-hidden="true" />
            <ion-input
                v-model="email"
                type="email"
                aria-label="Adresse email"
                placeholder="Adresse email"
                autocomplete="email"
                @keyup.enter="valider"
            />
          </div>

          <div class="champ">
            <ion-icon :icon="lockClosedOutline" aria-hidden="true" />
            <ion-input
                v-model="password"
                type="password"
                aria-label="Mot de passe"
                placeholder="Mot de passe"
                :autocomplete="modeInscription ? 'new-password' : 'current-password'"
                @keyup.enter="valider"
            >
              <!-- Petit œil pour afficher / masquer le mot de passe -->
              <ion-input-password-toggle slot="end" />
            </ion-input>
          </div>

          <ion-button class="cta" expand="block" :disabled="enCours" @click="valider">
            <ion-spinner v-if="enCours" name="crescent" />
            <template v-else>
              {{ modeInscription ? "Créer mon compte" : 'Se connecter' }}
              <ion-icon slot="end" :icon="arrowForward" aria-hidden="true" />
            </template>
          </ion-button>
        </section>
      </div>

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
import { useRouter } from 'vue-router';
import {
  IonPage, IonContent, IonInput, IonInputPasswordToggle,
  IonButton, IonIcon, IonSpinner, IonToast,
} from '@ionic/vue';
import {
  calendar, mailOutline, lockClosedOutline, personOutline, arrowForward,
  moonOutline, sunnyOutline, musicalNotes, wine, people, sunny,
} from 'ionicons/icons';
import { connecter, inscrire } from '@/services/authService';
import { useTheme } from '@/composables/useTheme';

const router = useRouter();
const { sombre, basculerThemeLocal } = useTheme();

const modeInscription = ref(false);
const username = ref('');
const email = ref('');
const password = ref('');
const enCours = ref(false); // évite les doubles clics pendant la requête

// Un seul toast, dont le message et la couleur changent
const toast = ref({ ouvert: false, message: '', couleur: 'danger' });
function afficherToast(message: string, couleur: 'success' | 'danger') {
  toast.value = { ouvert: true, message, couleur };
}

// Codes d'erreur Firebase -> messages en français
const messages: Record<string, string> = {
  'auth/invalid-credential': 'Email ou mot de passe incorrect.',
  'auth/email-already-in-use': 'Cet email est déjà utilisé.',
  'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
  'auth/invalid-email': "L'adresse email n'est pas valide.",
  'auth/missing-password': 'Veuillez saisir votre mot de passe.',
  'permission-denied': 'Profil non enregistré : vérifiez les règles Firestore.',
};

async function valider() {
  if (enCours.value) return;
  enCours.value = true;
  try {
    if (modeInscription.value) {
      await inscrire(username.value.trim(), email.value.trim(), password.value);
    } else {
      await connecter(email.value.trim(), password.value);
    }
    // Succès : on va à la liste. "replace" (et non "push") empêche de revenir
    // sur la page de connexion avec le bouton retour.
    router.replace('/tabs/events');
  } catch (e: any) {
    afficherToast(messages[e.code] ?? 'Une erreur est survenue.', 'danger');
  } finally {
    enCours.value = false;
  }
}
</script>

<style scoped>
/* Le fond de la page est le dégradé bleu : la feuille arrondie vient se poser dessus */
.connexion {
  --background: var(--em-hero);
}
.ecran {
  position: relative;
  overflow: hidden;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  color: var(--em-hero-text);
}

/* ---------- Halos flous qui dérivent lentement derrière l'en-tête ---------- */
.ecran::before,
.ecran::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  filter: blur(48px);
  pointer-events: none;
}
.ecran::before {
  top: -80px;
  right: -90px;
  width: 300px;
  height: 300px;
  background: var(--em-blob-a);
  animation: deriver 14s ease-in-out infinite alternate;
}
.ecran::after {
  top: 190px;
  left: -110px;
  width: 260px;
  height: 260px;
  background: var(--em-blob-b);
  animation: deriver 18s ease-in-out infinite alternate-reverse;
}
@keyframes deriver {
  from { transform: translate(0, 0) scale(1); }
  to   { transform: translate(-28px, 36px) scale(1.15); }
}

/* ---------- Haut de page ---------- */
.hero {
  position: relative;
  z-index: 1;
  padding: calc(var(--ion-safe-area-top, 0px) + 20px) 24px 72px;
}
.barre {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 36px;
}
.marque {
  display: flex;
  align-items: center;
  gap: 12px;
}
.marque-icone {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--em-hero-glass);
  border: 1px solid var(--em-hero-glass-bord);
  font-size: 22px;
}
.marque-nom {
  font-weight: 600;
  font-size: 1.05rem;
}

/* Bouton de thème : verre dépoli, 44 px (taille tactile confortable) */
.bouton-theme {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid var(--em-hero-glass-bord);
  border-radius: 14px;
  background: var(--em-hero-glass);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  color: var(--em-hero-text);
  font-size: 22px;
  cursor: pointer;
}
.bouton-theme:focus-visible {
  outline: 2px solid var(--em-accent);
  outline-offset: 2px;
}
.icone-enter-active,
.icone-leave-active {
  transition: transform 0.22s ease, opacity 0.22s ease;
}
.icone-enter-from {
  transform: rotate(-90deg) scale(0.5);
  opacity: 0;
}
.icone-leave-to {
  transform: rotate(90deg) scale(0.5);
  opacity: 0;
}

.accueil {
  margin: 0 0 6px;
  color: var(--em-hero-soft);
  font-weight: 500;
}
.titre {
  margin: 0;
  font-size: clamp(2rem, 9vw, 2.6rem);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
}
.accent {
  color: var(--em-accent);
}

/* Pastilles de catégories */
.categories {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
}
.categories li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 1px solid var(--em-hero-glass-bord);
  border-radius: 999px;
  background: var(--em-hero-glass);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  font-size: 0.82rem;
  font-weight: 500;
}

/* ---------- Feuille du formulaire ---------- */
.feuille {
  position: relative;
  z-index: 1;
  flex: 1;
  margin-top: -36px;
  padding: 28px 24px calc(28px + var(--ion-safe-area-bottom, 0px));
  background: var(--em-surface);
  color: var(--em-text);
  border-radius: var(--em-radius-sheet) var(--em-radius-sheet) 0 0;
  box-shadow: var(--em-shadow-sheet);
}

/* ---------- Onglets Connexion / Inscription ---------- */
.onglets {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-bottom: 24px;
  padding: 4px;
  background: var(--em-champ);
  border-radius: 16px;
}
.indicateur {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc(50% - 4px);
  border-radius: 12px;
  background: var(--em-surface);
  box-shadow: 0 2px 8px rgba(10, 14, 50, 0.14);
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.indicateur.droite {
  transform: translateX(100%);
}
.onglet {
  position: relative;
  z-index: 1;
  height: 44px;
  border: 0;
  border-radius: 12px;
  background: none;
  color: var(--em-muted);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.2s;
}
.onglet[aria-selected='true'] {
  color: var(--em-text);
}
.onglet:focus-visible {
  outline: 2px solid var(--ion-color-primary);
  outline-offset: 2px;
}

/* ---------- Champs ---------- */
.champ {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
  padding: 0 12px 0 18px;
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
  min-height: 56px;
}

/* Dépliage en douceur du champ "nom d'utilisateur" (sans calculer de hauteur) */
.pliable {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 0.3s ease, opacity 0.25s ease;
}
.pliable.ouvert {
  grid-template-rows: 1fr;
  opacity: 1;
}
.pliable-contenu {
  min-height: 0;
  overflow: hidden;
}
/* Le halo de focus déborde du champ : on lui laisse de la place dans la zone dépliée */
.pliable-contenu .champ {
  margin: 0 2px 14px;
}

/* ---------- Bouton principal ---------- */
.cta {
  --background: linear-gradient(135deg, var(--em-cta-from), var(--em-cta-to));
  --background-activated: var(--em-cta-to);
  --background-hover: linear-gradient(135deg, var(--em-cta-from), var(--em-cta-to));
  --background-focused: var(--em-cta-to);
  --color: var(--em-cta-text);
  --border-radius: var(--em-radius-champ);
  --box-shadow: var(--em-cta-shadow);
  height: 56px;
  margin: 10px 0 0;
  font-size: 1rem;
  font-weight: 600;
}

/* ---------- Entrée en douceur (une seule fois, à l'ouverture) ---------- */
@keyframes monter {
  from { opacity: 0; transform: translateY(18px); }
  to   { opacity: 1; transform: none; }
}
.hero > * {
  animation: monter 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
.hero > :nth-child(2) { animation-delay: 0.06s; }
.hero > :nth-child(3) { animation-delay: 0.12s; }
.hero > :nth-child(4) { animation-delay: 0.18s; }
.feuille {
  animation: monter 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) 0.15s both;
}

/* Pour les personnes qui réduisent les animations dans leur système */
@media (prefers-reduced-motion: reduce) {
  .ecran::before,
  .ecran::after,
  .hero > *,
  .feuille {
    animation: none;
  }
  .indicateur,
  .pliable,
  .icone-enter-active,
  .icone-leave-active {
    transition: none;
  }
}
</style>