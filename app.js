/* ============================================================
   BOUTIQUE SOLIDAIRE — Lycée Claude Chappe (Projet E3D)
   Fichier : app.js
   Rôle    : FONCTIONNEMENT de l'application.

   Plan du fichier :
     1. Listes de référence (familles, catégories, tailles...)
     2. Stockage local (localStorage)
     2 bis. Base en ligne partagée (Firebase Firestore)
     3. Fonctions utiles (dates, sécurité, messages)
     4. Logique métier (ajout d'article, don, retour en stock)
     5. Navigation entre les onglets
     6. Onglet 1 : scan caméra
     7. Onglet 2 : ajout d'article et étiquettes
     8. Onglet 3 : stock actuel
     9. Onglet 4 : historique, bilans, exports CSV
    10. Onglet 5 : sauvegardes (exporter / importer)
    11. Code PIN à l'ouverture (mode local)
    11 bis. Connexion au compte de l'équipe (mode en ligne)
    12. Démarrage de l'application

   RGPD : AUCUNE donnée personnelle (nom, prénom, classe) n'est
   demandée ni enregistrée. Uniquement des données matérielles.
   ============================================================ */

"use strict";   // mode strict : le navigateur signale plus d'erreurs de programmation


/* ============================================================
   1. LISTES DE RÉFÉRENCE
   Toutes les listes déroulantes sont remplies à partir d'ici.
   Pour ajouter une catégorie, il suffit de modifier ces listes.
   ============================================================ */

// Chaque famille a un CODE (utilisé dans l'identifiant) et un LIBELLÉ (affiché)
const FAMILLES = [
  { code: "H", libelle: "Homme" },
  { code: "F", libelle: "Femme" },
  { code: "M", libelle: "Mixte" }
];

// Liste définie par les élèves d'après ce qu'il y a dans la boutique
const CATEGORIES = [
  { code: "PULL", libelle: "Pull" },
  { code: "VEST", libelle: "Veste" },
  { code: "JEAP", libelle: "Jean PFMP" },
  { code: "JEAV", libelle: "Jean ville" },
  { code: "HAUT", libelle: "Haut" },
  { code: "TSHI", libelle: "T-shirt" },
  { code: "CHEM", libelle: "Chemise PFMP" },
  { code: "PANT", libelle: "Pantalon de ville" },
  { code: "JOGG", libelle: "Jogging" },
  { code: "JUPE", libelle: "Jupe / Robe" },   // jupes et robes regroupées
  { code: "CHAU", libelle: "Chaussures" },
  { code: "BIJO", libelle: "Bijoux" },
  // Fournitures scolaires : utiliser la famille "Mixte" et la taille "TU"
  { code: "ECRI", libelle: "Fournitures scolaires – Écriture" },   // stylos, crayons, feutres, gommes...
  { code: "PAPE", libelle: "Fournitures scolaires – Papeterie" }   // cahiers, feuilles, classeurs...
];

// Les tailles sont rangées par groupes (affichés avec <optgroup>)
const TAILLES = {
  "Tailles lettres": ["XS", "S", "M", "L", "XL", "XXL"],
  "Tailles chiffrées / pointures": [
    "34", "35", "36", "37", "38", "39", "40", "41", "42", "43",
    "44", "45", "46", "47", "48", "50", "52"
  ],
  "Autre": ["TU"]   // TU = Taille Unique (bijoux, fournitures scolaires...)
};

const USAGES = ["Tenue de stage (PFMP)", "Quotidien"];

// Les statuts possibles d'un article
const STATUT_EN_STOCK = "EN_STOCK";
const STATUT_DONNE = "DONNE";
const STATUT_SUPPRIME = "SUPPRIME";   // retiré à la main (abîmé, jeté, erreur de saisie...)

// Les types de mouvements possibles dans l'historique
const MVT_ENTREE = "ENTREE";
const MVT_SORTIE = "SORTIE";          // un don à un élève
const MVT_SUPPRESSION = "SUPPRESSION"; // un retrait à la main, qui n'est PAS un don

// Planche d'étiquettes Agipa réf. 118990 (proche de l'Avery L7651, mais SANS espace entre colonnes) :
// A4, 5 colonnes × 13 lignes = 65 étiquettes de 38 × 21,2 mm.
// Les cotes exactes (marges, espaces) sont dans style.css, partie 15.
const ETIQUETTES_PAR_PAGE = 65;

// Première année scolaire de l'application (pour le sélecteur d'année)
const PREMIERE_ANNEE_SCOLAIRE = 2026;


/* ============================================================
   2. STOCKAGE LOCAL (localStorage)
   Le navigateur garde les données même après fermeture.
   Attention : localStorage ne stocke que du TEXTE, on convertit
   donc nos tableaux en texte JSON (JSON.stringify) et inversement
   (JSON.parse).

   Pourquoi un préfixe "boutique_solidaire_" ? Sur GitHub Pages,
   tous les sites d'un même compte (supoz9.github.io/...) partagent
   le même localStorage. Le préfixe évite qu'un autre projet écrase
   nos tables "stock" et "historique".
   ============================================================ */

const CLE_STOCK = "boutique_solidaire_stock";
const CLE_HISTORIQUE = "boutique_solidaire_historique";
const CLE_DERNIERE_SAUVEGARDE = "boutique_solidaire_derniere_sauvegarde"; // date du dernier export
const CLE_PIN = "boutique_solidaire_pin";                                 // code PIN de l'équipe
const CLE_REGLAGE_IMPRIMANTE = "boutique_solidaire_reglage_imprimante";   // correction d'impression (propre à CET appareil)

/**
 * Lit une table dans le localStorage.
 * @param {string} cle - le nom de la table
 * @returns {Array} le contenu de la table (tableau vide si rien n'est enregistré)
 */
function chargerTable(cle) {
  try {
    const texte = localStorage.getItem(cle);
    if (texte === null) {
      return [];                     // première utilisation : table vide
    }
    const donnees = JSON.parse(texte);
    return Array.isArray(donnees) ? donnees : [];
  } catch (erreur) {
    console.error("Lecture impossible de la table " + cle, erreur);
    return [];
  }
}

/**
 * Enregistre une table dans le localStorage.
 * @returns {boolean} true si l'enregistrement a réussi
 */
function sauvegarderTable(cle, donnees) {
  try {
    localStorage.setItem(cle, JSON.stringify(donnees));
    return true;
  } catch (erreur) {
    // Cela arrive si la mémoire du navigateur est pleine, ou en navigation privée
    console.error("Enregistrement impossible de la table " + cle, erreur);
    afficherMessage("⚠️ Enregistrement impossible : mémoire du navigateur pleine ?", "erreur");
    return false;
  }
}

/* ------------------------------------------------------------
   DEUX MODES DE FONCTIONNEMENT
   - Mode LOCAL     : la configuration Firebase est vide (fichier
                      firebase-config.js). Les données restent dans
                      l'appareil, comme dans les premières versions.
   - Mode EN LIGNE  : la configuration est remplie. Les données sont
                      dans la base Firebase, partagée par tous les
                      téléphones et tablettes de l'équipe.
   ------------------------------------------------------------ */
const MODE_EN_LIGNE = typeof FIREBASE_CONFIG === "object" && FIREBASE_CONFIG !== null
  && Boolean(FIREBASE_CONFIG.apiKey);

// Les deux tables de l'application.
// Mode local : chargées tout de suite depuis l'appareil.
// Mode en ligne : remplies par Firebase après la connexion (voir partie 2 bis).
let stock = MODE_EN_LIGNE ? [] : chargerTable(CLE_STOCK);            // articles enregistrés
let historique = MODE_EN_LIGNE ? [] : chargerTable(CLE_HISTORIQUE);  // journal des mouvements

function enregistrerTout() {
  sauvegarderTable(CLE_STOCK, stock);
  sauvegarderTable(CLE_HISTORIQUE, historique);
}

/**
 * Applique dans nos tables (en mémoire) des articles nouveaux ou modifiés
 * et de nouveaux mouvements, puis enregistre dans l'appareil en mode local.
 * (En mode en ligne, la base Firebase est déjà à jour : on met juste à jour
 * l'affichage sans attendre son retour.)
 */
function appliquerLocalement(articles, mouvements) {
  articles.forEach(function (article) {
    const position = stock.findIndex(function (a) { return a.id_unique === article.id_unique; });
    if (position >= 0) {
      stock[position] = article;        // article existant : on le remplace
    } else {
      stock.push(article);              // nouvel article : on l'ajoute à la fin
    }
  });
  mouvements.forEach(function (mouvement) {
    const dejaLa = historique.some(function (m) { return m.id_mvt === mouvement.id_mvt; });
    if (!dejaLa) {
      historique.push(mouvement);
    }
  });
  if (!MODE_EN_LIGNE) {
    enregistrerTout();
  }
}


/* ============================================================
   2 bis. BASE EN LIGNE PARTAGÉE (Firebase Firestore)
   ------------------------------------------------------------
   Firestore range les données en "collections" de "documents"
   (un document ≈ un objet JavaScript) :
     - articles   : un document par article, nommé par son id_unique
     - mouvements : un document par mouvement, nommé par son id_mvt
     - compteurs  : le dernier numéro utilisé pour chaque préfixe
                    (ex. "H-VEST-L" -> 12), pour que deux appareils
                    ne créent jamais le même identifiant
   "onSnapshot" = Firebase nous PRÉVIENT à chaque changement, même
   s'il vient d'un autre appareil : l'écran se met à jour tout seul.
   Les règles de sécurité (fichier firestore.rules) refusent tout
   accès sans connexion et interdisent d'effacer le journal.
   ============================================================ */

let db = null;     // la base Firestore
let auth = null;   // le service de connexion

// Fonctions qui arrêtent l'écoute des changements (renvoyées par onSnapshot)
let arreterEcouteArticles = null;
let arreterEcouteMouvements = null;

// Vrai quand nos tables contiennent les données à jour du SERVEUR
// (et pas seulement la copie gardée dans l'appareil)
const donneesRecues = { articles: false, mouvements: false };
const donneesDuServeur = { articles: false, mouvements: false };

function refArticle(idUnique) {
  return db.collection("articles").doc(idUnique);
}

function refMouvement(idMvt) {
  return db.collection("mouvements").doc(idMvt);
}

/**
 * Démarre Firebase avec la configuration de firebase-config.js.
 */
function demarrerFirebase() {
  firebase.initializeApp(FIREBASE_CONFIG);
  auth = firebase.auth();
  db = firebase.firestore();
  // Garde une copie des données dans l'appareil : l'appli s'ouvre plus vite
  // et le stock reste consultable si le Wi-Fi coupe un instant.
  db.enablePersistence({ synchronizeTabs: true }).catch(function (erreur) {
    console.warn("Copie hors connexion indisponible sur ce navigateur", erreur);
  });
}

/**
 * Commence à écouter les collections "articles" et "mouvements".
 */
function ecouterBase() {
  arreterEcoute();
  arreterEcouteArticles = db.collection("articles").onSnapshot(function (resultat) {
    stock = resultat.docs.map(function (doc) { return doc.data(); });
    // Ordre d'arrivée dans la boutique : par date d'entrée, puis par identifiant
    stock.sort(function (a, b) {
      return (a.date_entree + a.id_unique).localeCompare(b.date_entree + b.id_unique);
    });
    donneesRecues.articles = true;
    donneesDuServeur.articles = donneesDuServeur.articles || !resultat.metadata.fromCache;
    quandDonneesChangent();
  }, erreurLectureBase);

  arreterEcouteMouvements = db.collection("mouvements").onSnapshot(function (resultat) {
    historique = resultat.docs.map(function (doc) { return doc.data(); });
    // Ordre chronologique (l'horodatage ISO se trie comme du texte)
    historique.sort(function (a, b) {
      return a.horodatage.localeCompare(b.horodatage);
    });
    donneesRecues.mouvements = true;
    donneesDuServeur.mouvements = donneesDuServeur.mouvements || !resultat.metadata.fromCache;
    quandDonneesChangent();
  }, erreurLectureBase);
}

function arreterEcoute() {
  if (arreterEcouteArticles) {
    arreterEcouteArticles();
  }
  if (arreterEcouteMouvements) {
    arreterEcouteMouvements();
  }
  arreterEcouteArticles = null;
  arreterEcouteMouvements = null;
  donneesRecues.articles = donneesRecues.mouvements = false;
  donneesDuServeur.articles = donneesDuServeur.mouvements = false;
}

/**
 * Appelée à chaque changement dans la base (venant de cet appareil ou d'un autre).
 */
function quandDonneesChangent() {
  if (!donneesRecues.articles || !donneesRecues.mouvements) {
    return;                                  // on attend d'avoir les deux tables
  }
  if (document.body.classList.contains("verrouille")) {
    deverrouiller();                         // premier chargement : on ouvre l'appli
  } else {
    rafraichirTout();
  }
}

/**
 * La base refuse la lecture : le plus souvent, le compte n'est pas autorisé
 * dans les règles de sécurité.
 */
function erreurLectureBase(erreur) {
  console.error(erreur);
  const message = erreur && erreur.code === "permission-denied"
    ? "⛔ Ce compte n'a pas accès à la base de la boutique."
    : "❌ Lecture de la base impossible : " + erreur.message;
  auth.signOut();
  $("connexion-erreur").textContent = message;
}

