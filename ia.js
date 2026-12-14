"use strict";
// Idées et création de recettes avec Gemini (texte).
// Clé de Jb saisie dans les Réglages, gardée sur l'appareil uniquement.
// Les modèles « flash » ont un niveau gratuit tant que la facturation n'est pas activée sur le projet Google de la clé.

const IA = (() => {
  const API = "https://generativelanguage.googleapis.com/v1beta";
  const cle = () => localStorage.getItem("rhum-arrange.gemini-cle") || "";

  // Choisit les modèles texte « flash » disponibles, du plus récent au plus ancien.
  async function modeles() {
    const memo = sessionStorage.getItem("rhum-arrange.ia-modeles");
    if (memo) return JSON.parse(memo);
    const rep = await fetch(`${API}/models?pageSize=200`, { headers: { "x-goog-api-key": cle() } });
    const j = await rep.json().catch(() => ({}));
    if (!rep.ok) throw erreur(rep.status, j);
    const version = n => (n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1] * 1;
    const liste = (j.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map(m => m.name.replace("models/", ""))
      .filter(n => /^gemini-[\d.]+-flash/.test(n) && !/image|tts|audio|live|embed|exp|thinking/.test(n))
      .sort((a, b) => version(b) - version(a) || /lite/.test(a) - /lite/.test(b) || /preview/.test(a) - /preview/.test(b));
    if (!liste.length) throw new Error("Aucun modèle Gemini texte disponible avec cette clé.");
    sessionStorage.setItem("rhum-arrange.ia-modeles", JSON.stringify(liste));
    return liste;
  }

  function erreur(status, j) {
    const msg = j?.error?.message || "erreur " + status;
    if (status === 400 && /api key/i.test(msg)) return new Error("Clé Gemini refusée : vérifie-la dans les Réglages.");
    if (status === 403) return new Error("Cette clé n'a pas accès à Gemini (API non activée sur son projet ?).");
    return Object.assign(new Error("Gemini : " + msg), { status });
  }

  async function appeler(prompt, schema) {
    if (!cle()) throw new Error("Ajoute ta clé Gemini dans les Réglages ⚙️ pour utiliser les idées.");
    const liste = await modeles();
    let derniere;
    for (const m of liste.slice(0, 4)) {
      const rep = await fetch(`${API}/models/${m}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": cle() },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0.9 }
        })
      });
      const j = await rep.json().catch(() => ({}));
      if (rep.ok) {
        const texte = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("");
        try { return JSON.parse(texte); } catch { derniere = new Error("Réponse de Gemini illisible, réessaie."); continue; }
      }
      derniere = erreur(rep.status, j);
      if (![404, 429, 500, 503].includes(rep.status)) throw derniere;   // autre modèle seulement si indisponible / quota
    }
    if (derniere?.status === 429) throw new Error("Quota gratuit Gemini atteint pour le moment : réessaie dans quelques minutes (ou demain).");
    throw derniere;
  }

  function contexte() {
    const mois = new Date().toLocaleDateString("fr-FR", { month: "long" });
    const mesRecettes = donnees.recettes.map(r => `${r.nom} (${(r.tags || []).join(", ")})`).join(" ; ");
    const notes = donnees.macerations.filter(b => b.noteFinale || b.verdict)
      .map(b => `${b.nom} : ${b.noteFinale || "?"}/5${b.verdict ? ", " + VERDICTS[b.verdict] : ""}${b.aModifier ? " (" + b.aModifier + ")" : ""}`).join(" ; ");
    const articles = catalogue().map(e => e.nom).join(", ");
    return `Tu aides Jb à créer des rhums arrangés maison pour « Les arrangés de JB ».
Règles de Jb : toujours du Rhum Isautier 40° (70 cl dans un bocal de 1 L, sauf grand format). Il prépare souvent des versions gourmandes, fruitées ou épicées.
Nous sommes en ${mois} : privilégie des ingrédients de saison faciles à trouver en France.
Ses recettes actuelles : ${mesRecettes}.
${notes ? "Ses avis sur ses bocaux : " + notes + "." : ""}
Noms d'ingrédients déjà utilisés (réutilise exactement ces noms quand c'est le même produit) : ${articles}.`;
  }

  const SCHEMA_IDEES = {
    type: "ARRAY",
    items: { type: "OBJECT", properties: {
      nom: { type: "STRING" }, emoji: { type: "STRING" }, description: { type: "STRING" },
      tags: { type: "ARRAY", items: { type: "STRING" } }
    }, required: ["nom", "emoji", "description", "tags"] }
  };
  const SCHEMA_RECETTE = {
    type: "OBJECT",
    properties: {
      nom: { type: "STRING" }, emoji: { type: "STRING" },
      tags: { type: "ARRAY", items: { type: "STRING" } },
      volumeRefMl: { type: "INTEGER" },
      macerationJoursMin: { type: "INTEGER" }, macerationJoursMax: { type: "INTEGER" },
      ingredients: { type: "ARRAY", items: { type: "OBJECT", properties: {
        nom: { type: "STRING" }, qte: { type: "NUMBER" }, qteMax: { type: "NUMBER" },
        unite: { type: "STRING", enum: ["", "cl", "L", "ml", "g", "kg", "c. à s.", "c. à c.", "sachets", "tranche", "bouquet", "noisette", "trait", "pincée", "cm"] },
        rayon: { type: "STRING", enum: ["rhum", "fruits", "epices", "sucre", "frais", "epicerie"] },
        optionnel: { type: "BOOLEAN" }, note: { type: "STRING" }
      }, required: ["nom", "qte", "unite", "rayon"] } },
      etapes: { type: "ARRAY", items: { type: "STRING" } },
      suivi: { type: "ARRAY", items: { type: "OBJECT", properties: { jour: { type: "INTEGER" }, action: { type: "STRING" } }, required: ["jour", "action"] } },
      notes: { type: "STRING" },
      etiquetteTexte: { type: "STRING" }, etiquetteIllustration: { type: "STRING" }
    },
    required: ["nom", "emoji", "tags", "volumeRefMl", "macerationJoursMin", "macerationJoursMax", "ingredients", "etapes", "suivi", "notes", "etiquetteTexte", "etiquetteIllustration"]
  };

  async function idees(envie) {
    return appeler(`${contexte()}

Propose 6 idées de rhums arrangés NOUVELLES (différentes de ses recettes actuelles).
${envie ? "Son envie du moment : " + envie : "Varie les styles (gourmand, fruité, épicé, agrumes…)."}
Pour chaque idée : un nom court, un emoji, une description d'une phrase qui donne envie (ingrédients principaux et goût), et 1 à 3 tags en minuscules parmi : gourmand, fruité, épicé, agrumes, frais, tropical, caramélisé, floral.`, SCHEMA_IDEES);
  }

  async function recette(demande, base) {
    return appeler(`${contexte()}

${base ? `Voici une recette déjà proposée (JSON) : ${JSON.stringify(base)}
Modifie-la selon cette demande de Jb : ${demande}` : `Écris la recette complète de : ${demande}`}

Contraintes :
- Bocal de 1 L (volumeRefMl = 1000) avec 70 cl de Rhum Isautier 40° en premier ingrédient (nom exact « Rhum Isautier 40° », unite « cl », rayon « rhum »), sauf demande contraire.
- Quantités précises et réalistes pour un rhum arrangé maison ; sucre modéré.
- Étapes courtes, tutoiement, ton simple.
- suivi : rappels datés en jours depuis la mise en bocal (goûter, retirer une épice qui domine, secouer, filtrer, prêt).
- notes : conseils de dégustation en une ou deux phrases.
- etiquetteTexte : nom en majuscules pour l'étiquette, style « POMME - CANNELLE ».
- etiquetteIllustration : ce qu'il faut dessiner sur l'étiquette (ex. « marrons rôtis et gousses de vanille »).`, SCHEMA_RECETTE);
  }

  // Transforme la réponse de Gemini en recette de l'appli.
  function versRecette(g) {
    return {
      nom: g.nom, emoji: g.emoji || "🍹", rhum: { nom: "Rhum Isautier", degre: 40 },
      volumeRef: g.volumeRefMl || 1000,
      ingredients: (g.ingredients || []).map(i => {
        const e = catalogue().find(x => sansAccent(x.nom) === sansAccent(i.nom));
        const ing = { nom: e ? e.nom : i.nom, qte: i.qte, unite: i.unite || "", rayon: e ? e.rayon : i.rayon };
        if (i.qteMax && i.qteMax !== i.qte) ing.qteMax = i.qteMax;
        if (i.optionnel) ing.optionnel = true;
        if (i.note) ing.note = i.note;
        return ing;
      }),
      macerationJours: { min: g.macerationJoursMin || 90, max: Math.max(g.macerationJoursMax || 0, g.macerationJoursMin || 90) },
      etapes: g.etapes || [], suivi: (g.suivi || []).sort((a, b) => a.jour - b.jour),
      tags: (g.tags || []).map(t => t.toLowerCase()), notes: g.notes || "",
      etiquetteTexte: g.etiquetteTexte || "", etiquetteIllustration: g.etiquetteIllustration || "",
      creeAvec: "Gemini"
    };
  }

  return { idees, recette, versRecette, cle };
})();

// ---------- Écran « Idées » ----------
const etatIdees = { envie: "", liste: [], brouillon: null, brut: null };

function ecranIdees() {
  if (!IA.cle()) {
    $app.innerHTML = `
      <a href="#/">← Recettes</a>
      <h1>✨ Idées de recettes</h1>
      <div class="bloc"><p>Pour demander des idées et faire écrire des recettes, ajoute ta clé Gemini dans les <a href="#/reglages">Réglages ⚙️</a>.</p></div>`;
    return;
  }
  if (etatIdees.brouillon) return ecranBrouillon();
  $app.innerHTML = `
    <a href="#/">← Recettes</a>
    <h1>✨ Idées de recettes</h1>
    <div class="bloc">
      <label style="margin-top:0">Ton envie (facultatif)</label>
      <input id="envie" value="${esc(etatIdees.envie)}" placeholder="ex. gourmand pour Noël, avec des agrumes, sans cannelle…">
      <div class="actions" style="margin-bottom:0"><button id="chercher">💡 Me proposer des idées</button></div>
    </div>
    <div id="zone-idees">${listeIdees()}</div>
    <h2>Ou décris directement ta recette</h2>
    <div class="bloc">
      <input id="demande" placeholder="ex. rhum mangue passion vanille, pas trop sucré">
      <div class="actions" style="margin-bottom:0"><button class="second" id="ecrire">📝 Écrire la recette</button></div>
    </div>
  `;
  document.getElementById("chercher").addEventListener("click", async () => {
    etatIdees.envie = document.getElementById("envie").value.trim();
    const zone = document.getElementById("zone-idees");
    zone.innerHTML = `<p class="aide">⏳ Gemini réfléchit…</p>`;
    try { etatIdees.liste = await IA.idees(etatIdees.envie); zone.innerHTML = listeIdees(); brancherIdees(); }
    catch (e) { zone.innerHTML = `<p class="aide erreur">${esc(e.message)}</p>`; }
  });
  document.getElementById("ecrire").addEventListener("click", () => {
    const d = document.getElementById("demande").value.trim();
    if (d) genererRecette(d);
  });
  brancherIdees();
}
function listeIdees() {
  if (!etatIdees.liste.length) return "";
  return `<div class="liste" style="margin-top:12px">${etatIdees.liste.map((x, i) => `
    <div class="carte idee">
      <div class="emoji">${esc(x.emoji)}</div>
      <div style="flex:1">
        <div class="titre">${esc(x.nom)}</div>
        <div class="meta">${esc(x.description)}</div>
        <div>${(x.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        <button class="petit" style="margin-top:8px" data-idee="${i}">Voir la recette</button>
      </div>
    </div>`).join("")}</div>`;
}
function brancherIdees() {
  $app.querySelectorAll("[data-idee]").forEach(b => b.addEventListener("click", () => {
    const x = etatIdees.liste[Number(b.dataset.idee)];
    genererRecette(`${x.nom} : ${x.description}`);
  }));
}
async function genererRecette(demande, base) {
  window.scrollTo(0, 0);
  $app.innerHTML = `<a href="#/idees" id="retour">← Idées</a><p class="vide">⏳ Gemini écrit la recette…</p>`;
  try {
    etatIdees.brut = await IA.recette(demande, base);
    etatIdees.brouillon = IA.versRecette(etatIdees.brut);
    ecranBrouillon();
  } catch (e) {
    $app.innerHTML = `<a href="#/idees">← Idées</a><p class="aide erreur">${esc(e.message)}</p>`;
  }
}
function ecranBrouillon() {
  const r = etatIdees.brouillon;
  $app.innerHTML = `
    <a href="#/idees" id="abandon">← Autres idées</a>
    <div class="marque" style="margin:6px 0"><div class="sous">Proposition de Gemini</div></div>
    <h1>${esc(r.emoji)} ${esc(r.nom)}</h1>
    <div>${r.tags.map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
    <div class="infos" style="margin-top:8px">
      <span>🥃 Rhum Isautier 40°</span><span>⏳ ${esc(formatMaceration(r.macerationJours))}</span><span>🫙 pour ${formatVolume(r.volumeRef)}</span>
    </div>
    <h2>Ingrédients</h2>
    <div class="bloc"><ul class="ingr">${r.ingredients.map(i => `<li><span class="q">${esc(texteQuantite(i, 1))}</span>
      <span>${esc(i.nom)}${i.optionnel ? ` <span class="opt">(facultatif)</span>` : ""}${i.note ? `<br><span class="opt">${esc(i.note)}</span>` : ""}</span></li>`).join("")}</ul></div>
    <h2>Préparation</h2>
    <div class="bloc"><ol class="etapes">${r.etapes.map(e => `<li>${esc(e)}</li>`).join("")}</ol></div>
    ${r.suivi.length ? `<h2>Suivi de la macération</h2><div class="bloc"><ul class="suivi">${r.suivi.map(s => `<li><strong>Jour ${esc(s.jour)}</strong> : ${esc(s.action)}</li>`).join("")}</ul></div>` : ""}
    ${r.notes ? `<h2>Notes</h2><div class="bloc note">${esc(r.notes)}</div>` : ""}
    <h2>Ajuster</h2>
    <div class="bloc">
      <input id="ajustement" placeholder="ex. moins sucré, ajoute du gingembre, version 2 L…">
      <div class="actions" style="margin-bottom:0"><button class="second" id="ajuster">🔄 Refaire avec ce changement</button></div>
    </div>
    <div class="actions">
      <button id="garder">✅ Ajouter à mes recettes</button>
      <button class="danger" id="jeter">Ne pas garder</button>
    </div>`;
  document.getElementById("ajuster").addEventListener("click", () => {
    const a = document.getElementById("ajustement").value.trim();
    if (a) genererRecette(a, etatIdees.brut);
  });
  document.getElementById("garder").addEventListener("click", () => {
    const n = copie(r); n.id = idUnique(n.nom);
    donnees.recettes.push(n); sauver();
    etatIdees.brouillon = null; etatIdees.brut = null;
    toast("Recette ajoutée 🎉");
    location.hash = "#/recette/" + encodeURIComponent(n.id);
  });
  const jeter = () => { etatIdees.brouillon = null; etatIdees.brut = null; };
  document.getElementById("jeter").addEventListener("click", () => { jeter(); ecranIdees(); });
  document.getElementById("abandon").addEventListener("click", jeter);
}
