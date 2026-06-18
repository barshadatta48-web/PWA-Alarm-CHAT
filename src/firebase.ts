import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  projectId: "imposing-display-09z5m",
  appId: "1:387887344789:web:dd6938b04c445d14ba3f9c",
  apiKey: "AIzaSyCFtFGBFk1TJDnaLvu1CuVjv8chhd6D3bQ",
  authDomain: "imposing-display-09z5m.firebaseapp.com",
  databaseId: "ai-studio-078b9803-8bc3-4c6a-88f3-a6bfb816c309",
  storageBucket: "imposing-display-09z5m.firebasestorage.app",
  messagingSenderId: "387887344789"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, "ai-studio-078b9803-8bc3-4c6a-88f3-a6bfb816c309");