/**
 * Traduit une erreur Firebase en message compréhensible.
 */
function messageErreurBase(erreur) {
  console.error(erreur);
  const code = erreur && erreur.code;
  if (!navigator.onLine || code === "unavailable" || code === "deadline-exceeded") {
    return "📡 Pas de connexion Internet : rien n'a été enregistré. Réessayez.";
  }
  if (code === "permission-denied") {
    return "⛔ La base en ligne a refusé l'enregistrement.";
  }
  return "❌ Enregistrement impossible : " + (erreur && erreur.message ? erreur.message : erreur);
}

/**
 * Les enregistrements en ligne passent par des "transactions" : Firebase
 * vérifie sur le serveur que personne n'a modifié l'article entre-temps.
 * Il faut donc être connecté à Internet.
 * @returns {boolean} true si on peut enregistrer
 */
function verifierConnexionInternet() {
  if (MODE_EN_LIGNE && !navigator.onLine) {
    afficherMessage("📡 Pas de connexion Internet : impossible d'enregistrer pour le moment.", "erreur");
    return false;
  }
  return true;
}

/**
 * Pastille sous le titre : en ligne ou hors connexion.
 */
function afficherEtatConnexion() {
  const pastille = $("etat-connexion");
  pastille.hidden = false;
  if (navigator.onLine) {
    pastille.textContent = "🟢 En ligne · stock partagé";
    pastille.classList.remove("hors-ligne");
  } else {
    pastille.textContent = "📡 Hors connexion · consultation seulement";
    pastille.classList.add("hors-ligne");
  }
}


/* ============================================================
   3. FONCTIONS UTILES
   ============================================================ */

/**
 * Raccourci pour récupérer un élément HTML par son id.
 */
function $(id) {
  return document.getElementById(id);
}

/**
 * SÉCURITÉ : transforme les caractères spéciaux HTML (< > & " ')
 * en texte inoffensif. Indispensable avant d'insérer avec innerHTML
 * une donnée qui pourrait venir d'un fichier JSON restauré.
 * (Protection contre les failles XSS.)
 */
