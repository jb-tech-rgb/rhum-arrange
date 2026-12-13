// Recettes importées depuis le document Google Docs « recette rhum arrangé ».
// Format d'une recette (pensé pour les étapes suivantes : macérations, courses, partage) :
// {
//   id, nom, emoji,
//   rhum: { nom, degre },              // rhum de base
//   volumeRef: 1000,                   // volume final (bocal) en ml pour lequel les quantités sont écrites
//   ingredients: [{ nom, qte, qteMax, unite, rayon, optionnel, note }],
//      - qte / qteMax : nombre (qteMax si fourchette "2 à 3"), null si "selon le goût"
//      - rayon : catégorie pour la future liste de courses (rhum, fruits, epices, sucre, frais, epicerie)
//   macerationJours: { min, max },
//   etapes: [texte...],
//   suivi: [{ jour, action }],         // rappels pendant la macération (étape 2)
//   tags: [...], notes: texte
// }
window.RECETTES_INITIALES = [
  {
    id: "menthe-glaciale",
    etiquettes: { portrait: "etiquettes/menthe-glaciale-portrait.jpg", paysage: "etiquettes/menthe-glaciale-paysage.jpg" },
    etiquetteTexte: "MENTHE GLACIALE",
    etiquetteIllustration: "feuilles de menthe fraîche légèrement givrées",
    nom: "Menthe glaciale",
    emoji: "🌿",
    rhum: { nom: "Rhum blanc Isautier", degre: 40 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc Isautier 40°", qte: 70, unite: "cl", rayon: "rhum" },
      { nom: "Menthe poivrée fraîche (25 à 30 feuilles)", qte: 1, unite: "bouquet", rayon: "fruits" },
      { nom: "Bonbons menthe glaciale (Ricola, Kiss Cool)", qte: 10, unite: "", rayon: "epicerie" },
      { nom: "Citron vert bio (zeste uniquement)", qte: 0.5, unite: "", rayon: "fruits" },
      { nom: "Sirop de sucre de canne", qte: 2, unite: "c. à s.", rayon: "sucre" }
    ],
    macerationJours: { min: 90, max: 90 },
    etapes: [
      "Laver et sécher délicatement la menthe. Claquer les feuilles entre les mains pour libérer les huiles essentielles sans les déchirer.",
      "Prélever le zeste du demi-citron vert à l'économe (sans le blanc).",
      "Mettre la menthe, les bonbons, le zeste et le sirop au fond du bocal de 1 L.",
      "Verser le rhum, mélanger légèrement pour amorcer la fonte des bonbons, puis fermer hermétiquement."
    ],
    suivi: [
      { jour: 15, action: "Goûter. Dès que l'arôme frais est bien présent, retirer les feuilles de menthe (avant 20 jours) pour éviter le goût d'herbe cuite." },
      { jour: 90, action: "Les bonbons ont fondu : filtrer au chinois fin pour retirer le zeste." }
    ],
    tags: ["frais", "mentholé"],
    notes: "Profil ultra-rafraîchissant, effet frisson garanti. Dégustation : 2 h au congélateur avant de servir, ou sur glace pilée."
  },
  {
    id: "pomme-cannelle",
    etiquettes: { portrait: "etiquettes/pomme-cannelle-portrait.jpg", paysage: "etiquettes/pomme-cannelle-paysage.jpg" },
    etiquetteTexte: "POMME - CANNELLE",
    etiquetteIllustration: "une pomme rouge et des bâtons de cannelle",
    nom: "Pomme cannelle",
    emoji: "🍎",
    rhum: { nom: "Rhum blanc Isautier", degre: 40 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc Isautier 40°", qte: 70, unite: "cl", rayon: "rhum" },
      { nom: "Pommes Pink Lady ou Royal Gala", qte: 2, unite: "", rayon: "fruits" },
      { nom: "Pomme Granny Smith", qte: 1, unite: "", rayon: "fruits" },
      { nom: "Bâton de cannelle de Ceylan", qte: 0.5, unite: "", rayon: "epices" },
      { nom: "Gousse de vanille (fendue)", qte: 0.5, unite: "", rayon: "epices" },
      { nom: "Sirop de sucre de canne", qte: 4, unite: "c. à s.", rayon: "sucre" }
    ],
    macerationJours: { min: 90, max: 90 },
    etapes: [
      "Laver les pommes, retirer le cœur et les pépins, tailler en fins quartiers.",
      "Mettre les pommes, la vanille et la cannelle dans le bocal.",
      "Verser le sirop puis compléter avec le rhum.",
      "Fermer hermétiquement et garder à l'abri de la lumière."
    ],
    suivi: [
      { jour: 15, action: "Goûter et retirer la cannelle dès que la note épicée est présente (avant 20 jours), pour garder le goût de la pomme." },
      { jour: 90, action: "Filtrer ou déguster directement." }
    ],
    tags: ["gourmand", "fruité", "épicé"],
    notes: "Parfait en digestif ou en apéritif doux."
  },
  {
    id: "clementine-epices",
    etiquettes: { portrait: "etiquettes/clementine-epices-portrait.jpg", paysage: "etiquettes/clementine-epices-paysage.jpg" },
    etiquetteTexte: "CLÉMENTINES - ÉPICE",
    etiquetteIllustration: "clémentines, étoiles de badiane, bâtons de cannelle et clous de girofle",
    nom: "Clémentine épices",
    emoji: "🍊",
    rhum: { nom: "Rhum blanc Isautier", degre: 40 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc Isautier 40°", qte: 70, unite: "cl", rayon: "rhum" },
      { nom: "Clémentines bio bien mûres", qte: 5, unite: "", rayon: "fruits" },
      { nom: "Étoile de badiane (anis étoilé)", qte: 1, unite: "", rayon: "epices" },
      { nom: "Gingembre frais (tranche fine, taille d'une pièce de 2 €)", qte: 1, unite: "tranche", rayon: "fruits" },
      { nom: "Sirop de sucre de canne", qte: 4, unite: "c. à s.", rayon: "sucre" }
    ],
    macerationJours: { min: 90, max: 90 },
    etapes: [
      "Peler 4 clémentines à vif (chair uniquement, sans le blanc).",
      "Couper la 5e clémentine en rondelles avec la peau.",
      "Mettre la chair, les rondelles, le gingembre, la badiane et le sirop dans le bocal.",
      "Compléter avec le rhum et mélanger doucement."
    ],
    suivi: [
      { jour: 10, action: "Retirer impérativement l'étoile de badiane (au plus tard à 15 jours), son parfum prend vite le dessus." },
      { jour: 90, action: "Prêt : déguster tel quel ou rallongé d'un trait de Coca." }
    ],
    tags: ["agrumes", "épicé", "fruité"],
    notes: ""
  },
  {
    id: "kiwi-fraise",
    etiquettes: { portrait: "etiquettes/kiwi-fraise-portrait.jpg", paysage: "etiquettes/kiwi-fraise-paysage.jpg" },
    etiquetteTexte: "KIWI - FRAISE",
    etiquetteIllustration: "kiwis tranchés et fraises",
    nom: "Kiwi fraise",
    emoji: "🍓",
    rhum: { nom: "Rhum blanc Isautier", degre: 40 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc Isautier 40° (compléter jusqu'en haut)", qte: 60, unite: "cl", rayon: "rhum" },
      { nom: "Kiwis mûrs mais fermes", qte: 4, unite: "", rayon: "fruits" },
      { nom: "Fraises fraîches (Gariguette ou Ciflorette)", qte: 200, unite: "g", rayon: "fruits" },
      { nom: "Sucre vanillé", qte: 4, unite: "sachets", rayon: "sucre" },
      { nom: "Sirop de sucre de canne", qte: 2, unite: "c. à s.", rayon: "sucre" }
    ],
    macerationJours: { min: 90, max: 90 },
    etapes: [
      "Éplucher les kiwis et les couper en rondelles de 1 cm.",
      "Laver, équeuter et couper les fraises en deux.",
      "Alterner les couches de kiwis et de fraises dans le bocal de 1 L.",
      "Ajouter le sucre vanillé et le sirop.",
      "Verser le rhum jusqu'à ras bord pour immerger totalement les fruits.",
      "Fermer hermétiquement et secouer énergiquement."
    ],
    suivi: [
      { jour: 7, action: "Secouer le bocal (une fois par semaine pendant toute la macération)." },
      { jour: 90, action: "Prêt ! Les fraises ont blanchi et coloré le rhum, c'est normal." }
    ],
    tags: ["fruité"],
    notes: "Lancé mi-mai, prêt mi-août. Stocker à l'abri de la lumière directe."
  },
  {
    id: "ananas-erable",
    nom: "Ananas sirop d'érable",
    emoji: "🍍",
    rhum: { nom: "Rhum blanc Isautier", degre: 40 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc Isautier 40° (compléter jusqu'en haut)", qte: 60, unite: "cl", rayon: "rhum" },
      { nom: "Ananas frais (chair)", qte: 300, unite: "g", rayon: "fruits" },
      { nom: "Sirop d'érable", qte: 6, unite: "cl", rayon: "sucre" },
      { nom: "Cassonade", qte: 2, unite: "c. à s.", rayon: "sucre" },
      { nom: "Gousse de vanille (fendue et grattée)", qte: 1, unite: "", rayon: "epices" }
    ],
    macerationJours: { min: 90, max: 90 },
    etapes: [
      "Couper l'ananas en gros cubes (3 cm). Les faire sauter à la poêle, saupoudrer de cassonade et laisser dorer 5 à 7 min pour créer un caramel.",
      "Laisser refroidir complètement l'ananas et son sirop de cuisson dans la poêle.",
      "Mettre l'ananas froid, tout le caramel et la vanille dans le bocal de 1 L.",
      "Ajouter le sirop d'érable, puis compléter avec le rhum jusqu'en haut.",
      "Fermer et secouer."
    ],
    suivi: [
      { jour: 7, action: "Secouer le bocal (une fois par semaine pendant toute la macération)." },
      { jour: 90, action: "Prêt à déguster." }
    ],
    tags: ["gourmand", "fruité", "caramélisé"],
    notes: "Lancement mi-mai, dégustation mi-août. Garder à l'abri de la lumière."
  },
  {
    id: "pamplemousse",
    nom: "Pamplemousse vanille",
    emoji: "🍹",
    rhum: { nom: "Rhum blanc Isautier", degre: 40 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc Isautier 40°", qte: 70, unite: "cl", rayon: "rhum" },
      { nom: "Pamplemousses roses (en suprêmes)", qte: 2, unite: "", rayon: "fruits" },
      { nom: "Gousse de vanille (fendue)", qte: 1, unite: "", rayon: "epices" },
      { nom: "Cassonade (cuillères bombées)", qte: 3, unite: "c. à s.", rayon: "sucre" }
    ],
    macerationJours: { min: 90, max: 90 },
    etapes: [
      "Couper les extrémités des pamplemousses, retirer l'écorce et la peau blanche au couteau, puis prélever les quartiers entre les membranes.",
      "Mettre les suprêmes et la vanille fendue dans un bocal hermétique.",
      "Verser la cassonade directement sur les fruits.",
      "Verser tout le rhum.",
      "Fermer et secouer pour dissoudre le sucre. Laisser à l'abri de la lumière."
    ],
    suivi: [
      { jour: 7, action: "Secouer de temps en temps pendant le premier mois." },
      { jour: 90, action: "Prêt : servir bien frais." }
    ],
    tags: ["agrumes", "fruité"],
    notes: ""
  },
  {
    id: "kiwi",
    nom: "Kiwi",
    emoji: "🥝",
    rhum: { nom: "Rhum blanc agricole", degre: 40 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc agricole (40 à 50°)", qte: 70, unite: "cl", rayon: "rhum" },
      { nom: "Kiwis bien mûrs (pas mous)", qte: 4, qteMax: 5, unite: "", rayon: "fruits" },
      { nom: "Sucre de canne liquide ou cassonade", qte: 2, qteMax: 3, unite: "c. à s.", rayon: "sucre" },
      { nom: "Gousse de vanille (fendue)", qte: 1, unite: "", rayon: "epices", optionnel: true, note: "adoucit l'acidité du kiwi" }
    ],
    macerationJours: { min: 60, max: 90 },
    etapes: [
      "Éplucher les kiwis et les couper en rondelles ou en quartiers (gros morceaux s'ils sont très mûrs).",
      "Mettre les fruits dans le bocal propre, avec la vanille si tu en mets.",
      "Verser le sucre sur les fruits.",
      "Compléter avec le rhum jusqu'en haut.",
      "Fermer hermétiquement et secouer doucement."
    ],
    suivi: [
      { jour: 60, action: "Goûter. Trop acide ? Rajouter un peu de sucre de canne." },
      { jour: 90, action: "Prêt. Filtrer si tu veux un rendu plus limpide." }
    ],
    tags: ["fruité"],
    notes: "Le kiwi peut brunir s'il reste trop longtemps. Garder à l'abri de la lumière pour garder un vert vif. Un rhum un peu trouble est normal (pulpe)."
  },
  {
    id: "kiwi-banane",
    nom: "Douceur tropicale (kiwi banane)",
    emoji: "🍌",
    rhum: { nom: "Rhum blanc agricole", degre: 40 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc agricole (Martinique ou Guadeloupe, 40 à 50°)", qte: 70, unite: "cl", rayon: "rhum" },
      { nom: "Kiwis mûrs mais fermes", qte: 3, unite: "", rayon: "fruits" },
      { nom: "Bananes bien mûres (avec taches noires)", qte: 2, unite: "", rayon: "fruits" },
      { nom: "Gousse de vanille (fendue)", qte: 1, unite: "", rayon: "epices" },
      { nom: "Sirop de sucre de canne", qte: 2, qteMax: 3, unite: "c. à s.", rayon: "sucre" },
      { nom: "Petit bâton de cannelle", qte: 1, unite: "", rayon: "epices", optionnel: true, note: "version encore plus gourmande" }
    ],
    macerationJours: { min: 90, max: 90 },
    etapes: [
      "Éplucher les kiwis et les couper en rondelles épaisses. Éplucher les bananes et les couper en larges rondelles (1,5 cm).",
      "Mettre les fruits et la vanille dans le bocal.",
      "Ajouter le sucre de canne puis recouvrir de rhum."
    ],
    suivi: [
      { jour: 60, action: "Goûter. Trop épais ou trop sucré ? Ajouter un petit trait de rhum pur." },
      { jour: 90, action: "Prêt (3 mois minimum)." }
    ],
    tags: ["gourmand", "fruité", "tropical"],
    notes: "La banane rend le rhum trouble et sirupeux, c'est normal. Elle brunit au contact de l'alcool, c'est naturel."
  },
  {
    id: "peche-cannelle-vanille",
    nom: "Pêche cannelle vanille",
    emoji: "🍑",
    rhum: { nom: "Rhum blanc agricole", degre: 50 },
    volumeRef: 1500,
    ingredients: [
      { nom: "Rhum blanc agricole 50°", qte: 1, unite: "L", rayon: "rhum" },
      { nom: "Pêches bien mûres et juteuses", qte: 3, unite: "", rayon: "fruits" },
      { nom: "Bâton de cannelle", qte: 1, unite: "", rayon: "epices" },
      { nom: "Gousse de vanille (fendue)", qte: 1, unite: "", rayon: "epices" },
      { nom: "Sucre de canne", qte: 150, qteMax: 180, unite: "g", rayon: "sucre", note: "selon que tu l'aimes sec ou sucré" }
    ],
    macerationJours: { min: 60, max: 180 },
    etapes: [
      "Couper les pêches en quartiers et les mettre dans le bocal.",
      "Ajouter le bâton de cannelle et la gousse de vanille.",
      "Verser le sucre, puis le rhum par-dessus.",
      "Secouer, fermer et ranger à l'abri du soleil."
    ],
    suivi: [
      { jour: 30, action: "Goûter : si la cannelle domine, retirer le bâton et laisser la vanille continuer." },
      { jour: 60, action: "Buvable (2 à 3 mois minimum)." },
      { jour: 180, action: "Passé 6 mois, ça devient une tuerie." }
    ],
    tags: ["gourmand", "fruité", "épicé"],
    notes: "Sent la tarte aux pêches sortie du four, version pirate. Recette prévue pour 1 L de rhum : bocal d'environ 1,5 L."
  },
  {
    id: "poire-caramelisee",
    nom: "Poire caramélisée vanille",
    emoji: "🍐",
    rhum: { nom: "Rhum blanc agricole", degre: 50 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc agricole (40 à 50°)", qte: 70, unite: "cl", rayon: "rhum" },
      { nom: "Poires bien mûres (William ou Comice, bio si possible)", qte: 2, unite: "", rayon: "fruits" },
      { nom: "Gousse de vanille (fendue)", qte: 1, unite: "", rayon: "epices" },
      { nom: "Sucre roux", qte: 2, qteMax: 3, unite: "c. à s.", rayon: "sucre" },
      { nom: "Beurre", qte: 1, unite: "noisette", rayon: "frais" },
      { nom: "Rhum ambré ou vieux", qte: 1, unite: "trait", rayon: "rhum", optionnel: true, note: "plus de rondeur" },
      { nom: "Petit bâton de cannelle", qte: 1, unite: "", rayon: "epices", optionnel: true }
    ],
    macerationJours: { min: 30, max: 45 },
    etapes: [
      "Laver et couper les poires en quartiers épais (garder la peau si elles sont bio).",
      "Dans une poêle, faire fondre le beurre, ajouter le sucre roux puis les poires. Laisser caraméliser doucement sur toutes les faces (environ 5 min).",
      "Optionnel : flamber avec 3 à 4 cl de rhum.",
      "Laisser refroidir complètement.",
      "Mettre les poires dans le bocal avec la vanille (et la cannelle), verser le rhum blanc (et le trait de rhum vieux), fermer."
    ],
    suivi: [
      { jour: 4, action: "Remuer doucement (tous les 3 à 4 jours)." },
      { jour: 30, action: "Goûter. Si c'est bon, filtrer ; sinon prolonger un peu (jusqu'à 6 semaines)." }
    ],
    tags: ["gourmand", "fruité", "caramélisé"],
    notes: "Se boit frais ou à température ambiante. Excellent en digestif ou pour napper une glace vanille."
  },
  {
    id: "banane-flambee",
    etiquettes: { portrait: "etiquettes/banane-flambee-portrait.jpg", paysage: "etiquettes/banane-flambee-paysage.jpg" },
    etiquetteTexte: "BANANE FLAMBÉE",
    etiquetteIllustration: "bananes entières et rondelles de banane flambées dans une poêle, avec une gousse de vanille",
    nom: "Banane flambée",
    emoji: "🔥",
    rhum: { nom: "Rhum blanc agricole", degre: 50 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc agricole 50-55° (Damoiseau, Charrette, réunionnais…)", qte: 70, unite: "cl", rayon: "rhum" },
      { nom: "Bananes bien mûres", qte: 2, qteMax: 3, unite: "", rayon: "fruits" },
      { nom: "Gousse de vanille (fendue)", qte: 1, unite: "", rayon: "epices" },
      { nom: "Sucre de canne roux", qte: 100, unite: "g", rayon: "sucre", note: "ou 3 c. à s. de sirop de sucre de canne" },
      { nom: "Citron vert non traité (zeste)", qte: 0.5, unite: "", rayon: "fruits" },
      { nom: "Beurre (pour flamber)", qte: 1, unite: "noisette", rayon: "frais" },
      { nom: "Petit bâton de cannelle", qte: 1, unite: "", rayon: "epices", optionnel: true, note: "très léger" },
      { nom: "Rhum vieux ou ambré", qte: 1, unite: "trait", rayon: "rhum", optionnel: true, note: "pour la rondeur" }
    ],
    macerationJours: { min: 30, max: 180 },
    etapes: [
      "Couper les bananes en rondelles épaisses.",
      "Faire fondre une noisette de beurre dans une poêle, ajouter un peu de sucre et faire dorer les bananes.",
      "Flamber avec 3 à 4 cl de rhum, puis laisser refroidir complètement.",
      "Mettre dans le bocal : bananes, vanille, zeste de citron vert (sans le blanc), sucre roux, cannelle et trait de rhum vieux si tu veux.",
      "Couvrir de rhum blanc, fermer hermétiquement."
    ],
    suivi: [
      { jour: 7, action: "Remuer de temps en temps." },
      { jour: 45, action: "Goûter (1 à 2 mois minimum). Plus ça vieillit, meilleur c'est (jusqu'à 6 mois ou plus)." }
    ],
    tags: ["gourmand", "fruité", "caramélisé"],
    notes: "Style Isautier. Filtrer avant de servir, ou garder les fruits pour la déco (attention à la conservation). Astuce : caraméliser du sucre à sec et le déglacer avec un peu de rhum."
  },
  {
    id: "marron-glace",
    etiquettes: { portrait: "etiquettes/marron-glace-portrait.jpg", paysage: "etiquettes/marron-glace-paysage.jpg" },
    etiquetteTexte: "MARRON - VANILLE",
    etiquetteIllustration: "marrons rôtis et gousses de vanille",
    nom: "Marron glacé",
    emoji: "🌰",
    rhum: { nom: "Rhum blanc Isautier", degre: 40 },
    volumeRef: 1500,
    ingredients: [
      { nom: "Rhum blanc Isautier 40°", qte: 1.5, unite: "L", rayon: "rhum" },
      { nom: "Marrons glacés (ou brisures)", qte: 300, unite: "g", rayon: "epicerie" },
      { nom: "Poudre de vanille", qte: 1, unite: "c. à c.", rayon: "epices", note: "en gaze" },
      { nom: "Sucre roux", qte: 50, unite: "g", rayon: "sucre" }
    ],
    macerationJours: { min: 45, max: 60 },
    etapes: [
      "Émietter les marrons et dissoudre le sucre dans un peu de rhum.",
      "Tout mettre dans la dame-jeanne, puis compléter avec le reste du rhum."
    ],
    suivi: [
      { jour: 7, action: "Remuer (une à deux fois par semaine)." },
      { jour: 45, action: "Goûter puis filtrer au filtre à café (le rhum sera trouble, c'est normal)." },
      { jour: 70, action: "Après quelques semaines de repos en bouteille : prêt à déguster." }
    ],
    tags: ["gourmand"],
    notes: "Recette élaborée le 13/12/2026, en dame-jeanne de 1,5 L. Filtrage vers fin janvier, puis repos quelques semaines en bouteille."
  },
  {
    id: "pain-epices",
    etiquettes: { portrait: "etiquettes/pain-epices-portrait.jpg", paysage: "etiquettes/pain-epices-paysage.jpg" },
    etiquetteTexte: "PAIN EPICES",
    etiquetteIllustration: "tranches de pain d'épices, étoiles de badiane, bâtons de cannelle et clous de girofle",
    nom: "Pain d'épices",
    emoji: "🍞",
    rhum: { nom: "Rhum blanc Isautier", degre: 40 },
    volumeRef: 1500,
    ingredients: [
      { nom: "Rhum blanc Isautier 40°", qte: 1.5, unite: "L", rayon: "rhum" },
      { nom: "Miel", qte: 130, unite: "g", rayon: "sucre" },
      { nom: "Petits bâtons de cannelle", qte: 2, unite: "", rayon: "epices" },
      { nom: "Étoiles de badiane", qte: 2, unite: "", rayon: "epices" },
      { nom: "Clous de girofle", qte: 3, unite: "", rayon: "epices" },
      { nom: "Gingembre frais", qte: 2.5, unite: "cm", rayon: "fruits" },
      { nom: "Muscade", qte: 1, unite: "pincée", rayon: "epices" },
      { nom: "Orange (zeste)", qte: 1, unite: "", rayon: "fruits" },
      { nom: "Poudre de vanille", qte: 0.5, unite: "c. à c.", rayon: "epices", note: "en gaze" },
      { nom: "Pain d'épices", qte: 70, unite: "g", rayon: "epicerie", optionnel: true, note: "en gaze" },
      { nom: "Spray pain d'épices", qte: null, unite: "", rayon: "epicerie", note: "pour la finition" }
    ],
    macerationJours: { min: 45, max: 60 },
    etapes: [
      "Dissoudre le miel dans un verre de rhum tiède.",
      "Tout mettre dans la dame-jeanne, puis compléter avec le reste du rhum."
    ],
    suivi: [
      { jour: 7, action: "Remuer (une à deux fois par semaine)." },
      { jour: 18, action: "Retirer la badiane, les clous de girofle et le pain d'épices (entre 2 et 3 semaines)." },
      { jour: 45, action: "Filtrer, puis ajuster au spray : 1 pulvérisation dans 10 cl, goûter, puis multiplier par 15 pour 1,5 L." }
    ],
    tags: ["gourmand", "épicé"],
    notes: "Recette élaborée le 13/12/2026, en dame-jeanne de 1,5 L. Retrait des épices début janvier, filtrage vers fin janvier."
  },
  {
    id: "poire-erable",
    etiquettes: { portrait: "etiquettes/poire-erable-portrait.jpg", paysage: "etiquettes/poire-erable-paysage.jpg" },
    etiquetteTexte: "POIRE - SIROP D'ÉRABLE",
    etiquetteIllustration: "poires, une petite bouteille de sirop d'érable, feuilles d'érable et bâtons de cannelle",
    nom: "Poire sirop d'érable",
    emoji: "🍐",
    rhum: { nom: "Rhum blanc", degre: 40 },
    volumeRef: 1000,
    ingredients: [
      { nom: "Rhum blanc", qte: null, unite: "", rayon: "rhum" },
      { nom: "Poires", qte: null, unite: "", rayon: "fruits" },
      { nom: "Sirop d'érable", qte: null, unite: "", rayon: "sucre" },
      { nom: "Bâton de cannelle", qte: null, unite: "", rayon: "epices" }
    ],
    macerationJours: { min: 0, max: 0 },
    etapes: [],
    suivi: [],
    tags: ["gourmand", "fruité"],
    notes: "Fiche créée à partir de l'étiquette : quantités et préparation à compléter (bouton Modifier)."
  }
];

// Bocaux lancés par Jb le 13/12/2026, ajoutés une seule fois à la mise à jour.
window.BOCAUX_A_AJOUTER = [
  { id: "b-2026-12-13-marron", recetteId: "marron-glace", dateDebut: "2026-12-13", volume: 1500 },
  { id: "b-2026-12-13-pain-epices", recetteId: "pain-epices", dateDebut: "2026-12-13", volume: 1500 },
  { id: "b-2026-12-13-banane", recetteId: "banane-flambee", dateDebut: "2026-12-13", volume: 3000 }
];
