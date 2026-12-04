import { createRouter, createWebHistory } from '@ionic/vue-router';
import { auth } from '@/firebase';
import LoginPage from '@/views/LoginPage.vue';
import EventsPage from '@/views/EventsPage.vue';
import AddEventPage from '@/views/AddEventPage.vue';
import EventDetailPage from '@/views/EventDetailPage.vue';
import PreferencesPage from "@/views/PreferencesPage.vue";
import TabsPage from '@/views/TabsPage.vue';
import ProfilePage from "@/views/ProfilePage.vue";
import CalendarPage from "@/views/CalendarPage.vue";
import InvitationsPage from '@/views/InvitationsPage.vue';
import InviterPage from '@/views/InviterPage.vue';
import JoinCodePage from '@/views/JoinCodePage.vue';
import ReglageApparencePage from '@/views/ReglageApparencePage.vue';
import ReglageNotificationsPage from '@/views/ReglageNotificationsPage.vue';
import ReglageCategoriesPage from '@/views/ReglageCategoriesPage.vue';

const routes = [
    { path: '/', redirect: '/tabs/events' },

    { path: '/login', component: LoginPage },

    {
        path: '/tabs',
        component: TabsPage,
        children: [
            { path: '', redirect: '/tabs/events' },
            { path: 'events', component: EventsPage },
            { path: 'calendar', component: CalendarPage },
            { path: 'new', component: AddEventPage },
            { path: 'invitations', component: InvitationsPage },
            { path: 'profile', component: ProfilePage },
        ],
    },

    { path: '/events/:id', component: EventDetailPage },
    { path: '/events/:id/invite', component: InviterPage },
    { path: '/join', component: JoinCodePage },
    { path: '/preferences', component: PreferencesPage },
    { path: '/preferences/apparence', component: ReglageApparencePage },
    { path: '/preferences/notifications', component: ReglageNotificationsPage },
    { path: '/preferences/categories', component: ReglageCategoriesPage },
];

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes,
});

// ===== Protection des pages =====
// S'exécute avant CHAQUE navigation.
// - utilisateur non connecté -> toute page sauf /login renvoie vers /login
// - utilisateur connecté qui ouvre /login -> renvoyé vers la liste
router.beforeEach(async (to) => {
    // Au démarrage, Firebase met un instant à savoir si quelqu'un est déjà connecté
    // (session mémorisée). On attend sa réponse, sinon on croirait à tort que personne n'est connecté.
    await auth.authStateReady();

    const connecte = auth.currentUser !== null;

    if (!connecte && to.path !== '/login') return '/login';
    if (connecte && to.path === '/login') return '/tabs/events';

    // Rien ne est retourné : la navigation continue normalement
});

export default router;