// ===== Service d'envoi d'images vers Cloudinary =====
// Cloudinary héberge les photos ; Firestore ne garde que leur URL.
// On utilise un "upload preset non signé" : aucune clé secrète dans l'application.

// Envoie UNE image et retourne son URL en https.
export async function uploadImage(fichier: File): Promise<string> {
    // FormData = format "multipart" attendu par Cloudinary (équivalent des -F de curl)
    const formData = new FormData();
    formData.append('file', fichier);
    formData.append('upload_preset', import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET);

    // IMPORTANT : ne pas ajouter de header "Content-Type" à la main.
    // Avec un FormData, le navigateur le fixe lui-même (avec le bon "boundary").
    const res = await fetch(
        `https://api.cloudinary.com/v1_1/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload`,
        { method: 'POST', body: formData }
    );

    if (!res.ok) {
        // Cloudinary explique la cause dans le JSON : on l'affiche en console pour déboguer
        const erreur = await res.json().catch(() => null);
        console.error('Erreur Cloudinary :', erreur?.error?.message);
        throw new Error('upload-echoue');
    }

    const data = await res.json();
    return data.secure_url as string; // URL https de l'image, à stocker dans Firestore
}

// Envoie PLUSIEURS images en parallèle et retourne la liste des URLs (dans le même ordre).
export async function uploadImages(fichiers: File[]): Promise<string[]> {
    // Promise.all lance tous les envois en même temps et attend qu'ils soient tous terminés.
    // Si un seul échoue, l'ensemble échoue : l'erreur remonte au catch de la page.
    return Promise.all(fichiers.map((fichier) => uploadImage(fichier)));
}