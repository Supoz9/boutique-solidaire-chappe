# boutique-solidaire-chappe
Application de gestion de stock par QR code pour la Boutique Solidaire — Lycée Claude Chappe (Projet E3D)

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | Structure de la page et navigation en 5 onglets (Scan, Ajouter, Stock, Bilans, Sauvegarde) |
| `style.css` | Apparence mobile-first, gros boutons tactiles, impression sur planches Agipa 118990 / Avery L7651 (65 étiquettes de 38 × 21,2 mm) |
| `app.js` | Logique métier : stock et historique (base en ligne Firebase ou `localStorage`), scan caméra, QR codes, bilans, exports CSV (journal et bilan), sauvegarde/import JSON, connexion ou code PIN |
| `firebase-config.js` | Adresse de la base en ligne Firebase (vide = mode local, données dans l'appareil) |
| `firestore.rules` | Règles de sécurité à copier dans la console Firebase |

## Mise en ligne sur GitHub Pages

1. Dans le dépôt : **Settings → Pages**.
2. *Source* : **Deploy from a branch**, branche `main`, dossier `/ (root)`, puis **Save**.
3. Après une ou deux minutes, l'application est disponible à l'adresse
   `https://supoz9.github.io/boutique-solidaire-chappe/` (HTTPS : la caméra fonctionne sur smartphone et tablette).

## Base en ligne partagée (Firebase)

Quand `firebase-config.js` est rempli, tous les téléphones et tablettes de l'équipe partagent le même stock, mis à jour en direct (Firebase Firestore, offre gratuite « Spark », serveurs en Europe).

- **Connexion** : adresse e-mail + mot de passe du compte de l'équipe (créé dans la console Firebase, *Authentication > Utilisateurs*). Elle est demandée une seule fois par appareil. Le code PIN n'est plus utilisé dans ce mode.
- **Sécurité** : les règles de `firestore.rules` (à coller dans *Firestore Database > Règles*, avec l'adresse e-mail de l'équipe) refusent tout accès aux autres comptes, interdisent d'effacer un article et rendent le journal des mouvements immuable.
- **Internet obligatoire pour enregistrer** : chaque don ou ajout est vérifié sur le serveur, ce qui évite qu'un même article soit donné deux fois depuis deux téléphones ou que deux articles reçoivent le même numéro. Sans connexion, le stock reste consultable.
- **Passage au mode en ligne** : sur un appareil qui contenait déjà des données, l'onglet 💾 Sauvegarde propose *Envoyer ces données dans la base en ligne*. Un fichier de sauvegarde peut aussi être importé : seuls les articles et mouvements absents de la base sont ajoutés, rien n'est remplacé ni effacé.
- **Quota gratuit** : 50 000 lectures par jour. Chaque ouverture de l'appli relit tout le stock et le journal : largement suffisant pour une boutique, à surveiller si le journal dépasse plusieurs milliers de mouvements.

## Points importants

- **RGPD** : aucune donnée personnelle (nom, prénom, classe) n'est demandée ni enregistrée.
- **Données locales** (mode sans Firebase) : le stock et le journal des mouvements (d'où sont calculées toutes les statistiques) sont enregistrés uniquement dans le navigateur de l'appareil utilisé (`localStorage`). Faites chaque semaine **Exporter une sauvegarde** dans l'onglet 💾 Sauvegarde : ce fichier `.json` permet de tout récupérer avec **Importer une sauvegarde** (une copie de sécurité est téléchargée avant chaque import). Un bandeau orange rappelle de sauvegarder après 7 jours.
- **Code PIN** (mode sans Firebase) : un code de 4 à 6 chiffres, choisi au premier lancement, est demandé à chaque ouverture. Il se change dans l'onglet 💾 Sauvegarde. C'est une protection contre les erreurs, pas une sécurité forte. **Code oublié** : ouvrir `https://supoz9.github.io/boutique-solidaire-chappe/?reinitialiser-pin` sur l'appareil ; seul le code est effacé, pas les données.
- **Impression des étiquettes** : dans la fenêtre d'impression, choisir *Marges : aucune* et *Échelle : 100 %*.
