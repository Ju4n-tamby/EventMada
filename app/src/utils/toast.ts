// ===== Message de confirmation ou d'erreur, affiché en bas de l'écran =====
import { toastController } from '@ionic/vue';

export async function afficherToast(message: string, couleur: 'success' | 'danger' = 'success'): Promise<void> {
    const toast = await toastController.create({
        message,
        color: couleur,
        duration: 2800,
        position: 'bottom',
    });
    await toast.present();
}