function echapperHtml(texte) {
  return String(texte)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Ajoute un 0 devant les nombres à un chiffre : 7 -> "07"
 */
function deuxChiffres(nombre) {
  return String(nombre).padStart(2, "0");
}

/**
 * Date au format ISO "AAAA-MM-JJ" (heure locale française).
 * @param {Date} [d] - la date à convertir (par défaut : aujourd'hui)
 */
function dateIso(d) {
  d = d || new Date();
  return d.getFullYear() + "-" + deuxChiffres(d.getMonth() + 1) + "-" + deuxChiffres(d.getDate());
}

/**
 * Calcule l'année scolaire d'une date.
 * Une année scolaire va du 1er septembre au 31 août.
 *   - 15 octobre 2026 -> "2026-2027"
 *   - 10 mars 2027    -> "2026-2027"
 *   - 1er sept. 2027  -> "2027-2028"
 */
function calculerAnneeScolaire(date) {
  const annee = date.getFullYear();
  const mois = date.getMonth();      // ATTENTION : 0 = janvier ... 8 = septembre ... 11 = décembre
  if (mois >= 8) {
    return annee + "-" + (annee + 1);
  }
  return (annee - 1) + "-" + annee;
}

/**
 * Transforme un horodatage ISO en texte lisible : "20/11/2026 09:48"
 */
function formaterDateHeure(horodatageIso) {
  const d = new Date(horodatageIso);
  if (isNaN(d)) {
    return horodatageIso;
  }
  return deuxChiffres(d.getDate()) + "/" + deuxChiffres(d.getMonth() + 1) + "/" + d.getFullYear()
    + " " + deuxChiffres(d.getHours()) + ":" + deuxChiffres(d.getMinutes());
}

/**
 * Transforme "2026-11-20" en "20/11/2026"
 */
function formaterDate(texteDate) {
  const morceaux = String(texteDate).split("-");
  if (morceaux.length !== 3) {
    return texteDate;
  }
  return morceaux[2] + "/" + morceaux[1] + "/" + morceaux[0];
}

/**
 * Affiche un petit message en bas de l'écran pendant 3 secondes.
 * @param {string} texte
 * @param {string} type - "succes", "erreur", "alerte" ou "" (neutre)
 */
let minuteurMessage = null;
function afficherMessage(texte, type) {
  const zone = $("message");
  zone.textContent = texte;
  zone.className = "message visible " + (type || "");
  clearTimeout(minuteurMessage);
  minuteurMessage = setTimeout(function () {
    zone.className = "message";
  }, 3000);
}

/**
 * Fait vibrer le téléphone (si l'appareil le permet) : retour tactile après un scan.
 */
function vibrer(duree) {
  if (navigator.vibrate) {
    navigator.vibrate(duree);
  }
}

/**
 * Remplit une liste déroulante <select>.
 * @param {HTMLSelectElement} select
 * @param {Array} options - tableau de { valeur, texte }
 * @param {string} [texteTous] - si présent, ajoute en premier un choix "Tous" (valeur vide)
 */
function remplirSelect(select, options, texteTous) {
  select.innerHTML = "";
  if (texteTous) {
    select.add(new Option(texteTous, ""));
  }
  options.forEach(function (opt) {
    select.add(new Option(opt.texte, opt.valeur));
  });
}

/**
 * Remplit un <select> de tailles, avec des groupes (<optgroup>).
 */
function remplirSelectTailles(select, texteTous) {
  select.innerHTML = "";
  if (texteTous) {
    select.add(new Option(texteTous, ""));
  }
  for (const nomGroupe in TAILLES) {
    const groupe = document.createElement("optgroup");
    groupe.label = nomGroupe;
    TAILLES[nomGroupe].forEach(function (taille) {
      const texte = (taille === "TU") ? "TU (taille unique)" : taille;
      groupe.appendChild(new Option(texte, taille));
    });
    select.appendChild(groupe);
  }
}

/**
 * Dessine un QR code dans un élément HTML grâce à la bibliothèque qrcode.js.
 */
function dessinerQrCode(element, texte) {
  if (typeof QRCode === "undefined") {
    element.textContent = "(bibliothèque QR code non chargée)";
    return;
  }
  new QRCode(element, {
    text: texte,
    width: 256,                         // grande résolution : net à l'impression
    height: 256,
    colorDark: "#000000",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.M // correction d'erreur moyenne (~15 %)
  });
}


/* ============================================================
   4. LOGIQUE MÉTIER
   ============================================================ */

/**
 * Cherche un article dans le stock grâce à son identifiant.
 * @returns {object|undefined} l'article, ou undefined s'il n'existe pas
 */
function trouverArticle(idUnique) {
  return stock.find(function (article) {
    return article.id_unique === idUnique;
  });
}

/**
 * Identifiant unique d'un article.
 * Format : [FAMILLE]-[CATEGORIE]-[TAILLE]-[NUMERO]   ex : H-VEST-L-001
 * Le préfixe est "H-VEST-L" ; le numéro est le plus grand numéro déjà
 * utilisé pour ce préfixe, + 1.
 * Un article "supprimé" reste dans la table (avec le statut SUPPRIME) :
 * son numéro n'est donc jamais réutilisé.
 *
 * numeroMaxLocal : le plus grand numéro utilisé dans NOS tables.
 */
function numeroMaxLocal(prefixe) {
  let numeroMax = 0;
  stock.forEach(function (article) {
    if (article.id_unique.startsWith(prefixe + "-")) {
      const numero = parseInt(article.id_unique.slice(prefixe.length + 1), 10);
      if (numero > numeroMax) {
        numeroMax = numero;
      }
    }
  });
  return numeroMax;
}

/**
 * Construit l'identifiant à partir du préfixe et du numéro.
 * padStart(3, "0") : 1 -> "001", 12 -> "012"
 */
function construireIdUnique(prefixe, numero) {
  return prefixe + "-" + String(numero).padStart(3, "0");
}

/**
 * Prépare une ligne du journal des mouvements (historique).
 * Le journal est IMMUABLE : on ne fait qu'ajouter, jamais modifier ni supprimer.
 */
function creerMouvement(typeMvt, article) {
  const maintenant = new Date();
  const mouvement = {
    // identifiant unique : "MVT-" + date en base 36 + 4 caractères aléatoires
    id_mvt: "MVT-" + maintenant.getTime().toString(36).toUpperCase()
      + "-" + Math.random().toString(36).slice(2, 6).toUpperCase(),
    horodatage: maintenant.toISOString(),
    type_mvt: typeMvt,
    id_unique: article.id_unique,
    categorie: article.categorie,
    taille: article.taille,
    usage: article.usage,
    annee_scolaire: calculerAnneeScolaire(maintenant)
  };
  return mouvement;
}

/**
 * Prépare "quantite" nouveaux articles identiques (et leurs mouvements ENTREE),
 * numérotés à partir de "premierNumero".
 */
function preparerNouveauxArticles(prefixe, premierNumero, quantite, modele) {
  const articles = [];
  const mouvements = [];
  for (let i = 0; i < quantite; i++) {
    // Object.assign : copie du modèle + l'identifiant propre à cet article
    const article = Object.assign({ id_unique: construireIdUnique(prefixe, premierNumero + i) }, modele);
    articles.push(article);
    mouvements.push(creerMouvement(MVT_ENTREE, article));
  }
  return { articles: articles, mouvements: mouvements };
}

/**
 * Crée un ou plusieurs articles EN_STOCK et les mouvements ENTREE.
 * "async" : en mode en ligne, il faut ATTENDRE la réponse du serveur
 * (on écrit "await ajouterArticles(...)").
 * @returns {Promise<object[]|null>} les articles créés, ou null en cas d'échec
 */
async function ajouterArticles(codeFamille, codeCategorie, taille, usage, quantite) {
  const famille = FAMILLES.find(function (f) { return f.code === codeFamille; });
  const categorie = CATEGORIES.find(function (c) { return c.code === codeCategorie; });
  const prefixe = codeFamille + "-" + codeCategorie + "-" + taille;

  // Les informations communes à tous les articles créés
  const modele = {
    famille: famille.libelle,
    categorie: categorie.libelle,
    taille: taille,
    usage: usage,
    date_entree: dateIso(),
    statut: STATUT_EN_STOCK
  };

  // --- Mode local : simple ---
  if (!MODE_EN_LIGNE) {
    const nouveaux = preparerNouveauxArticles(prefixe, numeroMaxLocal(prefixe) + 1, quantite, modele);
    appliquerLocalement(nouveaux.articles, nouveaux.mouvements);
    return nouveaux.articles;
  }

  // --- Mode en ligne : transaction ---
  // Si deux appareils ajoutent en même temps une "Veste Homme L", Firebase
  // recommence automatiquement la transaction de l'un des deux : chaque
  // article garde un numéro différent.
  try {
    const nouveaux = await db.runTransaction(async function (transaction) {
      const refCompteur = db.collection("compteurs").doc(prefixe);
      const compteur = await transaction.get(refCompteur);
      const dernier = Math.max(compteur.exists ? compteur.data().dernier : 0, numeroMaxLocal(prefixe));
      const resultat = preparerNouveauxArticles(prefixe, dernier + 1, quantite, modele);

      // Sécurité supplémentaire : aucun de ces identifiants ne doit déjà exister
      for (const article of resultat.articles) {
        const existant = await transaction.get(refArticle(article.id_unique));
        if (existant.exists) {
          throw new Error("l'identifiant " + article.id_unique + " existe déjà, réessayez");
        }
      }

      resultat.articles.forEach(function (article) {
        transaction.set(refArticle(article.id_unique), article);
      });
      resultat.mouvements.forEach(function (mouvement) {
        transaction.set(refMouvement(mouvement.id_mvt), mouvement);
      });
      transaction.set(refCompteur, { dernier: dernier + quantite });
      return resultat;
    });
    appliquerLocalement(nouveaux.articles, nouveaux.mouvements);
    return nouveaux.articles;
  } catch (erreur) {
    afficherMessage(messageErreurBase(erreur), "erreur");
    return null;
  }
}

/**
 * Change le statut d'un article et ajoute le mouvement correspondant au journal.
 * Utilisée pour le don, la suppression et le retour en stock.
 * @param {string} idUnique
 * @param {string} nouveauStatut - STATUT_DONNE, STATUT_SUPPRIME ou STATUT_EN_STOCK
 * @param {string} typeMvt - MVT_SORTIE, MVT_SUPPRESSION ou MVT_ENTREE
 * @param {function} estAutorise - reçoit le statut actuel, renvoie true si le changement est permis
 * @returns {Promise<boolean>} true si le changement a été enregistré
 */
async function changerStatut(idUnique, nouveauStatut, typeMvt, estAutorise) {
  // --- Mode local ---
  if (!MODE_EN_LIGNE) {
    const article = trouverArticle(idUnique);
    if (!article || !estAutorise(article.statut)) {
      return false;
    }
    const modifie = Object.assign({}, article, { statut: nouveauStatut });
    appliquerLocalement([modifie], [creerMouvement(typeMvt, modifie)]);
    return true;
  }

  // --- Mode en ligne : transaction ---
  // On relit l'article SUR LE SERVEUR : s'il vient d'être donné depuis un autre
  // téléphone, on ne compte pas le don deux fois.
  if (!verifierConnexionInternet()) {
    return false;
  }
  try {
    const resultat = await db.runTransaction(async function (transaction) {
      const doc = await transaction.get(refArticle(idUnique));
      if (!doc.exists || !estAutorise(doc.data().statut)) {
        return null;                           // rien à faire
      }
      const modifie = Object.assign({}, doc.data(), { statut: nouveauStatut });
      const mouvement = creerMouvement(typeMvt, modifie);
      transaction.update(refArticle(idUnique), { statut: nouveauStatut });
      transaction.set(refMouvement(mouvement.id_mvt), mouvement);
      return { article: modifie, mouvement: mouvement };
    });
    if (!resultat) {
      afficherMessage("⚠️ Cet article vient d'être modifié sur un autre appareil.", "alerte");
      return false;
    }
    appliquerLocalement([resultat.article], [resultat.mouvement]);
    return true;
  } catch (erreur) {
    afficherMessage(messageErreurBase(erreur), "erreur");
    return false;
  }
}

/**
 * Note la date d'impression de l'étiquette sur chaque article
 * (champ "etiquette_imprimee", ex. "2026-12-10").
 * Ce n'est PAS un mouvement de stock : le journal ne change pas.
 * En ligne, la date est enregistrée dans Firebase : tous les appareils
 * de l'équipe voient donc quelles étiquettes sont déjà imprimées.
 * @param {string[]} ids - les identifiants des articles
 * @returns {Promise<boolean>} true si c'est enregistré
 */
async function marquerEtiquettesImprimees(ids) {
  const aujourdhui = dateIso();
  const modifies = [];
  ids.forEach(function (id) {
    const article = trouverArticle(id);
    if (article) {
      modifies.push(Object.assign({}, article, { etiquette_imprimee: aujourdhui }));
    }
  });
  if (modifies.length === 0) {
    return true;
  }

  // --- Mode en ligne : on écrit par paquets (Firebase accepte 500 écritures par paquet) ---
  if (MODE_EN_LIGNE) {
    if (!verifierConnexionInternet()) {
      return false;
    }
    try {
      for (let debut = 0; debut < modifies.length; debut += 400) {
        const paquet = db.batch();
        modifies.slice(debut, debut + 400).forEach(function (article) {
          paquet.update(refArticle(article.id_unique), { etiquette_imprimee: aujourdhui });
        });
        await paquet.commit();
      }
    } catch (erreur) {
      if (erreur && erreur.code === "permission-denied") {
        afficherMessage("⛔ La base en ligne refuse de noter les étiquettes imprimées : "
          + "il faut publier les nouvelles règles Firebase (fichier firestore.rules).", "erreur");
      } else {
        afficherMessage(messageErreurBase(erreur), "erreur");
      }
      return false;
    }
  }

  appliquerLocalement(modifies, []);   // aucun mouvement : ce n'est pas une entrée ni une sortie
  return true;
}

/**
 * Enregistre la SORTIE d'un article (don à un élève).
 * @returns {Promise<boolean>} true si le don a été enregistré
 */
function donnerArticle(idUnique) {
  return changerStatut(idUnique, STATUT_DONNE, MVT_SORTIE, function (statut) {
    return statut !== STATUT_DONNE;
  });
}

/**
 * Supprime un article du stock À LA MAIN (article abîmé, jeté, saisi par erreur...).
 * Même logique que le don, mais :
 *  - le statut devient SUPPRIME (et non DONNE),
 *  - le mouvement est SUPPRESSION : il n'est pas compté dans les dons (bilan E3D).
 * L'article n'est pas effacé de la table : le journal garde sa trace
 * et on peut encore le remettre en stock en scannant son QR code.
 * @returns {Promise<boolean>} true si la suppression a été enregistrée
 */
function supprimerArticle(idUnique) {
  return changerStatut(idUnique, STATUT_SUPPRIME, MVT_SUPPRESSION, function (statut) {
    return statut === STATUT_EN_STOCK;
  });
}

/**
 * Remet en stock un article déjà donné ou supprimé (retour, erreur de manipulation...).
 * Le journal garde la trace : on ajoute un mouvement ENTREE.
 * @returns {Promise<boolean>}
 */
function remettreEnStock(idUnique) {
  return changerStatut(idUnique, STATUT_EN_STOCK, MVT_ENTREE, function (statut) {
    return statut !== STATUT_EN_STOCK;
  });
}

/**
 * Construit le HTML d'une fiche descriptive d'article (utilisé par le scan).
 */
function htmlDetailsArticle(article) {
  let badge = '<span class="badge badge-stock">EN STOCK</span>';
  if (article.statut === STATUT_DONNE) {
    badge = '<span class="badge badge-donne">DONNÉ</span>';
  } else if (article.statut === STATUT_SUPPRIME) {
    badge = '<span class="badge badge-supprime">SUPPRIMÉ</span>';
  }

  return '<p class="fiche-id">' + echapperHtml(article.id_unique) + "</p>"
    + "<dl>"
    + "<dt>Famille</dt><dd>" + echapperHtml(article.famille) + "</dd>"
    + "<dt>Catégorie</dt><dd>" + echapperHtml(article.categorie) + "</dd>"
    + "<dt>Taille</dt><dd>" + echapperHtml(article.taille) + "</dd>"
    + "<dt>Usage</dt><dd>" + echapperHtml(article.usage) + "</dd>"
    + "<dt>Entrée le</dt><dd>" + echapperHtml(formaterDate(article.date_entree)) + "</dd>"
    + "<dt>Statut</dt><dd>" + badge + "</dd>"
    + "</dl>";
}

/**
 * Met à jour tous les écrans après un changement de données.
 */
function rafraichirTout() {
  afficherListeEtiquettes();
  afficherStock();
  afficherHistorique();
  afficherInfoSauvegarde();
}


/* ============================================================
   5. NAVIGATION ENTRE LES ONGLETS
   ============================================================ */

function afficherOnglet(idOnglet) {
  // 1) on montre la bonne section et on cache les autres
  document.querySelectorAll(".onglet").forEach(function (section) {
    section.classList.toggle("actif", section.id === idOnglet);
  });

  // 2) on met en valeur le bon bouton de navigation
  document.querySelectorAll(".nav-bouton").forEach(function (bouton) {
    const estActif = bouton.dataset.onglet === idOnglet;
    bouton.classList.toggle("actif", estActif);
    bouton.setAttribute("aria-current", estActif ? "page" : "false");
  });

  // 3) on coupe la caméra si on quitte l'onglet Scan (économie de batterie)
  if (idOnglet !== "onglet-scan") {
    arreterCamera();
  }

  // 4) on met à jour l'écran affiché
  rafraichirTout();
  window.scrollTo(0, 0);
}


/* ============================================================
   6. ONGLET 1 : SCAN CAMÉRA (bibliothèque html5-qrcode)
   Rappel : la caméra ne fonctionne qu'en HTTPS (GitHub Pages)
   ou en local (http://localhost).
   ============================================================ */

let lecteurQr = null;      // l'objet Html5Qrcode (créé au premier usage)
let cameraActive = false;
let scanEnPause = false;   // true pendant qu'une fiche est affichée (évite les scans en rafale)

function majBoutonCamera() {
  $("btn-camera").textContent = cameraActive ? "⏹️ Arrêter la caméra" : "📷 Activer la caméra";
}

async function demarrerCamera() {
  if (typeof Html5Qrcode === "undefined") {
    afficherMessage("Bibliothèque de scan non chargée (connexion Internet ?)", "erreur");
    return;
  }
  if (!lecteurQr) {
    lecteurQr = new Html5Qrcode("lecteur-qr");
  }

  $("btn-camera").disabled = true;
  try {
    await lecteurQr.start(
      { facingMode: "environment" },          // caméra arrière du téléphone
      { fps: 10, qrbox: { width: 240, height: 240 } },
      quandQrCodeLu,                          // fonction appelée à chaque QR code lu
      function () { }                         // erreurs de lecture image par image : ignorées
    );
    cameraActive = true;
    scanEnPause = false;
    $("resultat-scan").innerHTML = "";
  } catch (erreur) {
    console.error(erreur);
    afficherMessage("Caméra inaccessible : autorisez-la et utilisez l'adresse en https://", "erreur");
  }
  $("btn-camera").disabled = false;
  majBoutonCamera();
}

async function arreterCamera() {
  if (lecteurQr && cameraActive) {
    try {
      await lecteurQr.stop();
    } catch (erreur) {
      console.error(erreur);
    }
  }
  cameraActive = false;
  majBoutonCamera();
}

/**
 * Appelée par html5-qrcode quand un QR code est détecté.
 */
function quandQrCodeLu(texteLu) {
  if (scanEnPause) {
    return;                // une fiche est déjà affichée : on ignore
  }
  scanEnPause = true;
  vibrer(80);
  afficherFicheScan(normaliserCode(texteLu));
}

/**
 * Nettoie le texte lu dans le QR code avant de chercher l'article :
 * on enlève les espaces et on met en MAJUSCULES (ex : " m-ecri-tu-001 " -> "M-ECRI-TU-001").
 * Le QR code ne contient QUE l'identifiant : toutes les autres infos
 * (usage, statut...) sont retrouvées dans le stock grâce à lui.
 */
function normaliserCode(texteLu) {
  return String(texteLu).replace(/\s+/g, "").toUpperCase();
}

/**
 * Permet de scanner l'article suivant.
 */
function reprendreScan() {
  scanEnPause = false;
  $("resultat-scan").innerHTML = "";
  if (!cameraActive) {
    demarrerCamera();
  }
}

/**
 * Affiche la fiche correspondant au code scanné, avec les 3 cas possibles :
 *   A) code inconnu         -> erreur
 *   B) article EN_STOCK      -> gros bouton "Valider la SORTIE (Don)"
 *   C) article déjà DONNE    -> alerte + bouton "Remettre en stock"
 *   D) article SUPPRIME      -> alerte + bouton "Remettre en stock"
 */
function afficherFicheScan(code) {
  const zone = $("resultat-scan");
  const article = trouverArticle(code);
  let html = "";

  if (!article) {
    // Cas A : QR code inconnu
    html = '<div class="carte fiche fiche-erreur">'
      + '<p class="fiche-titre">❌ QR code inconnu</p>'
      + "<p>Le code lu ne correspond à aucun article de la boutique :</p>"
      + '<p class="fiche-id">' + echapperHtml(code) + "</p>"
      + '<button type="button" class="btn btn-secondaire btn-geant" data-action="reprendre">🔄 Scanner un autre article</button>'
      + "</div>";
    vibrer([80, 60, 80]);
  } else if (article.statut === STATUT_EN_STOCK) {
    // Cas B : article disponible -> on propose le don
    html = '<div class="carte fiche">'
      + '<p class="fiche-titre">👕 Article trouvé</p>'
      + htmlDetailsArticle(article)
      + '<button type="button" class="btn btn-succes btn-geant" data-action="donner">✅ Valider la SORTIE (Don)</button>'
      + '<button type="button" class="btn btn-secondaire btn-geant" data-action="reprendre">Annuler</button>'
      + "</div>";
  } else if (article.statut === STATUT_SUPPRIME) {
    // Cas D : article supprimé à la main (onglet Stock)
    html = '<div class="carte fiche fiche-alerte">'
      + '<p class="fiche-titre">⚠️ Article supprimé du stock</p>'
      + "<p>Cet article a été <strong>supprimé à la main</strong>. S'il est finalement disponible, remettez-le en stock.</p>"
      + htmlDetailsArticle(article)
      + '<button type="button" class="btn btn-alerte btn-geant" data-action="retour">↩️ Remettre en stock</button>'
      + '<button type="button" class="btn btn-secondaire btn-geant" data-action="reprendre">🔄 Scanner un autre article</button>'
      + "</div>";
  } else {
    // Cas C : article déjà donné
    html = '<div class="carte fiche fiche-alerte">'
      + '<p class="fiche-titre">⚠️ Article déjà donné</p>'
      + "<p>Cet article est marqué <strong>DONNÉ</strong>. S'il revient à la boutique, remettez-le en stock.</p>"
      + htmlDetailsArticle(article)
      + '<button type="button" class="btn btn-alerte btn-geant" data-action="retour">↩️ Remettre en stock (retour)</button>'
      + '<button type="button" class="btn btn-secondaire btn-geant" data-action="reprendre">🔄 Scanner un autre article</button>'
      + "</div>";
  }

  zone.innerHTML = html;
  zone.dataset.code = code;    // on retient le code pour les boutons de la fiche
  zone.scrollIntoView({ behavior: "smooth", block: "start" });
}

/**
 * Gère les clics sur les boutons de la fiche de scan.
 * (Un seul écouteur sur la zone : c'est la "délégation d'événements".)
 */
async function clicFicheScan(evenement) {
  const bouton = evenement.target.closest("button[data-action]");
  if (!bouton) {
    return;
  }
  const code = $("resultat-scan").dataset.code;
  const action = bouton.dataset.action;

  // On désactive le bouton pendant l'enregistrement : pas de double appui
  bouton.disabled = true;
  if (action === "donner") {
    if (await donnerArticle(code)) {
      afficherMessage("🎁 Don enregistré : " + code, "succes");
      afficherConfirmationScan("✅ Sortie enregistrée", code);
    }
  } else if (action === "retour") {
    if (await remettreEnStock(code)) {
      afficherMessage("↩️ Article remis en stock : " + code, "succes");
      afficherConfirmationScan("↩️ Retour en stock enregistré", code);
    }
  } else if (action === "reprendre") {
    reprendreScan();
  }
  bouton.disabled = false;
}

function afficherConfirmationScan(titre, code) {
  $("resultat-scan").innerHTML = '<div class="carte fiche fiche-succes">'
    + '<p class="fiche-titre">' + echapperHtml(titre) + "</p>"
    + '<p class="fiche-id">' + echapperHtml(code) + "</p>"
    + '<button type="button" class="btn btn-principal btn-geant" data-action="reprendre">📷 Scanner l\'article suivant</button>'
    + "</div>";
}


/* ============================================================
   7. ONGLET 2 : AJOUT D'ARTICLE ET ÉTIQUETTES
   ============================================================ */

// Identifiants des articles cochés pour l'impression (un "Set" = ensemble sans doublon)
const etiquettesSelectionnees = new Set();

async function soumettreFormulaireAjout(evenement) {
  evenement.preventDefault();   // empêche le rechargement de la page

  const codeFamille = $("champ-famille").value;
  const codeCategorie = $("champ-categorie").value;
  const taille = $("champ-taille").value;
  const usage = $("champ-usage").value;
  const quantite = parseInt($("champ-quantite").value, 10) || 1;

  if (!codeFamille || !codeCategorie || !taille || !usage) {
    afficherMessage("Merci de remplir tous les champs.", "alerte");
    return;
  }

  if (!verifierConnexionInternet()) {
    return;
  }

  // Création du ou des articles (bouton désactivé pendant l'enregistrement)
  const boutonValider = $("form-ajout").querySelector("button[type=submit]");
  boutonValider.disabled = true;
  const nouveaux = await ajouterArticles(codeFamille, codeCategorie, taille, usage, quantite);
  boutonValider.disabled = false;
  if (!nouveaux) {
    return;                    // échec : le message d'erreur est déjà affiché
  }
  nouveaux.forEach(function (article) {
    etiquettesSelectionnees.add(article.id_unique);   // coché d'office pour l'impression
  });

  // Affichage des QR codes créés
  const zone = $("resultat-ajout");
  zone.innerHTML = '<div class="carte fiche fiche-succes">'
    + '<p class="fiche-titre">✅ ' + nouveaux.length + " article(s) ajouté(s) au stock</p>"
    + '<div class="grille-qr"></div>'
    + '<button type="button" class="btn btn-principal btn-geant" id="btn-imprimer-nouveaux">🖨️ Imprimer l\'étiquette</button>'
    + "</div>";
  const grille = zone.querySelector(".grille-qr");

  // Bouton "Imprimer l'étiquette" : imprime tout de suite les étiquettes des articles créés
  const idsNouveaux = nouveaux.map(function (a) { return a.id_unique; });
  if (idsNouveaux.length > 1) {
    $("btn-imprimer-nouveaux").textContent = "🖨️ Imprimer les " + idsNouveaux.length + " étiquettes";
  }
  $("btn-imprimer-nouveaux").addEventListener("click", function () {
    imprimerEtiquettes(idsNouveaux);
  });

  nouveaux.forEach(function (article) {
    const bloc = document.createElement("div");
    bloc.className = "qr-ecran";
    const qr = document.createElement("div");
    qr.className = "qr";
    bloc.appendChild(qr);
    const texteId = document.createElement("p");
    texteId.textContent = article.id_unique;
    bloc.appendChild(texteId);
    grille.appendChild(bloc);
    dessinerQrCode(qr, article.id_unique);
  });

  afficherMessage("✅ " + nouveaux.length + " article(s) ajouté(s)", "succes");
  afficherListeEtiquettes();
}

/**
 * Affiche la liste des articles en stock avec une case à cocher pour l'impression.
 */
function afficherListeEtiquettes() {
  const liste = $("liste-etiquettes");
  // les plus récents en premier : on copie le tableau ([...stock]) puis on l'inverse
  const articles = articlesEtiquettesAffiches();

  // on retire de la sélection les articles qui ne sont plus en stock
  etiquettesSelectionnees.forEach(function (id) {
    const article = trouverArticle(id);
    if (!article || article.statut !== STATUT_EN_STOCK) {
      etiquettesSelectionnees.delete(id);
    }
  });

  if (articles.length === 0) {
    liste.innerHTML = $("filtre-etiquettes").value === "a-imprimer"
      ? '<li class="vide">👍 Toutes les étiquettes du stock ont déjà été imprimées.</li>'
      : '<li class="vide">Aucun article à afficher.</li>';
  } else {
    liste.innerHTML = articles.map(function (a) {
      const coche = etiquettesSelectionnees.has(a.id_unique) ? " checked" : "";
      return "<li>"
        + '<label class="element-liste">'
        + '<input type="checkbox" value="' + echapperHtml(a.id_unique) + '"' + coche + ">"
        + '<span class="element-infos">'
        + '<span class="fiche-id">' + echapperHtml(a.id_unique) + "</span><br>"
        + '<span class="element-details">' + echapperHtml(a.categorie) + " · " + echapperHtml(a.taille)
        + " · " + echapperHtml(a.usage) + "</span><br>"
        + pastilleEtiquette(a)
        + "</span>"
        + "</label>"
        + "</li>";
    }).join("");
  }
  majCompteurEtiquettes();
}

/**
 * Les articles EN STOCK à montrer dans la liste, selon le choix "Afficher" :
 *  - "a-imprimer" : étiquette jamais imprimée (choix par défaut)
 *  - "imprimees"  : étiquette déjà imprimée (pour en réimprimer une)
 *  - "toutes"     : tous les articles en stock
 * Les plus récents en premier.
 */
function articlesEtiquettesAffiches() {
  const filtre = $("filtre-etiquettes").value;
  // on copie le tableau ([...stock]) puis on l'inverse
  return [...stock].reverse().filter(function (a) {
    if (a.statut !== STATUT_EN_STOCK) {
      return false;
    }
    if (filtre === "a-imprimer") {
      return !a.etiquette_imprimee;
    }
    if (filtre === "imprimees") {
      return Boolean(a.etiquette_imprimee);
    }
    return true;
  });
}

/**
 * Petite pastille : étiquette jamais imprimée, ou date de la dernière impression.
 */
function pastilleEtiquette(article) {
  if (article.etiquette_imprimee) {
    return '<span class="badge badge-imprimee">🖨️ imprimée le ' + echapperHtml(formaterDate(article.etiquette_imprimee)) + "</span>";
  }
  return '<span class="badge badge-a-imprimer">🆕 à imprimer</span>';
}

function majCompteurEtiquettes() {
  const nb = etiquettesSelectionnees.size;
  // On compte aussi les cases déjà utilisées de la planche entamée
  const pages = Math.ceil((nb + lireCaseDepart() - 1) / ETIQUETTES_PAR_PAGE);
  $("compteur-etiquettes").textContent = nb === 0
    ? "0 étiquette sélectionnée"
    : nb + " étiquette(s) sélectionnée(s) → " + pages + " planche(s) A4";
}

function clicCaseEtiquette(evenement) {
  const caseACocher = evenement.target;
  if (caseACocher.type !== "checkbox") {
    return;
  }
  if (caseACocher.checked) {
    etiquettesSelectionnees.add(caseACocher.value);
  } else {
    etiquettesSelectionnees.delete(caseACocher.value);
  }
  majCompteurEtiquettes();
}

/**
 * "Tout cocher" coche uniquement les articles AFFICHÉS
 * (par défaut : ceux dont l'étiquette n'a jamais été imprimée).
 */
function cocherToutesEtiquettes(cocher) {
  etiquettesSelectionnees.clear();
  if (cocher) {
    articlesEtiquettesAffiches().forEach(function (a) {
      etiquettesSelectionnees.add(a.id_unique);
    });
  }
  afficherListeEtiquettes();
}

/**
 * Bouton "Noter comme déjà imprimées" : pour les étiquettes imprimées
 * AVANT cette fonction (ou si on a répondu "Annuler" par erreur).
 */
async function noterCocheesCommeImprimees() {
  const ids = [...etiquettesSelectionnees];
  if (ids.length === 0) {
    afficherMessage("Cochez d'abord les articles dont l'étiquette est déjà imprimée.", "alerte");
    return;
  }
  if (!confirm("Noter " + ids.length + " étiquette(s) comme déjà imprimée(s) ?\n\n"
    + "Elles ne seront plus proposées dans « À imprimer ».")) {
    return;
  }
  if (await marquerEtiquettesImprimees(ids)) {
    etiquettesSelectionnees.clear();
    afficherListeEtiquettes();
    afficherMessage("✅ " + ids.length + " étiquette(s) notée(s) comme imprimée(s).", "succes");
  }
}

/**
 * Après la fenêtre d'impression : on demande si les étiquettes sont bien
 * sorties. Si oui, on les note comme imprimées (avec la date du jour).
 * On demande, car le navigateur ne dit pas si on a cliqué sur
 * "Imprimer" ou sur "Annuler".
 * @param {string[]} ids - les articles qui étaient sur les planches
 */
async function demanderSiEtiquettesImprimees(ids) {
  if (ids.length === 0) {
    return;
  }
  const ok = confirm("Les " + ids.length + " étiquette(s) sont-elles bien sorties de l'imprimante ?\n\n"
    + "OK : elles seront notées « imprimées » et ne seront plus proposées.\n"
    + "Annuler : rien n'est noté (par exemple si c'était un essai sur papier normal).");
  if (!ok) {
    return;
  }
  if (await marquerEtiquettesImprimees(ids)) {
    ids.forEach(function (id) {
      etiquettesSelectionnees.delete(id);    // on décoche ce qui vient d'être imprimé
    });
    afficherListeEtiquettes();
    afficherMessage("✅ " + ids.length + " étiquette(s) notée(s) comme imprimée(s).", "succes");
  }
}

/**
 * Bouton "Imprimer une planche" : imprime les articles cochés dans la liste.
 */
function imprimerPlanche() {
  // On garde l'ordre d'affichage de la liste (les plus récents d'abord)
  const ids = [...stock].reverse()
    .map(function (a) { return a.id_unique; })
    .filter(function (id) { return etiquettesSelectionnees.has(id); });

  if (ids.length === 0) {
    afficherMessage("Cochez au moins un article à imprimer.", "alerte");
    return;
  }
  imprimerEtiquettes(ids);
}

/**
 * Lit la liste déroulante "Commencer à la case n°".
 * Sert à réutiliser une planche déjà entamée : si les 12 premières
 * étiquettes ont été décollées, on choisit la case 13.
 * Les cases sont numérotées de gauche à droite, puis ligne par ligne.
 * @returns {number} le numéro de la case (de 1 à 65)
 */
function lireCaseDepart() {
  const numero = parseInt($("champ-case-depart").value, 10);
  if (isNaN(numero) || numero < 1 || numero > ETIQUETTES_PAR_PAGE) {
    return 1;
  }
  return numero;
}

/* ---------- Correction de l'imprimante (réglage propre à CET appareil) ----------
   Certains pilotes d'imprimante réduisent tout ce qu'on imprime
   (ex. 96 % : option "Ajuster à la zone imprimable").
   Pour compenser, on agrandit la grille d'étiquettes (ex. 104 %)
   et on peut la décaler de quelques millimètres.
   Ce réglage est gardé dans le localStorage : il ne concerne que
   l'ordinateur où il a été fait (une autre imprimante n'a pas
   forcément le même défaut). Il n'est PAS envoyé en ligne. */

const REGLAGE_IMPRIMANTE_PAR_DEFAUT = { echelle: 100, decalageHaut: 0, decalageGauche: 0 };

/**
 * Lit le réglage de l'imprimante de cet appareil.
 * @returns {{echelle: number, decalageHaut: number, decalageGauche: number}}
 */
function chargerReglageImprimante() {
  try {
    const texte = localStorage.getItem(CLE_REGLAGE_IMPRIMANTE);
    if (texte) {
      const reglage = JSON.parse(texte);
      return {
        echelle: Number(reglage.echelle) || 100,
        decalageHaut: Number(reglage.decalageHaut) || 0,
        decalageGauche: Number(reglage.decalageGauche) || 0
      };
    }
  } catch (erreur) {
    console.error(erreur);      // réglage illisible : on garde les valeurs par défaut
  }
  return { ...REGLAGE_IMPRIMANTE_PAR_DEFAUT };
}

/**
 * Enregistre le réglage choisi dans les 3 listes déroulantes.
 */
function enregistrerReglageImprimante() {
  const reglage = {
    echelle: parseFloat($("champ-echelle").value),
    decalageHaut: parseFloat($("champ-decalage-haut").value),
    decalageGauche: parseFloat($("champ-decalage-gauche").value)
  };
  localStorage.setItem(CLE_REGLAGE_IMPRIMANTE, JSON.stringify(reglage));
  afficherMessage("Réglage de l'imprimante enregistré sur cet appareil.", "succes");
}

/**
 * Transmet le réglage à la feuille de style (variables CSS de la partie 15).
 * @param {HTMLElement} zone - la zone d'impression
 */
function appliquerReglageImprimante(zone) {
  const reglage = chargerReglageImprimante();
  zone.style.setProperty("--echelle", String(reglage.echelle / 100));   // 104 → 1.04
  zone.style.setProperty("--decalage-haut", reglage.decalageHaut + "mm");
  zone.style.setProperty("--decalage-gauche", reglage.decalageGauche + "mm");
}

/**
 * Remplit les 3 listes déroulantes du réglage de l'imprimante
 * et sélectionne les valeurs enregistrées sur cet appareil.
 */
function remplirReglageImprimante() {
  // Échelle : de 95 % à 106 %, par pas de 0,5 %
  const echelles = [];
  for (let valeur = 95; valeur <= 106; valeur += 0.5) {
    const texte = String(valeur).replace(".", ",") + " %" + (valeur === 100 ? " (aucune correction)" : "");
    echelles.push({ valeur: String(valeur), texte: texte });
  }
  // Décalages : de −8 mm à +8 mm, par pas de 0,5 mm
  const decalages = [];
  for (let valeur = -8; valeur <= 8; valeur += 0.5) {
    const signe = valeur > 0 ? "+" : "";
    decalages.push({ valeur: String(valeur), texte: signe + String(valeur).replace(".", ",") + " mm" });
  }
  remplirSelect($("champ-echelle"), echelles);
  remplirSelect($("champ-decalage-haut"), decalages);
  remplirSelect($("champ-decalage-gauche"), decalages);

  const reglage = chargerReglageImprimante();
  $("champ-echelle").value = String(reglage.echelle);
  $("champ-decalage-haut").value = String(reglage.decalageHaut);
  $("champ-decalage-gauche").value = String(reglage.decalageGauche);
}

/**
 * Prépare les planches A4 (65 étiquettes par page) puis lance l'impression.
 * Utilisée par la planche (articles cochés), par le bouton affiché après
 * l'ajout d'un article et par le bouton "Étiquette" de l'onglet Stock.
 * Chaque étiquette contient : le QR code (= l'identifiant seul),
 * l'identifiant en clair, la taille et la catégorie.
 * Les premières cases de la 1re planche peuvent être laissées vides
 * (voir lireCaseDepart) pour finir une planche déjà entamée.
 * @param {string[]} ids - les identifiants des articles à imprimer
 */
function imprimerEtiquettes(ids) {
  const zone = $("zone-impression");
  zone.innerHTML = "";
  appliquerReglageImprimante(zone);   // correction propre à l'imprimante de cet appareil

  // On ajoute des cases vides AVANT les étiquettes :
  // case de départ 13 → 12 cases vides (déjà utilisées sur la planche).
  const caseDepart = lireCaseDepart();
  const cases = [];
  for (let i = 1; i < caseDepart; i++) {
    cases.push(null);          // null = case vide, rien n'est imprimé
  }
  ids.forEach(function (id) {
    cases.push(id);
  });

  // On découpe la liste en paquets de 65 : un paquet = une planche A4
  for (let debut = 0; debut < cases.length; debut += ETIQUETTES_PAR_PAGE) {
    const page = document.createElement("div");
    page.className = "page-a4";

    cases.slice(debut, debut + ETIQUETTES_PAR_PAGE).forEach(function (id) {
      const etiquette = document.createElement("div");
      etiquette.className = "etiquette";
      page.appendChild(etiquette);

      const article = id === null ? undefined : trouverArticle(id);
      if (!article) {
        etiquette.classList.add("etiquette-vide");   // case laissée blanche
        return;
      }

      // À gauche : le QR code
      const qr = document.createElement("div");
      qr.className = "qr";
      etiquette.appendChild(qr);

      // À droite : l'identifiant et la taille, écrits en clair
      const textes = document.createElement("div");
      textes.className = "etiquette-textes";

      const texteId = document.createElement("p");
      texteId.className = "etiquette-id";
      texteId.textContent = article.id_unique;
      textes.appendChild(texteId);

      const texteTaille = document.createElement("p");
      texteTaille.className = "etiquette-taille";
      texteTaille.textContent = "T. " + article.taille + " · " + article.categorie;
      textes.appendChild(texteTaille);

      etiquette.appendChild(textes);
      dessinerQrCode(qr, article.id_unique);
    });

    zone.appendChild(page);
  }

  // On propose la case de départ de la PROCHAINE impression :
  // la première case restée libre sur la dernière planche.
  const casesUtilisees = cases.length % ETIQUETTES_PAR_PAGE;
  const prochaineCase = casesUtilisees === 0 ? 1 : casesUtilisees + 1;
  $("champ-case-depart").value = String(prochaineCase);
  afficherMessage("Impression lancée. Sur cette planche, la prochaine case libre est la n° "
    + prochaineCase + " (déjà choisie pour la prochaine fois).", "succes");

  // Les articles réellement mis sur les planches (sans les cases vides)
  const idsImprimes = ids.filter(function (id) { return trouverArticle(id); });

  // "afterprint" : le navigateur prévient quand la fenêtre d'impression se ferme.
  // { once: true } : on n'écoute qu'une seule fois.
  window.addEventListener("afterprint", function () {
    // petit délai : on laisse la fenêtre d'impression disparaître complètement
    setTimeout(function () { demanderSiEtiquettesImprimees(idsImprimes); }, 300);
  }, { once: true });

  // Petit délai : on laisse le temps aux images des QR codes de s'afficher
  setTimeout(function () {
    window.print();
  }, 400);
}


/* ============================================================
   8. ONGLET 3 : STOCK ACTUEL
   ============================================================ */

function afficherStock() {
  const filtreCategorie = $("filtre-categorie").value;
  const filtreTaille = $("filtre-taille").value;
  const filtreUsage = $("filtre-usage").value;

  // On garde uniquement les articles EN_STOCK qui correspondent aux filtres
  // (un filtre vide "" signifie "Tous")
  const articles = [...stock].reverse().filter(function (a) {
    return a.statut === STATUT_EN_STOCK
      && (filtreCategorie === "" || a.categorie === filtreCategorie)
      && (filtreTaille === "" || a.taille === filtreTaille)
      && (filtreUsage === "" || a.usage === filtreUsage);
  });

  $("compteur-stock").textContent = articles.length + " article(s) disponible(s)";

  const liste = $("liste-stock");
  if (articles.length === 0) {
    liste.innerHTML = '<li class="vide">Aucun article ne correspond à ces critères.</li>';
    return;
  }

  liste.innerHTML = articles.map(function (a) {
    return '<li class="element-liste">'
      + '<div class="element-infos">'
      + '<span class="fiche-id">' + echapperHtml(a.id_unique) + "</span><br>"
      + '<span class="element-details">'
      + echapperHtml(a.famille) + " · " + echapperHtml(a.categorie) + " · Taille " + echapperHtml(a.taille)
      + "<br>" + echapperHtml(a.usage) + " · entré le " + echapperHtml(formaterDate(a.date_entree))
      + "</span>"
      + "</div>"
      + '<div class="element-boutons">'
      + '<button type="button" class="btn btn-secondaire" data-etiquette="' + echapperHtml(a.id_unique) + '">🖨️ Imprimer l\'étiquette</button>'
      + '<button type="button" class="btn btn-succes" data-id="' + echapperHtml(a.id_unique) + '">🎁 Marquer comme donné</button>'
      + '<button type="button" class="btn btn-danger" data-supprimer="' + echapperHtml(a.id_unique) + '">🗑️ Supprimer</button>'
      + "</div>"
      + "</li>";
  }).join("");
}

/**
 * Gère les clics sur les boutons de la liste du stock :
 *  - "Imprimer l'étiquette"
 *  - "Supprimer" (retrait à la main, sans scan)
 *  - "Marquer comme donné" (bouton de secours si la caméra n'est pas utilisée)
 */
async function clicListeStock(evenement) {
  // Bouton "Imprimer l'étiquette" (étiquette perdue, abîmée ou jamais imprimée)
  const boutonEtiquette = evenement.target.closest("button[data-etiquette]");
  if (boutonEtiquette) {
    imprimerEtiquettes([boutonEtiquette.dataset.etiquette]);
    return;
  }

  // Bouton "Supprimer" : on demande TOUJOURS une confirmation avant
  const boutonSupprimer = evenement.target.closest("button[data-supprimer]");
  if (boutonSupprimer) {
    const idSuppr = boutonSupprimer.dataset.supprimer;
    const ok = confirm("Supprimer l'article " + idSuppr + " du stock ?\n\n"
      + "À utiliser pour un article abîmé, perdu ou saisi par erreur.\n"
      + "Ce ne sera PAS compté comme un don.");
    if (!ok) {
      return;
    }
    if (await supprimerArticle(idSuppr)) {
      afficherMessage("🗑️ Article supprimé du stock : " + idSuppr, "succes");
      rafraichirTout();
    }
    return;
  }

  const bouton = evenement.target.closest("button[data-id]");
  if (!bouton) {
    return;
  }
  const id = bouton.dataset.id;
  if (!confirm("Confirmer le don de l'article " + id + " ?")) {
    return;
  }
  if (await donnerArticle(id)) {
    afficherMessage("🎁 Don enregistré : " + id, "succes");
    rafraichirTout();
  }
}


/* ============================================================
   9. ONGLET 4 : HISTORIQUE, BILANS ET EXPORTS
   ============================================================ */

/**
 * Remplit le sélecteur d'années scolaires :
 * "Toutes", puis chaque année de 2026-2027 jusqu'à l'année suivante,
 * plus les éventuelles années présentes dans une sauvegarde restaurée.
 */
function remplirSelectAnnees() {
  const select = $("select-annee");
  const valeurAvant = select.value;
  const annees = new Set();

  const anneeCourante = parseInt(calculerAnneeScolaire(new Date()).slice(0, 4), 10);
  for (let a = PREMIERE_ANNEE_SCOLAIRE; a <= anneeCourante + 1; a++) {
    annees.add(a + "-" + (a + 1));
  }
  historique.forEach(function (m) {
    annees.add(m.annee_scolaire);
  });

  const options = [...annees].sort().map(function (a) {
    return { valeur: a, texte: a };
  });
  remplirSelect(select, options, "Toutes");

  // Au tout premier affichage on sélectionne l'année en cours,
  // ensuite on garde le choix de l'utilisateur
  if (select.dataset.initialise) {
    select.value = valeurAvant;
  } else {
    select.value = calculerAnneeScolaire(new Date());
    select.dataset.initialise = "oui";
  }
}

/**
 * Renvoie les mouvements de l'année choisie (ou tous si "Toutes").
 */
function mouvementsFiltres() {
  const annee = $("select-annee").value;
  return historique.filter(function (m) {
    return annee === "" || m.annee_scolaire === annee;
  });
}

/**
 * Compte les dons (sorties) par catégorie et par usage.
 * Utilisé par le tableau de l'onglet Bilans ET par l'export CSV du bilan.
 * @param {Array} mouvements - les mouvements de la période choisie
 * @returns {Array} une ligne { categorie, pfmp, quotidien, total } par catégorie
 */
function calculerBilan(mouvements) {
  return CATEGORIES.map(function (cat) {
    const sorties = mouvements.filter(function (m) {
      return m.type_mvt === MVT_SORTIE && m.categorie === cat.libelle;
    });
    return {
      categorie: cat.libelle,
      pfmp: sorties.filter(function (m) { return m.usage === USAGES[0]; }).length,
      quotidien: sorties.filter(function (m) { return m.usage === USAGES[1]; }).length,
      total: sorties.length
    };
  });
}

/**
 * Liste des tailles dans l'ordre du formulaire (XS, S, M... puis 34, 35...).
 * Sert à afficher les tailles en stock dans le bon ordre.
 */
function ordreDesTailles() {
  let liste = [];
  Object.keys(TAILLES).forEach(function (groupe) {
    liste = liste.concat(TAILLES[groupe]);
  });
  return liste;
}

/**
 * Calcule le STOCK détaillé par catégorie.
 *  - entrées, dons, retirés : comptés dans les mouvements de la période choisie
 *  - en stock (PFMP / Quotidien / Total) et tailles : photo d'AUJOURD'HUI
 * Utilisé par le tableau « Stock par catégorie » ET par son export CSV.
 * @param {Array} mouvements - les mouvements de la période choisie
 * @returns {Array} une ligne par catégorie
 */
function calculerStockParCategorie(mouvements) {
  // Les catégories de la liste officielle...
  const libelles = CATEGORIES.map(function (c) { return c.libelle; });
  // ...plus d'éventuelles anciennes catégories encore présentes dans le stock
  // (par exemple si un nom de catégorie a été modifié), pour ne rien oublier
  stock.concat(mouvements).forEach(function (x) {
    if (x.categorie && !libelles.includes(x.categorie)) {
      libelles.push(x.categorie);
    }
  });

  const tailles = ordreDesTailles();

  return libelles.map(function (libelle) {
    // Mouvements de cette catégorie pendant la période
    const mvts = mouvements.filter(function (m) { return m.categorie === libelle; });
    const compter = function (type) {
      return mvts.filter(function (m) { return m.type_mvt === type; }).length;
    };

    // Articles de cette catégorie présents en stock aujourd'hui
    const enStock = stock.filter(function (a) {
      return a.categorie === libelle && a.statut === STATUT_EN_STOCK;
    });

    // Nombre d'articles par taille, ex : { "M": 3, "L": 2 }
    const parTaille = {};
    enStock.forEach(function (a) {
      parTaille[a.taille] = (parTaille[a.taille] || 0) + 1;
    });
    // On range les tailles dans l'ordre du formulaire (les inconnues à la fin)
    const taillesTriees = Object.keys(parTaille).sort(function (t1, t2) {
      const i1 = tailles.indexOf(t1) === -1 ? 999 : tailles.indexOf(t1);
      const i2 = tailles.indexOf(t2) === -1 ? 999 : tailles.indexOf(t2);
      return i1 - i2;
    });
    const texteTailles = taillesTriees.map(function (t) {
      return t + " ×" + parTaille[t];
    }).join(", ");

    return {
      categorie: libelle,
      entrees: compter(MVT_ENTREE),
      dons: compter(MVT_SORTIE),
      retires: compter(MVT_SUPPRESSION),
      stockPfmp: enStock.filter(function (a) { return a.usage === USAGES[0]; }).length,
      stockQuotidien: enStock.filter(function (a) { return a.usage === USAGES[1]; }).length,
      stockTotal: enStock.length,
      tailles: texteTailles
    };
  });
}

/**
 * Additionne une colonne d'un tableau de lignes (pour la ligne TOTAL).
 */
function sommeColonne(lignes, champ) {
  return lignes.reduce(function (total, ligne) { return total + ligne[champ]; }, 0);
}

function afficherHistorique() {
  remplirSelectAnnees();
  const mouvements = mouvementsFiltres();

  // --- Les 3 compteurs clés ---
  const nbEntrees = mouvements.filter(function (m) { return m.type_mvt === MVT_ENTREE; }).length;
  const nbSorties = mouvements.filter(function (m) { return m.type_mvt === MVT_SORTIE; }).length;
  // Le stock disponible est une photo d'AUJOURD'HUI (il ne dépend pas de l'année choisie)
  const nbStock = stock.filter(function (a) { return a.statut === STATUT_EN_STOCK; }).length;

  $("total-entrees").textContent = nbEntrees;
  $("total-sorties").textContent = nbSorties;
  $("total-stock").textContent = nbStock;

  // --- Bilan des dons par catégorie et par usage ---
  const lignesBilan = calculerBilan(mouvements).map(function (ligne) {
    return "<tr><td>" + echapperHtml(ligne.categorie) + "</td><td>" + ligne.pfmp + "</td><td>" + ligne.quotidien
      + "</td><td><strong>" + ligne.total + "</strong></td></tr>";
  });
  $("tableau-bilan").innerHTML = lignesBilan.join("");

  // --- Stock détaillé par catégorie ---
  const lignesStock = calculerStockParCategorie(mouvements);
  const htmlStock = lignesStock.map(function (ligne) {
    return "<tr>"
      + "<td>" + echapperHtml(ligne.categorie) + "</td>"
      + "<td>" + ligne.entrees + "</td>"
      + "<td>" + ligne.dons + "</td>"
      + "<td>" + ligne.retires + "</td>"
      + "<td>" + ligne.stockPfmp + "</td>"
      + "<td>" + ligne.stockQuotidien + "</td>"
      + "<td><strong>" + ligne.stockTotal + "</strong></td>"
      + '<td class="cellule-tailles">' + echapperHtml(ligne.tailles || "—") + "</td>"
      + "</tr>";
  });
  // Ligne TOTAL en bas du tableau
  htmlStock.push('<tr class="ligne-total">'
    + "<td>TOTAL</td>"
    + "<td>" + sommeColonne(lignesStock, "entrees") + "</td>"
    + "<td>" + sommeColonne(lignesStock, "dons") + "</td>"
    + "<td>" + sommeColonne(lignesStock, "retires") + "</td>"
    + "<td>" + sommeColonne(lignesStock, "stockPfmp") + "</td>"
    + "<td>" + sommeColonne(lignesStock, "stockQuotidien") + "</td>"
    + "<td>" + sommeColonne(lignesStock, "stockTotal") + "</td>"
    + "<td></td>"
    + "</tr>");
  $("tableau-stock-categories").innerHTML = htmlStock.join("");

  // --- Journal des mouvements (le plus récent en haut) ---
  const corps = $("tableau-journal");
  if (mouvements.length === 0) {
    corps.innerHTML = '<tr><td colspan="6" class="vide">Aucun mouvement pour cette période.</td></tr>';
    return;
  }
  corps.innerHTML = [...mouvements].reverse().map(function (m) {
    let badge = '<span class="badge badge-entree">ENTRÉE</span>';
    if (m.type_mvt === MVT_SORTIE) {
      badge = '<span class="badge badge-sortie">SORTIE</span>';
    } else if (m.type_mvt === MVT_SUPPRESSION) {
      badge = '<span class="badge badge-supprime">SUPPRIMÉ</span>';
    }
    return "<tr>"
      + "<td>" + echapperHtml(formaterDateHeure(m.horodatage)) + "</td>"
      + "<td>" + badge + "</td>"
      + "<td>" + echapperHtml(m.id_unique) + "</td>"
      + "<td>" + echapperHtml(m.categorie) + "</td>"
      + "<td>" + echapperHtml(m.taille) + "</td>"
      + "<td>" + echapperHtml(m.usage) + "</td>"
      + "</tr>";
  }).join("");
}

/**
 * Déclenche le téléchargement d'un fichier créé dans le navigateur.
 */
function telechargerFichier(nomFichier, contenu, typeMime) {
  const blob = new Blob([contenu], { type: typeMime });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  URL.revokeObjectURL(url);
}

/**
 * Prépare une valeur pour une cellule CSV :
 *  - entoure de guillemets si elle contient ; " ou un retour à la ligne
 *  - SÉCURITÉ : ajoute une apostrophe devant = + - @ pour qu'Excel ou Calc
 *    ne l'exécute pas comme une formule ("injection CSV")
 */
function celluleCsv(valeur) {
  let texte = String(valeur === undefined || valeur === null ? "" : valeur);
  if (/^[=+\-@]/.test(texte)) {
    texte = "'" + texte;
  }
  if (/[";\r\n]/.test(texte)) {
    texte = '"' + texte.replace(/"/g, '""') + '"';
  }
  return texte;
}

/**
 * Export CSV du journal (année sélectionnée).
 * - Encodage UTF-8 AVEC BOM (﻿) : Excel affiche correctement les accents
 * - Séparateur ";" : format attendu par LibreOffice Calc / Excel en français
 */
function exporterCsv() {
  const mouvements = mouvementsFiltres();
  if (mouvements.length === 0) {
    afficherMessage("Aucun mouvement à exporter pour cette période.", "alerte");
    return;
  }

  const entetes = ["id_mvt", "date_heure", "type_mvt", "id_unique", "categorie", "taille", "usage", "annee_scolaire"];
  const lignes = [entetes.join(";")];

  mouvements.forEach(function (m) {
    // date au format "2026-11-20 09:48:31", reconnu automatiquement par les tableurs
    const d = new Date(m.horodatage);
    const dateHeure = isNaN(d) ? m.horodatage
      : dateIso(d) + " " + deuxChiffres(d.getHours()) + ":" + deuxChiffres(d.getMinutes()) + ":" + deuxChiffres(d.getSeconds());

    lignes.push([
      m.id_mvt, dateHeure, m.type_mvt, m.id_unique, m.categorie, m.taille, m.usage, m.annee_scolaire
    ].map(celluleCsv).join(";"));
  });

  const contenu = "﻿" + lignes.join("\r\n");
  const annee = $("select-annee").value || "toutes-annees";
  telechargerFichier("boutique-solidaire-historique-" + annee + ".csv", contenu, "text/csv;charset=utf-8");
  afficherMessage("📄 Export CSV téléchargé", "succes");
}

/**
 * Export CSV du BILAN : nombre de dons par catégorie (Stage / Quotidien / Total),
 * puis les totaux de la période. C'est le tableau utile pour le rapport E3D.
 */
function exporterBilanCsv() {
  const mouvements = mouvementsFiltres();
  const annee = $("select-annee").value;
  const lignes = [];

  lignes.push(["Bilan Boutique Solidaire", annee ? "Année " + annee : "Toutes les années"].map(celluleCsv).join(";"));
  lignes.push("");
  lignes.push(["Catégorie", "Dons Stage (PFMP)", "Dons Quotidien", "Total dons"].join(";"));

  const bilan = calculerBilan(mouvements);
  bilan.forEach(function (ligne) {
    lignes.push([ligne.categorie, ligne.pfmp, ligne.quotidien, ligne.total].map(celluleCsv).join(";"));
  });

  // Ligne TOTAL (on additionne les colonnes)
  const somme = function (champ) {
    return bilan.reduce(function (total, ligne) { return total + ligne[champ]; }, 0);
  };
  lignes.push(["TOTAL", somme("pfmp"), somme("quotidien"), somme("total")].map(celluleCsv).join(";"));

  // Les compteurs clés, comme en haut de l'onglet Bilans
  const compter = function (type) {
    return mouvements.filter(function (m) { return m.type_mvt === type; }).length;
  };
  lignes.push("");
  lignes.push(["Total entrées", compter(MVT_ENTREE)].map(celluleCsv).join(";"));
  lignes.push(["Total sorties (dons)", compter(MVT_SORTIE)].map(celluleCsv).join(";"));
  lignes.push(["Articles retirés (supprimés)", compter(MVT_SUPPRESSION)].map(celluleCsv).join(";"));
  lignes.push(["Stock disponible aujourd'hui",
    stock.filter(function (a) { return a.statut === STATUT_EN_STOCK; }).length].map(celluleCsv).join(";"));

  const contenu = "﻿" + lignes.join("\r\n");
  telechargerFichier("boutique-solidaire-bilan-" + (annee || "toutes-annees") + ".csv", contenu, "text/csv;charset=utf-8");
  afficherMessage("📊 Bilan CSV téléchargé", "succes");
}

/**
 * Export CSV du STOCK PAR CATÉGORIE (même contenu que le tableau de l'onglet Bilans).
 */
function exporterStockCsv() {
  const mouvements = mouvementsFiltres();
  const annee = $("select-annee").value;
  const lignes = [];

  lignes.push(["Stock par catégorie - Boutique Solidaire",
    annee ? "Année " + annee : "Toutes les années"].map(celluleCsv).join(";"));
  lignes.push(["Entrées, dons et retirés : pour l'année choisie. En stock : aujourd'hui."].map(celluleCsv).join(";"));
  lignes.push("");
  lignes.push(["Catégorie", "Entrées", "Dons", "Retirés",
    "En stock Stage (PFMP)", "En stock Quotidien", "En stock Total", "Tailles en stock"].join(";"));

  const stockCategories = calculerStockParCategorie(mouvements);
  stockCategories.forEach(function (ligne) {
    lignes.push([ligne.categorie, ligne.entrees, ligne.dons, ligne.retires,
      ligne.stockPfmp, ligne.stockQuotidien, ligne.stockTotal, ligne.tailles].map(celluleCsv).join(";"));
  });
  lignes.push(["TOTAL",
    sommeColonne(stockCategories, "entrees"),
    sommeColonne(stockCategories, "dons"),
    sommeColonne(stockCategories, "retires"),
    sommeColonne(stockCategories, "stockPfmp"),
    sommeColonne(stockCategories, "stockQuotidien"),
    sommeColonne(stockCategories, "stockTotal"),
    ""].map(celluleCsv).join(";"));

  const contenu = "\uFEFF" + lignes.join("\r\n");
  telechargerFichier("boutique-solidaire-stock-" + (annee || "toutes-annees") + ".csv", contenu, "text/csv;charset=utf-8");
  afficherMessage("📦 Stock CSV téléchargé", "succes");
}


/* ============================================================
   10. ONGLET 5 : SAUVEGARDES (EXPORTER / IMPORTER)
   Le fichier de sauvegarde (.json) contient TOUT : le stock et
   le journal des mouvements. Les statistiques de l'onglet Bilans
   sont calculées à partir du journal : elles sont donc
   entièrement récupérées lors d'un import.
   (Le code PIN, lui, n'est PAS dans le fichier.)
   ============================================================ */

const JOURS_AVANT_RAPPEL = 7;   // rappel si aucune sauvegarde depuis 7 jours

/**
 * Crée le fichier de sauvegarde et le télécharge.
 * @param {string} [suffixe] - ajouté au nom du fichier (ex. "avant-import")
 */
function telechargerSauvegarde(suffixe) {
  const sauvegarde = {
    application: "Boutique Solidaire - Lycée Claude Chappe",
    version: 1,
    date_sauvegarde: new Date().toISOString(),
    nb_articles: stock.length,
    nb_mouvements: historique.length,
    stock: stock,
    historique: historique
  };
  const contenu = JSON.stringify(sauvegarde, null, 2);   // null, 2 : texte indenté, lisible
  const nom = "boutique-solidaire-sauvegarde-" + dateIso() + (suffixe ? "-" + suffixe : "") + ".json";
  telechargerFichier(nom, contenu, "application/json");

  // On retient la date pour le rappel hebdomadaire
  try {
    localStorage.setItem(CLE_DERNIERE_SAUVEGARDE, new Date().toISOString());
  } catch (erreur) {
    console.error(erreur);
  }
}

function sauvegarderJson() {
  if (stock.length === 0 && historique.length === 0) {
    afficherMessage("Rien à sauvegarder pour l'instant : la base est vide.", "alerte");
    return;
  }
  telechargerSauvegarde();
  afficherInfoSauvegarde();
  afficherMessage("💾 Sauvegarde téléchargée (dossier Téléchargements)", "succes");
}

/**
 * Nombre de jours écoulés depuis la dernière sauvegarde (null si jamais).
 */
function joursDepuisSauvegarde() {
  let texte = null;
  try {
    texte = localStorage.getItem(CLE_DERNIERE_SAUVEGARDE);
  } catch (erreur) {
    console.error(erreur);
  }
  const date = texte ? new Date(texte) : null;
  if (!date || isNaN(date)) {
    return null;
  }
  return Math.floor((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * Affiche la date de la dernière sauvegarde (onglet 5)
 * et le bandeau de rappel en haut de l'écran si besoin.
 */
function afficherInfoSauvegarde() {
  const jours = joursDepuisSauvegarde();
  let texte;
  if (jours === null) {
    texte = "Aucune sauvegarde n'a encore été faite sur cet appareil.";
  } else if (jours === 0) {
    texte = "✅ Dernière sauvegarde : aujourd'hui.";
  } else {
    texte = "Dernière sauvegarde : il y a " + jours + " jour" + (jours > 1 ? "s" : "") + ".";
  }
  $("info-sauvegarde").textContent = texte;

  // Bandeau de rappel : seulement s'il y a des données à protéger
  const baseVide = stock.length === 0 && historique.length === 0;
  const enRetard = jours === null || jours >= JOURS_AVANT_RAPPEL;
  $("rappel-sauvegarde").hidden = baseVide || !enRetard;
  $("rappel-texte").textContent = jours === null
    ? "⚠️ Aucune sauvegarde des données n'a été faite."
    : "⚠️ Pas de sauvegarde depuis " + jours + " jours.";

  afficherBlocEnvoiLocal();
}

/**
 * RGPD : lors d'une restauration, on ne garde QUE les champs autorisés.
 * Si quelqu'un avait ajouté un champ "nom" ou "classe" dans le fichier,
 * il serait ignoré.
 */
// etiquette_imprimee : date de la dernière impression de l'étiquette ("" = jamais imprimée)
const CHAMPS_ARTICLE = ["id_unique", "famille", "categorie", "taille", "usage", "date_entree", "statut", "etiquette_imprimee"];
const CHAMPS_MOUVEMENT = ["id_mvt", "horodatage", "type_mvt", "id_unique", "categorie", "taille", "usage", "annee_scolaire"];

function garderChamps(objet, champsAutorises) {
  const propre = {};
  champsAutorises.forEach(function (champ) {
    propre[champ] = String(objet[champ] === undefined || objet[champ] === null ? "" : objet[champ]);
  });
  return propre;
}

/* ------------------------------------------------------------
   IMPORT EN MODE EN LIGNE : "FUSION"
   La base en ligne est partagée : on n'y remplace et n'y efface
   JAMAIS rien. On AJOUTE seulement les articles et les mouvements
   qui n'y sont pas encore. Un article déjà présent dans la base
   garde son statut actuel (la base est plus récente qu'un fichier).
   Refaire le même import ne crée donc aucun doublon.
   ------------------------------------------------------------ */

// Un identifiant ne doit contenir que des lettres, chiffres, tirets et "_"
// (le caractère "/" est interdit dans un nom de document Firebase)
function identifiantValide(id) {
  return /^[A-Za-z0-9_-]{1,100}$/.test(id);
}

/**
 * Calcule ce qui manque dans la base en ligne.
 * @returns {{articles: object[], mouvements: object[]}}
 */
function elementsAbsentsDeLaBase(articles, mouvements) {
  const idsArticles = new Set(stock.map(function (a) { return a.id_unique; }));
  const idsMouvements = new Set(historique.map(function (m) { return m.id_mvt; }));
  return {
    articles: articles.filter(function (a) {
      return identifiantValide(a.id_unique) && !idsArticles.has(a.id_unique);
    }),
    mouvements: mouvements.filter(function (m) {
      return identifiantValide(m.id_mvt) && !idsMouvements.has(m.id_mvt);
    })
  };
}

/**
 * Ajoute dans la base en ligne les articles et mouvements absents.
 * Les écritures sont regroupées par paquets ("batch") de 400 maximum
 * (Firebase en accepte 500 par paquet).
 * @returns {Promise<object|null>} ce qui a été ajouté, ou null en cas d'échec
 */
async function fusionnerDansLaBase(articles, mouvements) {
  if (!verifierConnexionInternet()) {
    return null;
  }
  // Il faut connaître le contenu RÉEL du serveur pour savoir ce qui manque
  if (!donneesDuServeur.articles || !donneesDuServeur.mouvements) {
    afficherMessage("⏳ La base en ligne n'est pas encore chargée. Réessayez dans quelques secondes.", "alerte");
    return null;
  }

  const absents = elementsAbsentsDeLaBase(articles, mouvements);
  const ecritures = [];
  absents.articles.forEach(function (a) {
    ecritures.push({ ref: refArticle(a.id_unique), donnees: a });
  });
  absents.mouvements.forEach(function (m) {
    ecritures.push({ ref: refMouvement(m.id_mvt), donnees: m });
  });

  try {
    for (let debut = 0; debut < ecritures.length; debut += 400) {
      const paquet = db.batch();
      ecritures.slice(debut, debut + 400).forEach(function (e) {
        paquet.set(e.ref, e.donnees);
      });
      await paquet.commit();
    }
  } catch (erreur) {
    afficherMessage(messageErreurBase(erreur), "erreur");
    return null;
  }
  appliquerLocalement(absents.articles, absents.mouvements);
  return absents;
}

/**
 * Import d'un fichier de sauvegarde en mode en ligne.
 */
async function importerDansLaBase(articles, mouvements, texteDate) {
  const absents = elementsAbsentsDeLaBase(articles, mouvements);
  if (absents.articles.length === 0 && absents.mouvements.length === 0) {
    afficherMessage("✅ Tout le contenu de ce fichier est déjà dans la base en ligne.", "succes");
    return;
  }
  const ok = confirm("Ajouter cette sauvegarde à la base en ligne ?\n\n"
    + "Fichier du " + texteDate + " :\n"
    + articles.length + " article(s) et " + mouvements.length + " mouvement(s).\n\n"
    + "Absents de la base en ligne, donc à ajouter :\n"
    + absents.articles.length + " article(s) et " + absents.mouvements.length + " mouvement(s).\n\n"
    + "Rien ne sera effacé ni remplacé dans la base en ligne.");
  if (!ok) {
    afficherMessage("Import annulé : rien n'a été modifié.", "");
    return;
  }
  const ajoutes = await fusionnerDansLaBase(articles, mouvements);
  if (ajoutes) {
    rafraichirTout();
    afficherMessage("✅ Ajoutés à la base : " + ajoutes.articles.length + " article(s), "
      + ajoutes.mouvements.length + " mouvement(s)", "succes");
  }
}

/**
 * Données restées dans CET appareil (enregistrées avant le passage en ligne).
 */
function donneesDeLAppareil() {
  return {
    articles: chargerTable(CLE_STOCK).map(function (a) { return garderChamps(a, CHAMPS_ARTICLE); }),
    mouvements: chargerTable(CLE_HISTORIQUE).map(function (m) { return garderChamps(m, CHAMPS_MOUVEMENT); })
  };
}

/**
 * Onglet Sauvegarde, mode en ligne : propose d'envoyer dans la base les
 * données de l'appareil qui n'y sont pas encore.
 */
function afficherBlocEnvoiLocal() {
  const bloc = $("bloc-envoi-local");
  if (!MODE_EN_LIGNE || !donneesDuServeur.articles || !donneesDuServeur.mouvements) {
    bloc.hidden = true;
    return;
  }
  const locales = donneesDeLAppareil();
  const absents = elementsAbsentsDeLaBase(locales.articles, locales.mouvements);
  bloc.hidden = absents.articles.length === 0 && absents.mouvements.length === 0;
  $("texte-envoi-local").textContent = "Cet appareil contient des données enregistrées avant le "
    + "passage en ligne : " + locales.articles.length + " article(s) et "
    + locales.mouvements.length + " mouvement(s). Parmi elles, "
    + absents.articles.length + " article(s) et " + absents.mouvements.length
    + " mouvement(s) ne sont pas encore dans la base en ligne.";
}

async function envoyerDonneesLocales() {
  const locales = donneesDeLAppareil();
  const absents = elementsAbsentsDeLaBase(locales.articles, locales.mouvements);
  const ok = confirm("Envoyer dans la base en ligne :\n"
    + absents.articles.length + " article(s) et " + absents.mouvements.length + " mouvement(s) ?\n\n"
    + "Ils seront visibles par toute l'équipe. Rien n'est effacé.");
  if (!ok) {
    return;
  }
  $("btn-envoyer-local").disabled = true;
  const ajoutes = await fusionnerDansLaBase(locales.articles, locales.mouvements);
  $("btn-envoyer-local").disabled = false;
  if (ajoutes) {
    rafraichirTout();
    afficherMessage("✅ Données envoyées : " + ajoutes.articles.length + " article(s), "
      + ajoutes.mouvements.length + " mouvement(s)", "succes");
  }
}

async function restaurerJson(evenement) {
  const fichier = evenement.target.files[0];
  evenement.target.value = "";          // permet de re-choisir le même fichier plus tard
  if (!fichier) {
    return;
  }

  let donnees;
  try {
    const texte = await fichier.text();
    donnees = JSON.parse(texte);

    // Vérifications : le fichier a-t-il la bonne structure ?
    if (!donnees || !Array.isArray(donnees.stock) || !Array.isArray(donnees.historique)) {
      throw new Error("structure invalide");
    }
    const articlesValides = donnees.stock.every(function (a) {
      return a && typeof a.id_unique === "string"
        && [STATUT_EN_STOCK, STATUT_DONNE, STATUT_SUPPRIME].includes(a.statut);
    });
    const mouvementsValides = donnees.historique.every(function (m) {
      return m && typeof m.id_unique === "string"
        && [MVT_ENTREE, MVT_SORTIE, MVT_SUPPRESSION].includes(m.type_mvt);
    });
    if (!articlesValides || !mouvementsValides) {
      throw new Error("contenu invalide");
    }
  } catch (erreur) {
    console.error(erreur);
    afficherMessage("❌ Ce fichier n'est pas une sauvegarde valide. Rien n'a été modifié.", "erreur");
    return;
  }

  // Date de la sauvegarde, pour aider à choisir le bon fichier
  const dateFichier = new Date(donnees.date_sauvegarde);
  const texteDate = isNaN(dateFichier) ? "date inconnue" : formaterDateHeure(donnees.date_sauvegarde);

  // RGPD : on ne garde que les champs autorisés
  const articlesPropres = donnees.stock.map(function (a) { return garderChamps(a, CHAMPS_ARTICLE); });
  const mouvementsPropres = donnees.historique.map(function (m) { return garderChamps(m, CHAMPS_MOUVEMENT); });

  // Mode en ligne : on AJOUTE ce qui manque, sans rien remplacer
  if (MODE_EN_LIGNE) {
    await importerDansLaBase(articlesPropres, mouvementsPropres, texteDate);
    return;
  }

  const ok = confirm("Importer cette sauvegarde ?\n\n"
    + "Fichier du " + texteDate + " :\n"
    + donnees.stock.length + " article(s) et " + donnees.historique.length + " mouvement(s).\n\n"
    + "Sur cet appareil actuellement :\n"
    + stock.length + " article(s) et " + historique.length + " mouvement(s).\n\n"
    + "⚠️ Les données actuelles seront REMPLACÉES par celles du fichier."
    + (stock.length > 0 || historique.length > 0
      ? "\nUne copie de sécurité des données actuelles va d'abord être téléchargée."
      : ""));
  if (!ok) {
    afficherMessage("Import annulé : rien n'a été modifié.", "");
    return;
  }

  // Filet de sécurité : on télécharge les données actuelles AVANT de les remplacer
  if (stock.length > 0 || historique.length > 0) {
    telechargerSauvegarde("avant-import");
  }

  stock = articlesPropres;
  historique = mouvementsPropres;
  enregistrerTout();
  etiquettesSelectionnees.clear();
  rafraichirTout();
  afficherMessage("✅ Sauvegarde importée : " + stock.length + " article(s), "
    + historique.length + " mouvement(s)", "succes");
}


/* ============================================================
   11. CODE PIN À L'OUVERTURE
   ------------------------------------------------------------
   Un code de 4 à 6 chiffres, partagé par l'équipe, est demandé
   à chaque ouverture de l'application.
   ⚠️ C'est une protection contre les ERREURS (un élève qui
   manipule la tablette sans le vouloir), PAS une vraie sécurité :
   le code est enregistré en clair dans le navigateur.
   - Premier lancement : on demande de CHOISIR le code (2 fois).
   - Code oublié : ouvrir l'adresse de l'appli suivie de
     ?reinitialiser-pin  (les données ne sont PAS effacées).
   ============================================================ */

function lirePin() {
  try {
    return localStorage.getItem(CLE_PIN);
  } catch (erreur) {
    return null;
  }
}

function enregistrerPin(code) {
  try {
    localStorage.setItem(CLE_PIN, code);
    return true;
  } catch (erreur) {
    console.error(erreur);
    return false;
  }
}

/**
 * Un code valide = 4 à 6 chiffres, rien d'autre.
 */
function pinValide(code) {
  return /^[0-9]{4,6}$/.test(code);
}

/**
 * Prépare l'écran du code PIN : "créer" (pas encore de code) ou "ouvrir".
 */
function preparerEcranPin() {
  const creation = lirePin() === null;
  $("pin-consigne").textContent = creation
    ? "Bienvenue ! Choisissez le code PIN de l'équipe (4 à 6 chiffres)."
    : "Entrez le code PIN de l'équipe";
  $("label-pin-bis").hidden = !creation;
  $("pin-saisie-bis").hidden = !creation;
  $("pin-saisie-bis").required = creation;
  $("btn-deverrouiller").textContent = creation ? "✅ Enregistrer le code" : "🔓 Ouvrir";
  $("pin-erreur").textContent = "";
  $("pin-saisie").value = "";
  $("pin-saisie-bis").value = "";
  $("pin-saisie").focus();
}

function deverrouiller() {
  document.body.classList.remove("verrouille");
  $("ecran-pin").hidden = true;
  afficherOnglet("onglet-scan");
}

/**
 * Cache l'application et réaffiche l'écran d'accueil (code PIN ou connexion).
 */
function verrouiller() {
  arreterCamera();
  document.body.classList.add("verrouille");
  $("ecran-pin").hidden = false;
}

function soumettreDeverrouillage(evenement) {
  evenement.preventDefault();          // la page ne doit pas se recharger
  const saisie = $("pin-saisie").value.trim();
  const pinEnregistre = lirePin();

  // --- Cas 1 : premier lancement, on crée le code ---
  if (pinEnregistre === null) {
    if (!pinValide(saisie)) {
      $("pin-erreur").textContent = "Le code doit contenir 4 à 6 chiffres.";
      return;
    }
    if (saisie !== $("pin-saisie-bis").value.trim()) {
      $("pin-erreur").textContent = "Les deux codes ne sont pas identiques.";
      return;
    }
    if (!enregistrerPin(saisie)) {
      $("pin-erreur").textContent = "Impossible d'enregistrer le code sur cet appareil.";
      return;
    }
    deverrouiller();
    afficherMessage("🔒 Code PIN enregistré. Communiquez-le à l'équipe.", "succes");
    return;
  }

  // --- Cas 2 : on vérifie le code ---
  if (saisie === pinEnregistre) {
    deverrouiller();
  } else {
    $("pin-erreur").textContent = "Code incorrect. Réessayez.";
    $("pin-saisie").value = "";
    $("pin-saisie").focus();
    vibrer(200);
  }
}

/**
 * Formulaire "Changer le code PIN" (onglet 5).
 */
function soumettreChangementPin(evenement) {
  evenement.preventDefault();
  const actuel = $("pin-actuel").value.trim();
  const nouveau = $("pin-nouveau").value.trim();
  const nouveauBis = $("pin-nouveau-bis").value.trim();

  if (actuel !== lirePin()) {
    afficherMessage("❌ Le code actuel est incorrect.", "erreur");
    return;
  }
  if (!pinValide(nouveau)) {
    afficherMessage("❌ Le nouveau code doit contenir 4 à 6 chiffres.", "erreur");
    return;
  }
  if (nouveau !== nouveauBis) {
    afficherMessage("❌ Les deux nouveaux codes ne sont pas identiques.", "erreur");
    return;
  }
  if (enregistrerPin(nouveau)) {
    $("form-pin").reset();
    afficherMessage("🔑 Code PIN modifié. Prévenez l'équipe !", "succes");
  }
}

/**
 * Code oublié : l'adresse se terminant par ?reinitialiser-pin efface
 * UNIQUEMENT le code PIN (le stock et le journal sont conservés).
 */
function verifierReinitialisationPin() {
  const parametres = new URLSearchParams(window.location.search);
  if (!parametres.has("reinitialiser-pin")) {
    return;
  }
  // On retire le paramètre de l'adresse pour ne pas recommencer au prochain rechargement
  history.replaceState(null, "", window.location.pathname);
  if (lirePin() !== null
      && confirm("Effacer le code PIN de cet appareil ?\n(Le stock et le journal ne sont PAS effacés.)\n"
        + "Un nouveau code vous sera demandé juste après.")) {
    try {
      localStorage.removeItem(CLE_PIN);
    } catch (erreur) {
      console.error(erreur);
    }
  }
}


/* ============================================================
   11 bis. CONNEXION AU COMPTE DE L'ÉQUIPE (mode en ligne)
   ------------------------------------------------------------
   En mode en ligne, le code PIN est remplacé par une vraie
   connexion Firebase (adresse e-mail + mot de passe de l'équipe).
   Le mot de passe n'est JAMAIS enregistré par notre code :
   c'est Firebase qui vérifie et mémorise la connexion sur
   l'appareil. On ne se connecte donc qu'une fois par appareil.
   ============================================================ */

function afficherChargement(texte) {
  $("chargement").textContent = texte;
  $("chargement").hidden = false;
  $("form-connexion").hidden = true;
}

function demarrerModeEnLigne() {
  // On montre les éléments du mode en ligne, on cache ceux du mode local
  $("form-deverrouiller").hidden = true;
  $("bloc-pin").hidden = true;
  $("info-local").hidden = true;
  $("info-en-ligne").hidden = false;
  $("bloc-compte").hidden = false;

  // Les scripts Firebase n'ont pas pu être chargés (pas d'Internet ?)
  if (typeof firebase === "undefined") {
    afficherChargement("📡 Impossible de joindre la base en ligne. "
      + "Vérifiez la connexion Internet puis rechargez la page.");
    return;
  }

  afficherChargement("⏳ Chargement…");
  demarrerFirebase();

  afficherEtatConnexion();
  window.addEventListener("online", afficherEtatConnexion);
  window.addEventListener("offline", afficherEtatConnexion);

  // Firebase appelle cette fonction au démarrage, puis à chaque connexion / déconnexion
  auth.onAuthStateChanged(function (utilisateur) {
    if (utilisateur) {
      $("texte-compte").textContent = "Connecté avec : " + utilisateur.email;
      afficherChargement("⏳ Chargement du stock…");
      ecouterBase();                         // l'appli s'ouvre quand les données arrivent
    } else {
      arreterEcoute();
      stock = [];
      historique = [];
      verrouiller();
      $("chargement").hidden = true;
      $("form-connexion").hidden = false;
    }
  });
}

async function soumettreConnexion(evenement) {
  evenement.preventDefault();
  const email = $("connexion-email").value.trim();
  const motDePasse = $("connexion-mot-de-passe").value;
  $("connexion-erreur").textContent = "";
  $("btn-connexion").disabled = true;

  try {
    await auth.signInWithEmailAndPassword(email, motDePasse);
    $("connexion-mot-de-passe").value = "";   // on ne garde pas le mot de passe à l'écran
  } catch (erreur) {
    console.error(erreur);
    let message = "Connexion impossible : " + erreur.message;
    if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found",
      "auth/invalid-email", "auth/invalid-login-credentials"].includes(erreur.code)) {
      message = "Adresse e-mail ou mot de passe incorrect.";
    } else if (erreur.code === "auth/too-many-requests") {
      message = "Trop d'essais. Patientez quelques minutes avant de réessayer.";
    } else if (erreur.code === "auth/network-request-failed") {
      message = "Pas de connexion Internet.";
    }
    $("connexion-erreur").textContent = message;
    vibrer(200);
  }
  $("btn-connexion").disabled = false;
}

function deconnecter() {
  if (confirm("Se déconnecter de cet appareil ?\n\n"
    + "Il faudra retaper l'adresse e-mail et le mot de passe de l'équipe pour revenir.")) {
    auth.signOut();
  }
}


/* ============================================================
   12. DÉMARRAGE DE L'APPLICATION
   Grâce à "defer" dans index.html, ce code s'exécute quand
   toute la page HTML est construite.
   ============================================================ */

function initialiser() {
  // --- Remplissage des listes déroulantes du formulaire d'ajout ---
  remplirSelect($("champ-famille"),
    FAMILLES.map(function (f) { return { valeur: f.code, texte: f.libelle }; }), "— Choisir —");
  remplirSelect($("champ-categorie"),
    CATEGORIES.map(function (c) { return { valeur: c.code, texte: c.libelle }; }), "— Choisir —");
  remplirSelectTailles($("champ-taille"), "— Choisir —");
  remplirSelect($("champ-usage"),
    USAGES.map(function (u) { return { valeur: u, texte: u }; }), "— Choisir —");

  const quantites = [];
  for (let i = 1; i <= 10; i++) {
    quantites.push({ valeur: String(i), texte: String(i) });
  }
  remplirSelect($("champ-quantite"), quantites);

  // --- Case de départ sur la planche d'étiquettes (1 à 65) ---
  // Exemple de texte : "13 (ligne 3, colonne 3)"
  const casesPlanche = [];
  for (let numero = 1; numero <= ETIQUETTES_PAR_PAGE; numero++) {
    const ligne = Math.ceil(numero / 5);
    const colonne = numero - (ligne - 1) * 5;
    casesPlanche.push({
      valeur: String(numero),
      texte: numero + " (ligne " + ligne + ", colonne " + colonne + ")"
    });
  }
  remplirSelect($("champ-case-depart"), casesPlanche);

  // --- Réglage de l'imprimante (propre à cet appareil) ---
  remplirReglageImprimante();

  // --- Remplissage des filtres de l'onglet Stock ---
  remplirSelect($("filtre-categorie"),
    CATEGORIES.map(function (c) { return { valeur: c.libelle, texte: c.libelle }; }), "Toutes les catégories");
  remplirSelectTailles($("filtre-taille"), "Toutes les tailles");
  remplirSelect($("filtre-usage"),
    USAGES.map(function (u) { return { valeur: u, texte: u }; }), "Tous les usages");

  // --- Écouteurs d'événements ("quand on clique sur..., alors...") ---
  document.querySelectorAll(".nav-bouton").forEach(function (bouton) {
    bouton.addEventListener("click", function () {
      afficherOnglet(bouton.dataset.onglet);
    });
  });

  // Onglet 1
  $("btn-camera").addEventListener("click", function () {
    if (cameraActive) {
      arreterCamera();
    } else {
      demarrerCamera();
    }
  });
  $("resultat-scan").addEventListener("click", clicFicheScan);

  // Onglet 2
  $("form-ajout").addEventListener("submit", soumettreFormulaireAjout);
  $("liste-etiquettes").addEventListener("change", clicCaseEtiquette);
  $("btn-tout-cocher").addEventListener("click", function () { cocherToutesEtiquettes(true); });
  $("btn-tout-decocher").addEventListener("click", function () { cocherToutesEtiquettes(false); });
  $("btn-imprimer").addEventListener("click", imprimerPlanche);
  $("filtre-etiquettes").addEventListener("change", function () {
    etiquettesSelectionnees.clear();      // on repart d'une sélection vide quand on change de liste
    afficherListeEtiquettes();
  });
  $("btn-noter-imprimees").addEventListener("click", noterCocheesCommeImprimees);
  $("champ-case-depart").addEventListener("change", majCompteurEtiquettes);
  $("champ-echelle").addEventListener("change", enregistrerReglageImprimante);
  $("champ-decalage-haut").addEventListener("change", enregistrerReglageImprimante);
  $("champ-decalage-gauche").addEventListener("change", enregistrerReglageImprimante);

  // Onglet 3
  ["filtre-categorie", "filtre-taille", "filtre-usage"].forEach(function (id) {
    $(id).addEventListener("change", afficherStock);
  });
  $("liste-stock").addEventListener("click", clicListeStock);

  // Onglet 4
  $("select-annee").addEventListener("change", afficherHistorique);
  $("btn-export-csv").addEventListener("click", exporterCsv);
  $("btn-export-bilan").addEventListener("click", exporterBilanCsv);
  $("btn-export-stock").addEventListener("click", exporterStockCsv);

  // Onglet 5 et bandeau de rappel
  $("btn-sauvegarder").addEventListener("click", sauvegarderJson);
  $("btn-rappel-sauvegarder").addEventListener("click", sauvegarderJson);
  $("input-restaurer").addEventListener("change", restaurerJson);
  $("form-pin").addEventListener("submit", soumettreChangementPin);
  $("btn-envoyer-local").addEventListener("click", envoyerDonneesLocales);
  $("btn-deconnexion").addEventListener("click", deconnecter);

  // Écran du code PIN (mode local) et écran de connexion (mode en ligne)
  $("form-deverrouiller").addEventListener("submit", soumettreDeverrouillage);
  $("form-connexion").addEventListener("submit", soumettreConnexion);

  // Après l'impression, on vide la zone d'impression
  window.addEventListener("afterprint", function () {
    $("zone-impression").innerHTML = "";
  });

  // On demande au navigateur de ne pas effacer nos données s'il manque de place
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist();
  }

  // Premier affichage :
  //  - mode en ligne : l'écran de connexion (ou directement l'appli si déjà connecté)
  //  - mode local    : l'écran du code PIN (l'appli s'ouvre après le bon code)
  if (MODE_EN_LIGNE) {
    demarrerModeEnLigne();
  } else {
    verifierReinitialisationPin();
    preparerEcranPin();
  }
}

initialiser();
