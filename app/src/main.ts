import { createApp } from 'vue';
import { IonicVue } from '@ionic/vue';
import App from './App.vue';
import router from './router';

/* CSS indispensable au fonctionnement des composants Ionic */
import '@ionic/vue/css/core.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
/* CSS de base (mise en forme minimale du texte et des titres) */
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';
/* Classes utilitaires : ion-padding, ion-text-center, ion-margin-top... */
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/text-alignment.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';
/* Mode sombre automatique selon le réglage du téléphone */
import '@ionic/vue/css/palettes/dark.class.css';
import { initialiserTheme } from '@/composables/useTheme';

/* Couleurs de l'application */
import './theme/variables.css';
import { auth } from '@/firebase';
import { ecouterClicNotification } from '@/services/notificationService';

const app = createApp(App)
    .use(IonicVue)   // active Ionic dans Vue
    .use(router);    // active la navigation

// On attend que le routeur soit prêt avant d'afficher l'application
Promise.all([
    router.isReady(),
    auth.authStateReady()
]).then(async () => {
    await initialiserTheme();
    app.mount('#app');

    // Toucher une notification ouvre la fiche de l'événement concerné
    ecouterClicNotification((eventId) => router.push(`/events/${eventId}`));
});