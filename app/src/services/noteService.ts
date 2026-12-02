import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/firebase';

export async function getNoteMoyenne(cibleId: string): Promise<{ moyenne: number | null; nombre: number }> {
  const snap = await getDocs(
    query(collection(db, 'notes_utilisateurs'), where('cible_id', '==', cibleId))
  );
  if (snap.empty) return { moyenne: null, nombre: 0 };
  const total = snap.docs.reduce((somme, d) => somme + (d.data().note as number), 0);
  return { moyenne: total / snap.size, nombre: snap.size };
}