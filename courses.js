"use strict";
// Étape 3 : liste de courses.
// donnees.courses = { selection: [{ id, recetteId, volume }], coches: [clé…], extras: [{ id, nom, rayon }] }
// La liste est recalculée à chaque affichage à partir des recettes choisies :
// les ingrédients identiques sont additionnés (ex. 3 gousses de vanille pour 3 recettes).

const ORDRE_RAYONS = ["rhum", "fruits", "epices", "sucre", "frais", "epicerie", "autre"];
const NOMS_RAYONS = { rhum: "🥃 Rhum & alcool", fruits: "🍋 Fruits & légumes", epices: "🌿 Épices", sucre: "🍯 Sucres & sirops", frais: "🧈 Frais", epicerie: "🛒 Épicerie", autre: "📝 Divers" };

function courses() {
  if (!donnees.courses || Array.isArray(donnees.courses)) donnees.courses = { selection: [], coches: [], extras: [] };
  const c = donnees.courses;
  c.selection = c.selection || []; c.coches = c.coches || []; c.extras = c.extras || [];
  return c;
}

// Clé d'un ingrédient pour le regrouper avec ses semblables :
// nom sans parenthèses, sans accents, sans « (compléter…) » ; + famille d'unité.
function familleUnite(u) {
  const ul = (u || "").trim().toLowerCase();
  if (VOLUMES[ul]) return "vol";
  if (ul === "g" || ul === "kg") return "masse";
  return ul;
}
// Une ligne par article (même nom), quelles que soient les unités.
function cleIngredient(i) {
  return sansAccent(String(i.nom).replace(/\([^)]*\)/g, "")).replace(/[^a-z0-9°]+/g, " ").trim();
}
function enBase(q, u) {   // ml pour les volumes, g pour les masses, sinon tel quel
  const ul = (u || "").trim().toLowerCase();
  if (VOLUMES[ul]) return q * VOLUMES[ul];
  if (ul === "kg") return q * 1000;
  return q;
}
function texteBase(q, famille, unite) {
  if (famille === "vol") return formatVolume(q);
  if (famille === "masse") return q >= 1000 ? nombre(q / 1000, 2) + " kg" : (q >= 50 ? Math.round(q / 5) * 5 : Math.round(q)) + " g";
  const n = fraction(arrondiDemi(q));
  return unite ? `${n} ${unite}` : n;
}

function calculerListe() {
  const c = courses();
  const lignes = new Map();
  c.selection.forEach(s => {
    const r = donnees.recettes.find(x => x.id === s.recetteId);
    if (!r) return;
    const facteur = (s.volume || r.volumeRef || 1000) / (r.volumeRef || 1000);
    (r.ingredients || []).forEach(i => {
      const cle = cleIngredient(i);
      let l = lignes.get(cle);
      if (!l) {
        l = { cle, nom: String(i.nom).trim(), rayon: i.rayon || "autre", parts: {}, sansQte: false, optionnel: true, recettes: [] };
        lignes.set(cle, l);
      }
      if (i.qte == null || i.qte === "") l.sansQte = true;
      else {
        const fam = familleUnite(i.unite);
        const part = l.parts[fam] || (l.parts[fam] = { famille: fam, unite: i.unite || "", min: 0, max: 0 });
        part.min += enBase(i.qte, i.unite) * facteur;
        part.max += enBase(i.qteMax != null && i.qteMax !== "" ? i.qteMax : i.qte, i.unite) * facteur;
      }
      if (!i.optionnel) l.optionnel = false;
      if (!l.recettes.includes(r.nom)) l.recettes.push(r.nom);
    });
  });
  c.extras.forEach(e => lignes.set("extra|" + e.id, {
    cle: "extra|" + e.id, nom: e.nom, rayon: e.rayon || "autre", extra: e.id, parts: {}, sansQte: true, recettes: []
  }));
  return [...lignes.values()];
}
function textePart(p) {
  const a = texteBase(p.min, p.famille, p.unite), b = texteBase(p.max, p.famille, p.unite);
  if (a === b) return a;
  const ua = a.split(" ").slice(1).join(" "), ub = b.split(" ").slice(1).join(" ");
  return ua && ua === ub ? `${a.split(" ")[0]} à ${b}` : `${a} à ${b}`;
}
function texteLigne(l) {
  // ordre : volumes, masses, puis le reste (pièces, cuillères…)
  const ps = Object.values(l.parts || {}).filter(p => p.min > 0)
    .sort((a, b) => ["vol", "masse"].indexOf(b.famille) - ["vol", "masse"].indexOf(a.famille));
  return ps.map(textePart).join(" + ");
}
function bouteilles(l) {
  const v = (l.parts || {}).vol;
  if (l.rayon !== "rhum" || !v || v.min < 700) return "";
  const n70 = Math.ceil(v.max / 700), n1 = Math.ceil(v.max / 1000);
  return `soit ${n70} bouteille${n70 > 1 ? "s" : ""} de 70 cl ou ${n1} de 1 L`;
}

