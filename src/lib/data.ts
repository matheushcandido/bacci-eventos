import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Query,
} from '@react-native-firebase/firestore';
import { useEffect, useState } from 'react';

import { auth, db } from './firebase';
import type { ChurchEvent, Product, Sale, SnackBar } from './types';

// Nomes das coleções no Firestore.
export const COLLECTIONS = {
  events: 'events',
  snackBars: 'snackBars',
  products: 'products',
  sales: 'sales',
} as const;

type WithoutId<T> = Omit<T, 'id'>;

function withAudit<T extends object>(data: T, isNew: boolean) {
  const uid = auth.currentUser?.uid ?? null;
  return isNew
    ? { ...data, createdAt: serverTimestamp(), createdBy: uid, updatedAt: serverTimestamp() }
    : { ...data, updatedAt: serverTimestamp(), updatedBy: uid };
}

// ---------- Hooks de leitura em tempo real ----------

type CollectionState<T> = { data: T[]; loading: boolean; error: Error | null };

export function useQuery<T>(q: Query<DocumentData> | null, deps: unknown[]): CollectionState<T> {
  const [state, setState] = useState<CollectionState<T>>({ data: [], loading: true, error: null });
  useEffect(() => {
    if (!q) {
      setState({ data: [], loading: false, error: null });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      q,
      (snap) =>
        setState({
          data: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T),
          loading: false,
          error: null,
        }),
      (error) => setState({ data: [], loading: false, error }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

export const useEvents = () =>
  useQuery<ChurchEvent>(query(collection(db, COLLECTIONS.events), orderBy('startDate', 'desc')), []);

export const useSnackBars = () =>
  useQuery<SnackBar>(query(collection(db, COLLECTIONS.snackBars), orderBy('name')), []);

export const useProducts = () =>
  useQuery<Product>(query(collection(db, COLLECTIONS.products), orderBy('name')), []);

/**
 * Vendas de uma lanchonete, ou de todas com 'all'. O filtro de período é feito
 * no app, para não exigir índices compostos no Firestore.
 */
export const useSales = (snackBarId: string | 'all' | null) =>
  useQuery<Sale>(
    snackBarId === null
      ? null
      : snackBarId === 'all'
        ? query(collection(db, COLLECTIONS.sales))
        : query(collection(db, COLLECTIONS.sales), where('snackBarId', '==', snackBarId)),
    [snackBarId],
  );

// ---------- Escrita ----------

export async function saveEvent(id: string | null, data: WithoutId<ChurchEvent>) {
  if (id) await updateDoc(doc(db, COLLECTIONS.events, id), withAudit(data, false));
  else await addDoc(collection(db, COLLECTIONS.events), withAudit(data, true));
}

export async function deleteEvent(id: string) {
  // Desvincula as lanchonetes que apontavam para o evento.
  const linked = await getDocs(query(collection(db, COLLECTIONS.snackBars), where('eventId', '==', id)));
  const batch = writeBatch(db);
  linked.forEach((d) => batch.update(d.ref, { eventId: null }));
  batch.delete(doc(db, COLLECTIONS.events, id));
  await batch.commit();
}

export async function saveSnackBar(id: string | null, data: WithoutId<SnackBar>) {
  if (id) await updateDoc(doc(db, COLLECTIONS.snackBars, id), withAudit(data, false));
  else await addDoc(collection(db, COLLECTIONS.snackBars), withAudit(data, true));
}

export async function deleteSnackBar(id: string) {
  await deleteDoc(doc(db, COLLECTIONS.snackBars, id));
}

export async function saveProduct(id: string | null, data: WithoutId<Product>) {
  if (id) await updateDoc(doc(db, COLLECTIONS.products, id), withAudit(data, false));
  else await addDoc(collection(db, COLLECTIONS.products), withAudit(data, true));
}

export async function deleteProduct(id: string) {
  // Remove o produto das lanchonetes em que estava vinculado.
  const linked = await getDocs(
    query(collection(db, COLLECTIONS.snackBars), where('productIds', 'array-contains', id)),
  );
  const batch = writeBatch(db);
  linked.forEach((d) => {
    const ids = (d.data().productIds as string[]).filter((p) => p !== id);
    batch.update(d.ref, { productIds: ids });
  });
  batch.delete(doc(db, COLLECTIONS.products, id));
  await batch.commit();
}

export async function createSale(data: Omit<Sale, 'id' | 'createdAt' | 'createdBy' | 'createdByName'>) {
  const user = auth.currentUser;
  const ref = await addDoc(collection(db, COLLECTIONS.sales), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: user?.uid ?? null,
    createdByName: user?.displayName ?? user?.email ?? '',
  });
  return ref.id;
}

export async function deleteSale(id: string) {
  await deleteDoc(doc(db, COLLECTIONS.sales, id));
}

// ---------- Lista de acesso (e-mails liberados) ----------

export type AllowedUser = { id: string; addedBy?: string };

export const useAllowlist = () => useQuery<AllowedUser>(query(collection(db, 'allowlist')), []);

export async function allowEmail(email: string) {
  await setDoc(doc(db, 'allowlist', email.trim().toLowerCase()), {
    addedBy: auth.currentUser?.email ?? null,
    addedAt: serverTimestamp(),
  });
}

export async function revokeEmail(email: string) {
  await deleteDoc(doc(db, 'allowlist', email));
}
