// Firebase web config is public by design (client-side identifiers). It is safe to
// bundle these values; data access is controlled by Firebase Security Rules.
// Environment variables take precedence when present; these are the fallback so
// the app works on any deploy without extra build configuration.
const FALLBACK = {
  apiKey: "AIzaSyDUsF4dIAx57uicPLaYN7meco19yS4K8NE",
  authDomain: "runova-8d468.firebaseapp.com",
  projectId: "runova-8d468",
  storageBucket: "runova-8d468.firebasestorage.app",
  messagingSenderId: "779997779580",
  appId: "1:779997779580:web:ec4b4b81237c5bb29d1bf9",
} as const;

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY || FALLBACK.apiKey;
const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || FALLBACK.authDomain;
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || FALLBACK.projectId;
const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || FALLBACK.storageBucket;
const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || FALLBACK.messagingSenderId;
const appId = import.meta.env.VITE_FIREBASE_APP_ID || FALLBACK.appId;

export const firebaseConfigured = Boolean(apiKey && authDomain && projectId && appId);

export const firebaseConfig = { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId };
