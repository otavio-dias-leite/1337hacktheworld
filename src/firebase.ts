import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, type User } from 'firebase/auth';
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};
const configured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
const app = configured ? (getApps()[0] ?? initializeApp(config)) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;

export function watchUser(callback: (user: User | null) => void) {
  if (!auth) { callback(null); return () => {}; }
  return onAuthStateChanged(auth, callback);
}
export async function signInGoogle() {
  if (!auth || !db) throw new Error('Configure as variáveis Firebase no arquivo .env.local.');
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  await setDoc(doc(db, 'profiles', result.user.uid), {
    uid: result.user.uid,
    displayName: result.user.displayName ?? 'Netrunner',
    photoURL: result.user.photoURL ?? null,
    email: result.user.email ?? null,
    reputation: 'GREEN_HAT',
    createdAt: serverTimestamp(),
    lastLoginAt: serverTimestamp()
  }, { merge: true });
  return result.user;
}
export const firebaseReady = configured;
