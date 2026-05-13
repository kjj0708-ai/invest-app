import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyB94RDd_lzCFK60_UpfiQweNrGu3r47Rrk",
  authDomain: "invest-app-kjj.firebaseapp.com",
  projectId: "invest-app-kjj",
  storageBucket: "invest-app-kjj.firebasestorage.app",
  messagingSenderId: "104183847930",
  appId: "1:104183847930:web:d111b84f192cecc7b22243",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
