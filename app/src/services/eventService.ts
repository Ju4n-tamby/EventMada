// ===== Service des événements (Firestore) =====
import { auth, db } from '@/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { uploadImages } from './imageService';

// Données saisies dans le formulaire (sans les photos ni le créateur, ajoutés par le service)
export interface EvenementForm {
    titre: string;
    description: string;
    categorie: string;      // concert, soirée, bal, vacances, autre
    lieu: string;
    debut: Date;            // Firestore convertit automatiquement un Date en Timestamp
    fin: Date;
    organisateurs: string[]; // noms affichés (texte libre)
}

// Crée un événement et retourne son identifiant.
// Les erreurs sont lancées avec un code court ('non-connecte', 'dates-invalides',
// 'upload-echoue') que la page traduit en message français.
export async function creerEvenement(form: EvenementForm, photos: File[]): Promise<string> {
    // 1. Il faut être connecté (auth.currentUser est null sinon)
    const user = auth.currentUser;
    if (!user) throw new Error('non-connecte');

    // 2. La fin doit être strictement après le début
    if (form.fin <= form.debut) throw new Error('dates-invalides');

    // 3. On envoie d'abord les photos : on obtient la liste de leurs URLs
    //    (liste vide si aucune photo, ce qui est autorisé)
    const urls = await uploadImages(photos);

    // 4. On crée le document events/{id} avec un identifiant généré par Firestore
    const ref = await addDoc(collection(db, 'events'), {
        ...form,                         // titre, description, categorie, lieu, debut, fin, organisateurs
        photos: urls,                    // URLs Cloudinary
        createur_id: user.uid,           // doit correspondre aux règles Firestore (seul lui pourra modifier/supprimer)
        created_at: serverTimestamp(),   // date de création fixée par le serveur
    });

    return ref.id;
}