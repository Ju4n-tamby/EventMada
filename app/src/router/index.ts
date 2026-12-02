import { createRouter, createWebHistory } from '@ionic/vue-router';
import { auth } from '@/firebase';
import LoginPage from '@/views/LoginPage.vue';
import ProfilPage from '@/views/ProfilPage.vue';

const routes = [
    { path: '/', redirect: '/login' },
    { path: '/login', component: LoginPage, meta: { public: true } },
    { path: '/profil/:uid', component: ProfilPage },
];

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes,
});

router.beforeEach(async (to) => {
    await auth.authStateReady();
    if (!to.meta.public && !auth.currentUser) return '/login';
});

export default router;