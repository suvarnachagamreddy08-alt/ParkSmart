
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBmXfUNnjHExYWaQKqCCIVf-4N_zbI2c9o",
  authDomain: "park-smart-32153.firebaseapp.com",
  projectId: "park-smart-32153",
  storageBucket: "park-smart-32153.firebasestorage.app",
  messagingSenderId: "335373541259",
  appId: "1:335373541259:web:1d63d092d2dfb71bd4598",
  measurementId: "G-XXL3PX8DLW"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const db = getFirestore(app);
