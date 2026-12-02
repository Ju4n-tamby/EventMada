import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';

export interface Utilisateur {
  uid: string;
  username: string;
  email: string;
  bio: string;
}

export async function getUtilisateur(uid: string): Promise<Utilisateur | null> {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  return { uid, username: d.username, email: d.email, bio: d.bio ?? '' };
}

// updateDoc crée le champ "bio" s'il n'existe pas encore
export async function modifierBio(uid: string, bio: string) {
  await updateDoc(doc(db, 'users', uid), { bio });
}