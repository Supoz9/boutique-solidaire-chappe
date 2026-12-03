/* ============================================================
   BOUTIQUE SOLIDAIRE — Lycée Claude Chappe (Projet E3D)
   Fichier : firebase-config.js
   Rôle    : ADRESSE de la base de données en ligne (Firebase).

   Ces informations viennent de la console Firebase :
     Paramètres du projet (roue dentée) > Vos applications > Appli Web
   Elles ne sont PAS secrètes : elles disent seulement OÙ se trouve
   la base. La sécurité vient de deux choses :
     1. il faut se connecter avec le compte de l'équipe (email + mot de passe) ;
     2. les règles de sécurité (fichier firestore.rules), copiées dans
        la console Firebase, refusent tout le reste.

   Tant que "apiKey" est vide, l'application fonctionne comme avant :
   données enregistrées uniquement dans l'appareil (mode local).
   ============================================================ */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDnWQx0kAltsIsOJS8uueLP3SpuqUQVnTQ",
  authDomain: "boutique-solidaire.firebaseapp.com",
  projectId: "boutique-solidaire",
  storageBucket: "boutique-solidaire.firebasestorage.app",
  messagingSenderId: "531856056664",
  appId: "1:531856056664:web:b3305438c98fc5dc3b052d"
};
