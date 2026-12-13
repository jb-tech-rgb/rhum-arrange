# Les arrangés de JB

Appli web (installable sur téléphone) pour mes recettes de rhum arrangé.

- **Recettes** : fiches avec rhum de base, ingrédients, préparation, durée et rappels de macération, notes.
- **Tags** et filtre (gourmand, fruité, épicé…), recherche par nom ou ingrédient.
- **Volume voulu** : les quantités s'ajustent automatiquement (50 cl, 1 L, 2 L…).
- **Bocaux** (étape 2) : lancer une macération depuis une recette, compte à rebours, rappels à cocher (exportables vers le calendrier du téléphone), journal de dégustation avec étoiles et photos.
- **Courses** (étape 3) : choisir des recettes et leur volume, liste générée avec ingrédients additionnés et rangés par rayon, cases à cocher, articles en plus, envoi de la liste.
- **Sauvegarde** : export / import d'un fichier JSON depuis les réglages.

Aucune installation : ce sont des fichiers HTML/CSS/JS servis tels quels (GitHub Pages).
Les données sont stockées dans le navigateur de chaque appareil.

## Fichiers
- `data/recettes-initiales.js` : les recettes de départ (importées du document Google Docs).
- `app.js` : l'appli. `sw.js` : fonctionnement hors ligne. `manifest.webmanifest` : installation.

## Prochaines étapes
4. Partage.
