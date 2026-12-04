<template>
  <ion-page>
    <ion-content :fullscreen="true" class="profil-page">
      <header class="profil-hero">
        <p class="surtitre">VOTRE ESPACE</p>
        <h1>Profil</h1>
      </header>

      <main class="profil-content">
        <section class="carte-profil">
          <div class="avatar">{{ initiales }}</div>
          <div class="identite">
            <h2>{{ nomAffiche }}</h2>
            <p>{{ email || 'Votre compte EventMada' }}</p>
          </div>
        </section>

        <section class="carte-info">
          <div class="icone-info"><ion-icon :icon="calendarOutline" /></div>
          <div>
            <h2>À vous les sorties !</h2>
            <p>Découvrez des événements, retrouvez vos dates dans le calendrier et invitez vos proches.</p>
          </div>
        </section>

        <button class="ligne-parametres" type="button" @click="router.push('/preferences')">
          <span class="icone-parametres"><ion-icon :icon="settingsOutline" /></span>
          <span class="texte-parametres">
            <strong>Préférences</strong>
            <small>Thème, notifications et catégories</small>
          </span>
          <ion-icon :icon="chevronForwardOutline" class="fleche" />
        </button>
      </main>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { IonPage, IonContent, IonIcon } from '@ionic/vue';
import { calendarOutline, chevronForwardOutline, settingsOutline } from 'ionicons/icons';
import { auth } from '@/firebase';

const router = useRouter();
const email = auth.currentUser?.email ?? '';
const nomAffiche = auth.currentUser?.displayName || email.split('@')[0] || 'Invité EventMada';
const initiales = computed(() => {
  const lettres = nomAffiche.split(/[ ._-]+/).filter(Boolean).slice(0, 2);
  return lettres.map((mot) => mot[0].toLocaleUpperCase('fr')).join('');
});
</script>

<style scoped>
.profil-page {
  --background: var(--ion-background-color, #f7f8fc);
}
.profil-hero {
  padding: calc(env(safe-area-inset-top) + 26px) 22px 48px;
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
.profil-hero h1 {
  margin: 6px 0 0;
  font-size: 28px;
  font-weight: 700;
}
.profil-content {
  display: grid;
  gap: 15px;
  padding: 18px 17px calc(28px + env(safe-area-inset-bottom));
  margin-top: -1px;
}
.carte-profil,
.carte-info,
.ligne-parametres {
  border-radius: 19px;
  background: var(--em-surface, #fff);
  box-shadow: 0 6px 20px rgba(31, 39, 90, 0.07);
}
.carte-profil {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 19px 16px;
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
  min-width: 0;
}
.identite h2 {
  overflow: hidden;
  margin: 0 0 5px;
  color: var(--em-text, #1c1f33);
  font-size: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.identite p {
  overflow: hidden;
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.carte-info {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  padding: 17px 15px;
}
.icone-info,
.icone-parametres {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 13px;
  background: rgba(var(--ion-color-primary-rgb), 0.1);
  color: var(--ion-color-primary);
  font-size: 20px;
}
.carte-info h2 {
  margin: 1px 0 5px;
  color: var(--em-text, #1c1f33);
  font-size: 14px;
  font-weight: 700;
}
.carte-info p {
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 12px;
  line-height: 1.5;
}
.ligne-parametres {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 14px;
  border: 0;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.texte-parametres {
  display: grid;
  flex: 1;
  gap: 4px;
}
.texte-parametres strong {
  color: var(--em-text, #1c1f33);
  font-size: 13px;
}
.texte-parametres small {
  color: var(--ion-color-medium);
  font-size: 11px;
}
.fleche {
  color: var(--ion-color-medium);
}
</style>
