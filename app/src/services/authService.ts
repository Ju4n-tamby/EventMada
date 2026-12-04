import { auth, db } from '@/firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

// ===== 2. Inscription =====
export async function inscrire(username: string, email: string, password: string) {
    // a) Créer le compte dans Authentication
    const cred = await createUserWithEmailAndPassword(auth, email, password);

    // b) Récupérer le uid
    const uid = cred.user.uid;

    // c) Créer le document users/{uid} dans Firestore
    await setDoc(doc(db, 'users', uid), {
        username,
        email: email.toLowerCase(),
        created_at: serverTimestamp(),
        preferences: {
            theme: 'system',
            notifications: true,
            categories_favorites: []
        }
    });
}

// ===== 3. Connexion =====
export async function connecter(email: string, password: string) {
    // Une seule ligne : signInWithEmailAndPassword(...)
    return await signInWithEmailAndPassword(auth, email, password);
}


// ===== 4. Déconnexion =====
export async function deconnecter() {
    // Une seule ligne : signOut(...)
    await signOut(auth);
}