// ---------- Écran ----------
function ecranCourses() {
  const c = courses();
  const liste = calculerListe();
  const reste = liste.filter(l => !c.coches.includes(l.cle)).length;
  const parRayon = ORDRE_RAYONS.map(ry => [ry, liste.filter(l => l.rayon === ry)
    .sort((a, b) => (c.coches.includes(a.cle) - c.coches.includes(b.cle)) || a.nom.localeCompare(b.nom, "fr"))])
    .filter(([, ls]) => ls.length);
  const dispo = [...donnees.recettes].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

  $app.innerHTML = `
    <h1>Liste de courses</h1>
    <h2>Recettes à préparer</h2>
    <div class="bloc">
      ${c.selection.length ? `<ul class="selection">${c.selection.map(s => {
        const r = donnees.recettes.find(x => x.id === s.recetteId);
        if (!r) return "";
        return `<li>
          <span class="nom">${esc(r.emoji || "🍹")} ${esc(r.nom)}</span>
          <span class="ligne" style="flex:0 0 auto;align-items:center;gap:4px">
            <input type="number" step="0.1" min="0.1" inputmode="decimal" data-vol-sel="${s.id}" value="${(s.volume || r.volumeRef || 1000) / 1000}" style="width:70px"> L
          </span>
          <button class="lien-x" data-retirer="${s.id}" title="Retirer">✕</button>
        </li>`;
      }).join("")}</ul>` : `<p class="aide" style="margin-top:0">Aucune recette choisie. Ajoute-en ici ou avec le bouton « 🛒 Aux courses » d'une recette.</p>`}
      <div class="ligne" style="margin-top:10px">
        <select id="ajout-recette">
          <option value="">+ Ajouter une recette…</option>
          ${dispo.map(r => `<option value="${esc(r.id)}">${esc(r.emoji || "")} ${esc(r.nom)}</option>`).join("")}
        </select>
      </div>
    </div>

    <h2>À acheter ${liste.length ? `<span class="aide">(${reste} sur ${liste.length})</span>` : ""}</h2>
    ${liste.length ? parRayon.map(([ry, ls]) => `
      <div class="bloc rayon">
        <div class="titre-rayon">${NOMS_RAYONS[ry] || ry}</div>
        <ul class="achats">
          ${ls.map(l => {
            const coche = c.coches.includes(l.cle);
            const q = texteLigne(l);
            const bt = bouteilles(l);
            return `<li class="${coche ? "coche" : ""}">
              <label>
                <input type="checkbox" data-coche="${esc(l.cle)}" ${coche ? "checked" : ""}>
                <span>
                  ${q ? `<strong>${esc(q)}</strong> ` : ""}${esc(l.nom)}${l.optionnel ? ` <span class="opt">(facultatif)</span>` : ""}
                  ${l.sansQte && q ? ` <span class="opt">+ selon recette</span>` : ""}
                  ${bt ? `<br><span class="opt">${esc(bt)}</span>` : ""}
                  ${l.recettes.length > 1 ? `<br><span class="opt">pour ${esc(l.recettes.join(", "))}</span>` : ""}
                </span>
              </label>
              ${l.extra ? `<button class="lien-x" data-extra="${l.extra}" title="Retirer">✕</button>` : ""}
            </li>`;
          }).join("")}
        </ul>
      </div>`).join("") : `<p class="vide">La liste est vide.</p>`}

    <form id="form-extra" class="ligne" style="margin-top:12px">
      <input name="nom" placeholder="Ajouter un article (bocal, filtre à café…)">
      <button type="submit" style="flex:0 0 auto">Ajouter</button>
    </form>

    ${liste.length ? `
    <div class="actions">
      <button id="partager">📤 Envoyer la liste</button>
      <button class="second" id="decocher">Tout décocher</button>
      <button class="danger" id="vider">Vider la liste</button>
    </div>` : ""}
  `;

  const maj = () => { sauver(); ecranCourses(); };
  document.getElementById("ajout-recette").addEventListener("change", e => {
    if (e.target.value) ajouterAuxCourses(e.target.value);
    ecranCourses();
  });
  $app.querySelectorAll("[data-vol-sel]").forEach(inp => inp.addEventListener("change", () => {
    const s = c.selection.find(x => x.id === inp.dataset.volSel);
    const l = parseFloat(String(inp.value).replace(",", "."));
    if (s && l > 0) { s.volume = Math.round(l * 1000); maj(); }
  }));
  $app.querySelectorAll("[data-retirer]").forEach(b => b.addEventListener("click", () => {
    c.selection = c.selection.filter(x => x.id !== b.dataset.retirer); maj();
  }));
  $app.querySelectorAll("[data-coche]").forEach(cb => cb.addEventListener("change", () => {
    c.coches = c.coches.filter(k => k !== cb.dataset.coche);
    if (cb.checked) c.coches.push(cb.dataset.coche);
    maj();
  }));
  $app.querySelectorAll("[data-extra]").forEach(b => b.addEventListener("click", () => {
    c.extras = c.extras.filter(x => x.id !== b.dataset.extra); maj();
  }));
  document.getElementById("form-extra").addEventListener("submit", e => {
    e.preventDefault();
    const nom = e.target.nom.value.trim(); if (!nom) return;
    c.extras.push({ id: "x" + Date.now().toString(36), nom, rayon: "autre" }); maj();
  });
  const bt = id => document.getElementById(id);
  if (bt("decocher")) bt("decocher").addEventListener("click", () => { c.coches = []; maj(); });
  if (bt("vider")) bt("vider").addEventListener("click", () => {
    const b = bt("vider");
    if (!b.dataset.confirme) { b.dataset.confirme = "1"; b.textContent = "Confirmer"; return; }
    donnees.courses = { selection: [], coches: [], extras: [] }; maj();
  });
  if (bt("partager")) bt("partager").addEventListener("click", async () => {
    const texte = texteCourses(liste, c);
    try {
      if (navigator.share) await navigator.share({ title: "Courses · Les arrangés de JB", text: texte });
      else { await navigator.clipboard.writeText(texte); toast("Liste copiée"); }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      try { await navigator.clipboard.writeText(texte); toast("Liste copiée"); } catch { toast("Impossible de partager"); }
    }
  });
}

function texteCourses(liste, c) {
  const lignes = ["🛒 Courses · Les arrangés de JB", ""];
  ORDRE_RAYONS.forEach(ry => {
    const ls = liste.filter(l => l.rayon === ry && !c.coches.includes(l.cle));
    if (!ls.length) return;
    lignes.push(NOMS_RAYONS[ry]);
    ls.forEach(l => {
      const q = texteLigne(l);
      lignes.push(`☐ ${q ? q + " " : ""}${l.nom}${l.optionnel ? " (facultatif)" : ""}`);
    });
    lignes.push("");
  });
  return lignes.join("\n").trim();
}

function ajouterAuxCourses(recetteId, volume) {
  const r = donnees.recettes.find(x => x.id === recetteId);
  if (!r) return;
  courses().selection.push({ id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), recetteId, volume: volume || r.volumeRef || 1000 });
  sauver();
  toast(`${r.nom} ajouté aux courses`);
}
