# boutique-solidaire-chappe
Application de gestion de stock par QR code pour la Boutique Solidaire — Lycée Claude Chappe (Projet E3D)

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | Structure de la page et navigation en 5 onglets (Scan, Ajouter, Stock, Bilans, Sauvegarde) |
| `style.css` | Apparence mobile-first, gros boutons tactiles, impression de planches A4 de 24 étiquettes (70 × 37 mm) |
| `app.js` | Logique métier : stock et historique dans le `localStorage`, scan caméra, QR codes, bilans, exports CSV (journal et bilan), sauvegarde/import JSON, code PIN |

## Mise en ligne sur GitHub Pages

1. Dans le dépôt : **Settings → Pages**.
2. *Source* : **Deploy from a branch**, branche `main`, dossier `/ (root)`, puis **Save**.
3. Après une ou deux minutes, l'application est disponible à l'adresse
   `https://supoz9.github.io/boutique-solidaire-chappe/` (HTTPS : la caméra fonctionne sur smartphone et tablette).

## Points importants

- **RGPD** : aucune donnée personnelle (nom, prénom, classe) n'est demandée ni enregistrée.
- **Données locales** : le stock et le journal des mouvements (d'où sont calculées toutes les statistiques) sont enregistrés uniquement dans le navigateur de l'appareil utilisé (`localStorage`). Faites chaque semaine **Exporter une sauvegarde** dans l'onglet 💾 Sauvegarde : ce fichier `.json` permet de tout récupérer avec **Importer une sauvegarde** (une copie de sécurité est téléchargée avant chaque import). Un bandeau orange rappelle de sauvegarder après 7 jours.
- **Code PIN** : un code de 4 à 6 chiffres, choisi au premier lancement, est demandé à chaque ouverture. Il se change dans l'onglet 💾 Sauvegarde. C'est une protection contre les erreurs, pas une sécurité forte. **Code oublié** : ouvrir `https://supoz9.github.io/boutique-solidaire-chappe/?reinitialiser-pin` sur l'appareil ; seul le code est effacé, pas les données.
- **Impression des étiquettes** : dans la fenêtre d'impression, choisir *Marges : aucune* et *Échelle : 100 %*.
