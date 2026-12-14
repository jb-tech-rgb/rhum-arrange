"use strict";

// ---------- Stockage ----------
// Les données vivent dans le navigateur (localStorage). Une seule clé, versionnée,
// pour pouvoir ajouter plus tard les macérations (étape 2), les courses (étape 3)…
const CLE = "rhum-arrange.donnees";
const VERSION = 6;

function chargerDonnees() {
  try {
    const brut = localStorage.getItem(CLE);
    if (brut) {
      const d = JSON.parse(brut);
      if (d && Array.isArray(d.recettes)) return migrer(d);
    }
  } catch (e) { console.warn("Données illisibles, on repart des recettes de base", e); }
  // Première ouverture (nouvel appareil ou ami) : recettes de base, sans les bocaux de Jb.
  return { version: VERSION, recettes: copie(window.RECETTES_INITIALES), macerations: [], courses: { selection: [], coches: [], extras: [] } };
}
function migrer(d) {
  d.macerations = d.macerations || [];
  d.courses = d.courses || [];
  if ((d.version || 1) < 2) {
    // v2 : recettes Marron glacé et Pain d'épices + bocaux lancés le 13/12/2026
    ["marron-glace", "pain-epices"].forEach(id => {
      const r = window.RECETTES_INITIALES.find(x => x.id === id);
      if (r && !d.recettes.some(x => x.id === id)) d.recettes.push(copie(r));
    });
    (window.BOCAUX_A_AJOUTER || []).forEach(a => {
      const r = d.recettes.find(x => x.id === a.recetteId);
      const deja = d.macerations.some(b => b.id === a.id || (b.recetteId === a.recetteId && b.dateDebut === a.dateDebut));
      if (!r || deja) return;
      d.macerations.push({
        id: a.id, recetteId: r.id, nom: r.nom, emoji: r.emoji || "🍹", dateDebut: a.dateDebut, volume: a.volume,
        macerationJours: copie(r.macerationJours || { min: 90, max: 90 }), suivi: copie(r.suivi || []),
        suiviFait: [], statut: "en-cours", journal: []
      });
    });
  }
  if ((d.version || 1) < 3) {
    // v3 : le bocal Banane flambée du 13/12/2026 fait 3 L, pas 1 L
    const b = d.macerations.find(x => x.id === "b-2026-12-13-banane");
    if (b && b.volume === 1000) b.volume = 3000;
  }
  if ((d.version || 1) < 4) {
    // v4 : étiquettes de Jb rangées sur les recettes
    window.RECETTES_INITIALES.filter(x => x.etiquettes).forEach(ini => {
      const r = d.recettes.find(x => x.id === ini.id);
      if (!r) return;
      r.etiquettes = { ...ini.etiquettes, ...(r.etiquettes || {}) };
      if (!r.etiquetteTexte) r.etiquetteTexte = ini.etiquetteTexte;
      if (!r.etiquetteIllustration) r.etiquetteIllustration = ini.etiquetteIllustration;
    });
  }
  if ((d.version || 1) < 5) {
    // v5 : l'étiquette « Poire - sirop d'érable » va sur Poire caramélisée vanille ;
    // on retire la fiche provisoire « Poire sirop d'érable » si elle n'a pas été modifiée.
    const prov = d.recettes.find(x => x.id === "poire-erable");
    if (prov && /créée à partir de l'étiquette/.test(prov.notes || "")) d.recettes = d.recettes.filter(x => x !== prov);
    const ini = window.RECETTES_INITIALES.find(x => x.id === "poire-caramelisee");
    const r = d.recettes.find(x => x.id === "poire-caramelisee");
    if (r && ini) {
      r.etiquettes = { ...ini.etiquettes, ...(r.etiquettes || {}) };
      if (!r.etiquetteTexte) r.etiquetteTexte = ini.etiquetteTexte;
      if (!r.etiquetteIllustration) r.etiquetteIllustration = ini.etiquetteIllustration;
    }
  }
  if ((d.version || 1) < 6) {
    // v6 : noms d'ingrédients harmonisés (un seul nom par article, la précision passe en note)
    const MAP = window.NORMALISATION_INGREDIENTS || {};
    d.recettes.forEach(r => {
      let rhumChange = false;
      (r.ingredients || []).forEach(i => {
        const n = MAP[i.nom]; if (!n) return;
        if (i.rayon === "rhum" && n[0] === "Rhum Isautier 40°") rhumChange = true;
        i.nom = n[0];
        if (n[1]) i.note = i.note ? `${n[1]}, ${i.note}` : n[1];
      });
      if (rhumChange) r.rhum = { nom: "Rhum Isautier", degre: 40 };
    });
  }
  d.version = VERSION;
  return d;
}
function sauver() {
  localStorage.setItem(CLE, JSON.stringify(donnees)); majBadge();
  if (typeof Sync !== "undefined") Sync.changementLocal();
}
// Pastille rouge sur l'onglet Bocaux : nombre de rappels à faire.
function majBadge() {
  const badge = document.getElementById("badge");
  if (!badge || typeof infosBocal !== "function") return;
  const nb = donnees.macerations.filter(b => b.statut === "en-cours").reduce((t, b) => t + infosBocal(b).aFaire.length, 0);
  badge.textContent = nb; badge.hidden = !nb;
}
function copie(x) { return JSON.parse(JSON.stringify(x)); }

let donnees = chargerDonnees();
sauver();

const etat = {
  recherche: "",
  tags: new Set(),
  volume: Number(localStorage.getItem("rhum-arrange.volume")) || 0 // 0 = volume de la recette
};

// ---------- Outils ----------
const $app = document.getElementById("app");
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function sansAccent(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
function slug(s) { return sansAccent(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "recette"; }
function idUnique(base) {
  let id = slug(base), i = 2;
  while (donnees.recettes.some(r => r.id === id)) id = slug(base) + "-" + i++;
  return id;
}
function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
function tousLesTags() {
  const s = new Set(["gourmand", "fruité", "épicé", "agrumes", "frais", "tropical", "caramélisé"]);
  donnees.recettes.forEach(r => (r.tags || []).forEach(t => s.add(t)));
  return [...s].sort((a, b) => a.localeCompare(b, "fr"));
}

// Catalogue d'ingrédients : tous les articles utilisés dans les recettes, avec leur rayon.
function catalogue() {
  const c = new Map();
  donnees.recettes.forEach(r => (r.ingredients || []).forEach(i => {
    if (!i.nom) return;
    const k = sansAccent(i.nom.trim());
    const e = c.get(k) || { nom: i.nom.trim(), rayon: i.rayon || "autre", recettes: [] };
    if (!e.recettes.includes(r.nom)) e.recettes.push(r.nom);
    c.set(k, e);
  }));
  return [...c.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

function formatDuree(j) {
  if (!j) return "";
  if (j % 30 === 0) return (j / 30) + " mois";
  if (j % 7 === 0) return (j / 7) + " semaine" + (j / 7 > 1 ? "s" : "");
  return j + " jour" + (j > 1 ? "s" : "");
}
function formatMaceration(m) {
  if (!m || !m.min) return "—";
  if (!m.max || m.max === m.min) return formatDuree(m.min);
  if (m.min % 30 === 0 && m.max % 30 === 0) return `${m.min / 30} à ${m.max / 30} mois`;
  if (m.min % 7 === 0 && m.max % 7 === 0 && m.max < 90) return `${m.min / 7} à ${m.max / 7} semaines`;
  return `${formatDuree(m.min)} à ${formatDuree(m.max)}`;
}
function formatVolume(ml) {
  if (ml >= 1000) return nombre(ml / 1000, 2) + " L";
  return nombre(ml / 10, 1) + " cl";
}
function nombre(n, dec) {
  const f = Math.pow(10, dec);
  return String(Math.round(n * f) / f).replace(".", ",");
}

// ---------- Ajustement des quantités ----------
const VOLUMES = { ml: 1, cl: 10, l: 1000 };
function arrondiDemi(n) { return Math.max(0.5, Math.round(n * 2) / 2); }
function fraction(n) {
  const entier = Math.floor(n), reste = n - entier;
  if (reste === 0) return String(entier);
  if (Math.abs(reste - 0.5) < 0.01) return entier ? entier + " ½" : "½";
  return nombre(n, 1);
}
// Renvoie le texte d'une quantité multipliée par "facteur".
function quantite(q, unite, facteur) {
  if (q == null || q === "") return "";
  const u = (unite || "").trim();
  const ul = u.toLowerCase();
  const x = q * facteur;
  if (VOLUMES[ul]) {
    const ml = x * VOLUMES[ul];
    return { txt: formatVolume(ml), unite: "" };
  }
  if (ul === "g" || ul === "kg") {
    const g = ul === "kg" ? x * 1000 : x;
    if (g >= 1000) return { txt: nombre(g / 1000, 2), unite: "kg" };
    return { txt: String(g >= 50 ? Math.round(g / 5) * 5 : Math.round(g)), unite: "g" };
  }
  if (facteur === 1) return { txt: fraction(q), unite: u };
  return { txt: fraction(arrondiDemi(x)), unite: u };
}
function texteQuantite(ing, facteur) {
  const a = quantite(ing.qte, ing.unite, facteur);
  if (!a) return "";
  if (ing.qteMax != null && ing.qteMax !== "" && ing.qteMax !== ing.qte) {
    const b = quantite(ing.qteMax, ing.unite, facteur);
    if (a.unite === b.unite) return `${a.txt} à ${b.txt}${b.unite ? " " + b.unite : ""}`;
    return `${a.txt} ${a.unite} à ${b.txt} ${b.unite}`.trim();
  }
  return `${a.txt}${a.unite ? " " + a.unite : ""}`;
}

// ---------- Écrans ----------
function ecranListe() {
  const tags = tousLesTags();
  const q = sansAccent(etat.recherche);
  const recettes = donnees.recettes
    .filter(r => [...etat.tags].every(t => (r.tags || []).includes(t)))
    .filter(r => !q || sansAccent(r.nom + " " + (r.ingredients || []).map(i => i.nom).join(" ") + " " + (r.tags || []).join(" ")).includes(q))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

  $app.innerHTML = `
    <div class="marque">
      <img src="icons/bandeau.png" alt="">
      <div class="nom">Les arrangés<br>de JB</div>
      <div class="filet"></div>
      <div class="sous">${donnees.recettes.length} recettes · ${donnees.macerations.filter(b => b.statut === "en-cours").length} bocaux en cours</div>
    </div>
    <a class="bouton bouton-idees" href="#/idees">✨ Trouver une nouvelle recette avec l'IA</a>
    <input class="recherche" type="search" placeholder="Chercher une recette ou un ingrédient…" value="${esc(etat.recherche)}" id="recherche">
    <div class="filtres">
      ${tags.map(t => `<button class="puce ${etat.tags.has(t) ? "active" : ""}" data-tag="${esc(t)}">${esc(t)}</button>`).join("")}
    </div>
    <div class="liste">
      ${recettes.map(r => `
        <a class="carte" href="#/recette/${encodeURIComponent(r.id)}">
          <div class="emoji">${esc(r.emoji || "🍹")}</div>
          <div>
            <div class="titre">${esc(r.nom)}${r.etiquettes && Object.keys(r.etiquettes).length ? ` <span title="Étiquettes">🏷️</span>` : ""}</div>
            <div class="meta">${esc(r.rhum?.nom || "")}${r.rhum?.degre ? " " + r.rhum.degre + "°" : ""} · ${esc(formatMaceration(r.macerationJours))}</div>
            <div>${(r.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
          </div>
        </a>`).join("")}
    </div>
    ${recettes.length ? "" : `<p class="vide">Aucune recette ne correspond.</p>`}
    <a href="#/nouvelle" class="bouton flottant" aria-label="Nouvelle recette">+</a>
  `;
  const champ = document.getElementById("recherche");
  champ.addEventListener("input", e => {
    etat.recherche = e.target.value;
    const pos = e.target.selectionStart;
    ecranListe();
    const c = document.getElementById("recherche"); c.focus(); c.setSelectionRange(pos, pos);
  });
  $app.querySelectorAll("[data-tag]").forEach(b => b.addEventListener("click", () => {
    const t = b.dataset.tag;
    etat.tags.has(t) ? etat.tags.delete(t) : etat.tags.add(t);
    ecranListe();
  }));
}

function ecranRecette(id) {
  const r = donnees.recettes.find(x => x.id === id);
  if (!r) return introuvable();
  const ref = r.volumeRef || 1000;
  const cible = etat.volume || ref;
  const facteur = cible / ref;
  const choix = [500, 700, 1000, 1500, 2000, 3000];
  const bocauxRecette = donnees.macerations.filter(b => b.recetteId === r.id).sort((a, b) => b.dateDebut.localeCompare(a.dateDebut));

  $app.innerHTML = `
    <a href="#/">← Toutes les recettes</a>
    <h1>${esc(r.emoji || "🍹")} ${esc(r.nom)}</h1>
    <div>${(r.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
    <div class="infos" style="margin-top:8px">
      <span>🥃 ${esc(r.rhum?.nom || "")}${r.rhum?.degre ? " " + r.rhum.degre + "°" : ""}</span>
      <span>⏳ ${esc(formatMaceration(r.macerationJours))}</span>
      <span>🫙 recette prévue pour ${formatVolume(ref)}</span>
    </div>

    <h2>Volume voulu</h2>
    <div class="bloc">
      <div class="volume">
        ${choix.map(v => `<button class="puce ${Math.round(cible) === v ? "active" : ""}" data-vol="${v}">${formatVolume(v)}</button>`).join("")}
        <span class="ligne" style="flex:0 0 auto;align-items:center;gap:4px">
          <input type="number" inputmode="decimal" min="0.1" step="0.1" id="vol-perso" value="${nombre(cible / 1000, 2).replace(",", ".")}"> L
        </span>
      </div>
      ${facteur !== 1 ? `<p class="aide">Quantités multipliées par ${nombre(facteur, 2)} et arrondies. <a href="#" id="vol-reset">Revenir à la recette d'origine</a></p>` : ""}
    </div>

    <h2>Ingrédients</h2>
    <div class="bloc">
      <ul class="ingr">
        ${(r.ingredients || []).map(i => `
          <li><span class="q">${esc(texteQuantite(i, facteur))}</span>
            <span>${esc(i.nom)}${i.optionnel ? ` <span class="opt">(facultatif)</span>` : ""}${i.note ? `<br><span class="opt">${esc(i.note)}</span>` : ""}</span></li>`).join("")}
      </ul>
    </div>

    ${(r.etapes || []).length ? `<h2>Préparation</h2><div class="bloc"><ol class="etapes">${r.etapes.map(e => `<li>${esc(e)}</li>`).join("")}</ol></div>` : ""}
    ${(r.suivi || []).length ? `<h2>Suivi de la macération</h2><div class="bloc"><ul class="suivi">${r.suivi.map(s => `<li><strong>Jour ${esc(s.jour)}</strong> (${esc(formatDuree(Number(s.jour)))}) : ${esc(s.action)}</li>`).join("")}</ul></div>` : ""}
    ${r.notes ? `<h2>Notes</h2><div class="bloc note">${esc(r.notes)}</div>` : ""}

    ${blocEtiquettes(r)}

    ${bocauxRecette.length ? `<h2>Mes bocaux de cette recette</h2><div class="bloc"><ul class="suivi">${bocauxRecette.map(b => `<li><a href="#/bocal/${b.id}">${esc(formatVolume(b.volume))} lancé le ${esc(dateLisible(b.dateDebut))}</a> · ${esc(STATUTS[b.statut])}${b.noteFinale ? ` · <span class="etoiles">${etoiles(b.noteFinale)}</span>` : ""}${b.verdict ? " · " + esc(VERDICTS[b.verdict]) : ""}${b.aModifier ? `<br><span class="opt">✏️ ${esc(b.aModifier)}</span>` : ""}</li>`).join("")}</ul></div>` : ""}

    <div class="actions">
      <a class="bouton" href="#/lancer/${encodeURIComponent(r.id)}">🫙 Lancer un bocal</a>
      <button class="second" id="aux-courses">🛒 Aux courses (${formatVolume(cible)})</button>
      <a class="bouton second" href="#/modifier/${encodeURIComponent(r.id)}">✏️ Modifier</a>
      <button class="second" id="dupliquer">Dupliquer</button>
      <button class="danger" id="supprimer">Supprimer</button>
    </div>
  `;
  const choisir = v => { etat.volume = v === ref ? 0 : v; localStorage.setItem("rhum-arrange.volume", etat.volume); ecranRecette(id); };
  $app.querySelectorAll("[data-vol]").forEach(b => b.addEventListener("click", () => choisir(Number(b.dataset.vol))));
  document.getElementById("vol-perso").addEventListener("change", e => {
    const l = parseFloat(String(e.target.value).replace(",", "."));
    if (l > 0) choisir(Math.round(l * 1000));
  });
  const reset = document.getElementById("vol-reset");
  if (reset) reset.addEventListener("click", e => { e.preventDefault(); choisir(ref); });
  brancherEtiquettes(r, () => ecranRecette(id));
  document.getElementById("aux-courses").addEventListener("click", () => ajouterAuxCourses(r.id, cible));
  document.getElementById("dupliquer").addEventListener("click", () => {
    const c = copie(r); delete c.etiquettes; c.nom = r.nom + " (copie)"; c.id = idUnique(c.nom);
    donnees.recettes.push(c); sauver(); location.hash = "#/modifier/" + encodeURIComponent(c.id);
  });
  document.getElementById("supprimer").addEventListener("click", () => {
    const b = document.getElementById("supprimer");
    if (b.dataset.confirme) {
      Object.values(r.etiquettes || {}).forEach(k => photos.effacer(k).catch(() => {}));
      donnees.recettes = donnees.recettes.filter(x => x.id !== id); sauver();
      toast("Recette supprimée"); location.hash = "#/";
    } else { b.dataset.confirme = "1"; b.textContent = "Confirmer la suppression"; }
  });
}

function introuvable() {
  $app.innerHTML = `<p class="vide">Recette introuvable. <a href="#/">Retour</a></p>`;
}

// ---------- Formulaire ----------
const UNITES = ["", "cl", "L", "ml", "g", "kg", "c. à s.", "c. à c.", "gousse", "bâton", "sachets", "tranche", "bouquet", "noisette", "trait", "pincée"];
const RAYONS = { rhum: "Rhum / alcool", fruits: "Fruits & légumes", epices: "Épices", sucre: "Sucres & sirops", frais: "Frais", epicerie: "Épicerie" };

function ligneIngredient(i = {}) {
  const unites = UNITES.includes(i.unite || "") ? UNITES : [...UNITES, i.unite];
  return `
    <div class="ligne-ingr">
      <input name="qte" type="number" step="any" inputmode="decimal" placeholder="Qté" value="${i.qte ?? ""}">
      <input name="qteMax" type="number" step="any" inputmode="decimal" placeholder="à…" value="${i.qteMax ?? ""}">
      <select name="unite">${unites.map(u => `<option value="${esc(u)}" ${u === (i.unite || "") ? "selected" : ""}>${esc(u || "pièce")}</option>`).join("")}</select>
      <input name="nom" placeholder="Ingrédient" list="catalogue-ingredients" value="${esc(i.nom || "")}">
      <button type="button" class="x" title="Retirer">✕</button>
      <div class="detail">
        <select name="rayon" style="width:auto">${Object.entries(RAYONS).map(([k, v]) => `<option value="${k}" ${k === (i.rayon || "fruits") ? "selected" : ""}>${v}</option>`).join("")}</select>
        <label style="margin:0;display:flex;gap:4px;align-items:center"><input type="checkbox" name="optionnel" ${i.optionnel ? "checked" : ""}> facultatif</label>
        <input name="note" placeholder="précision" value="${esc(i.note || "")}">
      </div>
    </div>`;
}

function ecranFormulaire(id) {
  const existante = id ? donnees.recettes.find(x => x.id === id) : null;
  if (id && !existante) return introuvable();
  const r = existante || {
    nom: "", emoji: "🍹", rhum: { nom: "Rhum blanc Isautier", degre: 40 }, volumeRef: 1000,
    ingredients: [{ nom: "Rhum blanc Isautier 40°", qte: 70, unite: "cl", rayon: "rhum" }, {}],
    macerationJours: { min: 90, max: 90 }, etapes: [], suivi: [], tags: [], notes: ""
  };
  const m = r.macerationJours || {};

  $app.innerHTML = `
    <a href="${existante ? "#/recette/" + encodeURIComponent(r.id) : "#/"}">← Annuler</a>
    <h1>${existante ? "Modifier la recette" : "Nouvelle recette"}</h1>
    <form id="form">
      <div class="ligne">
        <div style="flex:0 0 70px"><label>Emoji</label><input name="emoji" value="${esc(r.emoji || "")}"></div>
        <div><label>Nom</label><input name="nom" required value="${esc(r.nom)}"></div>
      </div>
      <div class="ligne">
        <div><label>Rhum de base</label><input name="rhumNom" value="${esc(r.rhum?.nom || "")}"></div>
        <div style="flex:0 0 90px"><label>Degré</label><input name="rhumDegre" type="number" step="any" value="${esc(r.rhum?.degre ?? "")}"></div>
      </div>
      <label>Volume final du bocal pour ces quantités (en litres)</label>
      <input name="volumeRef" type="number" step="0.05" min="0.1" value="${(r.volumeRef || 1000) / 1000}">

      <label>Ingrédients</label>
      <p class="aide">Qté, puis « à… » si c'est une fourchette (ex. 2 à 3). Le rayon servira pour la liste de courses.</p>
      <datalist id="catalogue-ingredients">${catalogue().map(e => `<option value="${esc(e.nom)}">`).join("")}</datalist>
      <p class="aide">Choisis de préférence un ingrédient déjà connu dans la liste proposée : la liste de courses les additionne. Mets les détails (« fendue », « bien mûres »…) dans « précision ».</p>
      <div id="ingredients">${(r.ingredients || []).map(ligneIngredient).join("")}</div>
      <button type="button" class="second petit" id="ajout-ingr">+ Ingrédient</button>

      <label>Durée de macération (jours)</label>
      <div class="ligne">
        <input name="macMin" type="number" min="0" placeholder="mini" value="${m.min ?? ""}">
        <input name="macMax" type="number" min="0" placeholder="maxi" value="${m.max ?? ""}">
      </div>
      <p class="aide">30 jours = 1 mois, 90 jours = 3 mois.</p>

      <label>Tags (séparés par des virgules)</label>
      <input name="tags" value="${esc((r.tags || []).join(", "))}" placeholder="gourmand, fruité, épicé…">
      <p class="aide">Existants : ${tousLesTags().map(esc).join(", ")}</p>

      <label>Préparation (une étape par ligne)</label>
      <textarea name="etapes" rows="6">${esc((r.etapes || []).join("\n"))}</textarea>

      <label>Rappels de suivi (une ligne par rappel : « jour : action »)</label>
      <textarea name="suivi" rows="4" placeholder="15 : goûter et retirer la cannelle">${esc((r.suivi || []).map(s => `${s.jour} : ${s.action}`).join("\n"))}</textarea>

      <label>Étiquette : texte après « RHUM » (vide = nom de la recette)</label>
      <input name="etiquetteTexte" value="${esc(r.etiquetteTexte || "")}" placeholder="${esc(String(r.nom || "").toUpperCase())}">
      <label>Étiquette : illustration</label>
      <input name="etiquetteIllustration" value="${esc(r.etiquetteIllustration || "")}" placeholder="ex. marrons rôtis et gousses de vanille">

      <label>Notes</label>
      <textarea name="notes" rows="4">${esc(r.notes || "")}</textarea>

      <div class="actions"><button type="submit">Enregistrer</button></div>
    </form>
  `;
  const zone = document.getElementById("ingredients");
  const cat = catalogue();
  const brancher = () => {
    zone.querySelectorAll(".x").forEach(b => b.onclick = () => b.closest(".ligne-ingr").remove());
    zone.querySelectorAll("[name=nom]").forEach(inp => inp.onchange = () => {
      const e = cat.find(x => sansAccent(x.nom) === sansAccent(inp.value.trim()));
      if (e) { inp.value = e.nom; inp.closest(".ligne-ingr").querySelector("[name=rayon]").value = e.rayon; }
    });
  };
  brancher();
  document.getElementById("ajout-ingr").addEventListener("click", () => {
    zone.insertAdjacentHTML("beforeend", ligneIngredient()); brancher();
  });

  document.getElementById("form").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target;
    const num = v => { const n = parseFloat(String(v).replace(",", ".")); return isNaN(n) ? null : n; };
    const ingredients = [...zone.querySelectorAll(".ligne-ingr")].map(l => {
      const g = n => l.querySelector(`[name=${n}]`);
      const ing = { nom: g("nom").value.trim(), qte: num(g("qte").value), unite: g("unite").value, rayon: g("rayon").value };
      const mx = num(g("qteMax").value); if (mx != null) ing.qteMax = mx;
      if (g("optionnel").checked) ing.optionnel = true;
      if (g("note").value.trim()) ing.note = g("note").value.trim();
      return ing;
    }).filter(i => i.nom);
    const nouvelle = {
      ...r,
      nom: f.nom.value.trim(),
      emoji: f.emoji.value.trim() || "🍹",
      rhum: { nom: f.rhumNom.value.trim(), degre: num(f.rhumDegre.value) },
      volumeRef: Math.round((num(f.volumeRef.value) || 1) * 1000),
      ingredients,
      macerationJours: { min: num(f.macMin.value) || 0, max: num(f.macMax.value) || num(f.macMin.value) || 0 },
      tags: f.tags.value.split(",").map(t => t.trim().toLowerCase()).filter(Boolean),
      etapes: f.etapes.value.split("\n").map(s => s.trim()).filter(Boolean),
      suivi: f.suivi.value.split("\n").map(s => s.trim()).filter(Boolean).map(s => {
        const mm = s.match(/^(\d+)\s*[:\-–]\s*(.*)$/);
        return mm ? { jour: Number(mm[1]), action: mm[2] } : { jour: 0, action: s };
      }),
      notes: f.notes.value.trim(),
      etiquetteTexte: f.etiquetteTexte.value.trim(),
      etiquetteIllustration: f.etiquetteIllustration.value.trim()
    };
    if (existante) {
      donnees.recettes[donnees.recettes.indexOf(existante)] = nouvelle;
    } else {
      nouvelle.id = idUnique(nouvelle.nom);
      donnees.recettes.push(nouvelle);
    }
    sauver();
    toast("Recette enregistrée");
    location.hash = "#/recette/" + encodeURIComponent(nouvelle.id);
  });
}

// ---------- Réglages : sauvegarde / import ----------
function ecranReglages() {
  $app.innerHTML = `
    <a href="#/">← Retour</a>
    <h1>Réglages</h1>
    <h2>Synchro téléphone et PC</h2>
    <div class="bloc">${blocSync()}</div>
    <h2>Notifications</h2>
    <div class="bloc">${blocNotifs()}</div>
    <h2>Sauvegarde</h2>
    <div class="bloc">
      <p>Tes recettes, bocaux et photos sont enregistrés dans ce navigateur, sur cet appareil. Pense à faire une sauvegarde de temps en temps, ou pour passer du téléphone au PC.</p>
      <div class="actions">
        <button id="exporter">💾 Télécharger une sauvegarde</button>
        <label class="bouton second" style="margin:0;color:var(--accent)">📂 Importer une sauvegarde<input type="file" id="importer" accept=".json,application/json" hidden></label>
      </div>
    </div>
    <h2>Ingrédients</h2>
    <div class="bloc">
      <p>Tous les ingrédients de tes recettes. Renomme-en un pour le changer partout ; donne-lui le nom d'un autre pour les fusionner (ils seront additionnés dans la liste de courses).</p>
      <ul class="catalogue">
        ${catalogue().map(e => `<li>
          <input value="${esc(e.nom)}" data-article="${esc(e.nom)}">
          <span class="aide">${e.recettes.length} recette${e.recettes.length > 1 ? "s" : ""}</span>
        </li>`).join("")}
      </ul>
    </div>
    <h2>Intelligence artificielle (Gemini)</h2>
    <div class="bloc">
      <p>Ta clé Gemini sert aux <strong>idées et à l'écriture de recettes</strong> (onglet Recettes → ✨). C'est <strong>gratuit</strong> si la facturation n'est pas activée sur le projet Google de ta clé : le mieux est d'en créer une nouvelle dans un nouveau projet sur <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>.</p>
      <p class="aide">La clé reste uniquement sur cet appareil (ni dans le code, ni dans la synchro). À saisir sur chaque appareil.</p>
      <label>Clé API Gemini</label>
      <input id="gemini-cle" type="password" autocomplete="off" placeholder="AIza…" value="${esc(localStorage.getItem("rhum-arrange.gemini-cle") || "")}">
      <label style="display:flex;gap:8px;align-items:center;margin-top:14px;color:var(--texte)"><input type="checkbox" id="images-payantes" style="width:auto" ${localStorage.getItem("rhum-arrange.images-payantes") === "1" ? "checked" : ""}> Autoriser aussi la génération d'étiquettes ici (payante)</label>
      <label>Modèle pour les étiquettes (payant)</label>
      <select id="gemini-modele">
        ${[["gemini-3.1-flash-image", "Nano Banana 2 (recommandé, ~0,07 $ l'image)"], ["gemini-3.1-flash-lite-image", "Nano Banana 2 Lite (moins cher, ~0,03 $)"], ["gemini-3-pro-image", "Nano Banana Pro (le plus précis, ~0,13 $)"]]
          .map(([v, t]) => `<option value="${v}" ${v === (localStorage.getItem("rhum-arrange.gemini-modele") || "gemini-3.1-flash-image") ? "selected" : ""}>${t}</option>`).join("")}
      </select>
      <div class="actions"><button id="gemini-ok">Enregistrer</button><button class="second" id="gemini-effacer">Effacer la clé</button></div>
    </div>
    <h2>Recettes de base</h2>
    <div class="bloc">
      <p>Rajoute les recettes d'origine qui manquent (celles supprimées par erreur). Tes recettes modifiées ne sont pas touchées.</p>
      <div class="actions"><button class="second" id="restaurer">Rajouter les recettes manquantes</button></div>
    </div>
    <p class="aide">${donnees.recettes.length} recettes · ${donnees.macerations.length} bocaux · version ${VERSION}</p>
  `;
  brancherSync();
  brancherNotifs();
  $app.querySelectorAll("[data-article]").forEach(inp => inp.addEventListener("change", () => {
    const ancien = inp.dataset.article, nouveau = inp.value.trim();
    if (!nouveau || nouveau === ancien) { inp.value = ancien; return; }
    const cible = catalogue().find(e => sansAccent(e.nom) === sansAccent(nouveau));
    let n = 0;
    donnees.recettes.forEach(r => (r.ingredients || []).forEach(i => {
      if (sansAccent(i.nom) === sansAccent(ancien)) { i.nom = cible ? cible.nom : nouveau; if (cible) i.rayon = cible.rayon; n++; }
    }));
    sauver(); toast(cible ? `Fusionné avec « ${cible.nom} » (${n})` : `Renommé dans ${n} recette(s)`); ecranReglages();
  }));
  document.getElementById("gemini-ok").addEventListener("click", () => {
    const cle = document.getElementById("gemini-cle").value.trim();
    if (cle) localStorage.setItem("rhum-arrange.gemini-cle", cle); else localStorage.removeItem("rhum-arrange.gemini-cle");
    localStorage.setItem("rhum-arrange.gemini-modele", document.getElementById("gemini-modele").value);
    localStorage.setItem("rhum-arrange.images-payantes", document.getElementById("images-payantes").checked ? "1" : "0");
    sessionStorage.removeItem("rhum-arrange.ia-modeles");
    toast(cle ? "Clé enregistrée sur cet appareil" : "Clé effacée");
  });
  document.getElementById("gemini-effacer").addEventListener("click", () => {
    localStorage.removeItem("rhum-arrange.gemini-cle"); document.getElementById("gemini-cle").value = ""; toast("Clé effacée");
  });
  document.getElementById("exporter").addEventListener("click", async () => {
    let lesPhotos = {};
    try { lesPhotos = await photos.tout(); } catch (e) { /* pas de photos */ }
    const blob = new Blob([JSON.stringify({ ...donnees, photos: lesPhotos }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `rhum-arrange-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  document.getElementById("importer").addEventListener("change", async e => {
    const fichier = e.target.files[0]; if (!fichier) return;
    try {
      const d = JSON.parse(await fichier.text());
      if (!Array.isArray(d.recettes)) throw new Error("format");
      let ajout = 0, maj = 0;
      d.recettes.forEach(r => {
        const i = donnees.recettes.findIndex(x => x.id === r.id);
        if (i >= 0) { donnees.recettes[i] = r; maj++; } else { donnees.recettes.push(r); ajout++; }
      });
      if (Array.isArray(d.macerations)) {
        d.macerations.forEach(b => {
          const i = donnees.macerations.findIndex(x => x.id === b.id);
          if (i >= 0) donnees.macerations[i] = b; else donnees.macerations.push(b);
        });
      }
      if (d.courses && !Array.isArray(d.courses)) donnees.courses = d.courses;
      if (d.photos) for (const [k, v] of Object.entries(d.photos)) await photos.ecrire(k, v).catch(() => {});
      if (Array.isArray(d.courses)) donnees.courses = d.courses;
      sauver();
      toast(`${ajout} ajoutée(s), ${maj} mise(s) à jour`);
      ecranReglages();
    } catch (err) { toast("Fichier non reconnu"); }
  });
  document.getElementById("restaurer").addEventListener("click", () => {
    let n = 0;
    window.RECETTES_INITIALES.forEach(r => {
      if (!donnees.recettes.some(x => x.id === r.id)) { donnees.recettes.push(copie(r)); n++; }
    });
    sauver(); toast(n ? `${n} recette(s) rajoutée(s)` : "Rien ne manquait"); ecranReglages();
  });
}

// ---------- Réglages : synchro ----------
function blocSync() {
  if (!Sync.configure()) return `<p>La synchro n'est pas encore branchée sur ton projet Supabase.</p>`;
  if (Sync.session) return `
    <p>✅ Connecté : <strong>${esc(Sync.session.user.email || "")}</strong></p>
    <p class="aide" id="sync-etat">${esc(Sync.etat)}</p>
    <div class="actions"><button id="sync-maintenant">🔄 Synchroniser maintenant</button><button class="second" id="sync-sortir">Se déconnecter</button></div>`;
  return `
    <p>Connecte-toi avec le même compte sur ton téléphone et ton PC : tout sera identique des deux côtés.</p>
    <form id="sync-form">
      <label>E-mail</label><input name="email" type="email" autocomplete="username" required>
      <label>Mot de passe</label><input name="mdp" type="password" autocomplete="current-password" minlength="6" required>
      <div class="actions"><button type="submit">Se connecter</button><button type="button" class="second" id="sync-creer">Créer mon compte</button></div>
      <p class="aide" id="sync-etat">${esc(Sync.etat)}</p>
    </form>`;
}
function brancherSync() {
  const f = document.getElementById("sync-form");
  const go = async creer => {
    if (!f.reportValidity()) return;
    document.getElementById("sync-etat").textContent = "Connexion…";
    try { await Sync.connexion(f.email.value.trim(), f.mdp.value, creer); toast("Connecté !"); setTimeout(ecranReglages, 300); }
    catch (e) { document.getElementById("sync-etat").textContent = e.message; }
  };
  if (f) {
    f.addEventListener("submit", e => { e.preventDefault(); go(false); });
    document.getElementById("sync-creer").addEventListener("click", () => go(true));
  }
  const m = document.getElementById("sync-maintenant"); if (m) m.addEventListener("click", () => Sync.synchroniser());
  const d = document.getElementById("sync-sortir"); if (d) d.addEventListener("click", async () => { await Sync.deconnexion(); ecranReglages(); });
}

// ---------- Navigation ----------
function router() {
  const [, ecran, ...reste] = (location.hash || "#/").split("/");
  const param = reste.join("/");
  const p = param ? decodeURIComponent(param) : null;
  window.scrollTo(0, 0);
  document.querySelectorAll("[data-onglet]").forEach(a => a.classList.toggle("actif",
    a.dataset.onglet === (["bocaux", "bocal", "lancer", "stats"].includes(ecran) ? "bocaux" : ecran === "courses" ? "courses" : "recettes")));
  majBadge();
  if (ecran === "recette") return ecranRecette(p);
  if (ecran === "modifier") return ecranFormulaire(p);
  if (ecran === "nouvelle") return ecranFormulaire(null);
  if (ecran === "reglages") return ecranReglages();
  if (ecran === "lancer") return ecranLancer(p);
  if (ecran === "bocaux") return ecranBocaux();
  if (ecran === "bocal") return ecranBocal(p);
  if (ecran === "courses") return ecranCourses();
  if (ecran === "partage") return ecranPartage(param);
  if (ecran === "stats") return ecranStats();
  if (ecran === "idees") return ecranIdees();
  ecranListe();
}
window.addEventListener("hashchange", router);
router();
if (typeof Sync !== "undefined") Sync.demarrer();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
