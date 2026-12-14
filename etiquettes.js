"use strict";
// Étiquettes : une « portrait » et une « paysage » par recette.
// Les images sont gardées en qualité d'origine (pour l'impression) dans la même base
// que les photos (IndexedDB), sous la clé "etiquette-<recette>-<format>".
// La recette retient seulement quels formats existent : recette.etiquettes = { portrait: clé, paysage: clé }.

const FORMATS_ETIQUETTE = { portrait: "Portrait", paysage: "Paysage" };

function lireFichier(fichier) {
  return new Promise((ok, ko) => {
    const lecteur = new FileReader();
    lecteur.onload = () => ok(lecteur.result);
    lecteur.onerror = () => ko(lecteur.error);
    lecteur.readAsDataURL(fichier);
  });
}
// Une étiquette est soit un fichier livré avec l'appli ("etiquettes/…jpg"), soit une image ajoutée sur l'appareil.
function estFichierEtiquette(cle) { return String(cle).startsWith("etiquettes/"); }
async function sourceEtiquette(cle) { return estFichierEtiquette(cle) ? cle : await photos.lire(cle); }
function extension(dataUrl) {
  if (estFichierEtiquette(dataUrl)) return dataUrl.split(".").pop();
  const m = /^data:image\/(\w+)/.exec(dataUrl || "");
  return m ? (m[1] === "jpeg" ? "jpg" : m[1]) : "png";
}

function blocEtiquettes(r) {
  const e = r.etiquettes || {};
  return `
    <h2>Étiquettes</h2>
    <div class="etiquettes">
      ${Object.entries(FORMATS_ETIQUETTE).map(([f, nom]) => `
        <div class="bloc etiquette ${f}">
          <div class="titre-rayon">${nom}</div>
          ${e[f] ? `
            <img data-etiquette="${esc(e[f])}" alt="Étiquette ${nom.toLowerCase()}" class="apercu">
            <div class="actions" style="margin:8px 0 0">
              <button class="petit" data-telecharger="${f}">⬇️ Télécharger</button>
              <label class="bouton second petit" style="margin:0;color:var(--accent)">Remplacer<input type="file" accept="image/*" data-etiq-fichier="${f}" hidden></label>
              <button class="danger petit" data-etiq-suppr="${f}">✕</button>
            </div>` : `
            <label class="vide-etiquette">＋ Ajouter l'étiquette ${nom.toLowerCase()}<input type="file" accept="image/*" data-etiq-fichier="${f}" hidden></label>`}
        </div>`).join("")}
    </div>
    ${blocGeneration(r)}`;
}

function brancherEtiquettes(r, rafraichir) {
  brancherGeneration(r, rafraichir);
  $app.querySelectorAll("[data-etiquette]").forEach(async img => {
    try { img.src = await sourceEtiquette(img.dataset.etiquette); } catch { /* rien */ }
    img.addEventListener("click", () => { const w = window.open(); if (w) w.document.write(`<title>${esc(r.nom)}</title><img src="${img.src}" style="max-width:100%">`); });
  });
  $app.querySelectorAll("[data-etiq-fichier]").forEach(inp => inp.addEventListener("change", async () => {
    const f = inp.files[0]; if (!f) return;
    const format = inp.dataset.etiqFichier;
    const cle = `etiquette-${r.id}-${format}`;
    try {
      await photos.ecrire(cle, await lireFichier(f));
      r.etiquettes = { ...(r.etiquettes || {}), [format]: cle };
      sauver(); toast("Étiquette enregistrée"); rafraichir();
    } catch { toast("Impossible d'enregistrer l'image (stockage plein ?)"); }
  }));
  $app.querySelectorAll("[data-telecharger]").forEach(b => b.addEventListener("click", async () => {
    const cle = (r.etiquettes || {})[b.dataset.telecharger];
    const d = cle && await sourceEtiquette(cle); if (!d) return toast("Image introuvable");
    const a = document.createElement("a");
    a.href = d; a.download = `etiquette-${slug(r.nom)}-${b.dataset.telecharger}.${extension(d)}`; a.click();
  }));
  $app.querySelectorAll("[data-etiq-suppr]").forEach(b => b.addEventListener("click", async () => {
    if (!b.dataset.confirme) { b.dataset.confirme = "1"; b.textContent = "Supprimer ?"; return; }
    const format = b.dataset.etiqSuppr;
    const cle = (r.etiquettes || {})[format];
    if (cle && !estFichierEtiquette(cle)) await photos.effacer(cle).catch(() => {});
    r.etiquettes = { ...(r.etiquettes || {}) }; delete r.etiquettes[format];
    sauver(); rafraichir();
  }));
}

// ---------- Génération (prompts de Jb) ----------
// Les étiquettes de référence servent à garder exactement le même style.
const REFERENCES_ETIQUETTE = {
  portrait: ["etiquettes/marron-glace-portrait.jpg", "etiquettes/pain-epices-portrait.jpg"],
  paysage: ["etiquettes/marron-glace-paysage.jpg", "etiquettes/pain-epices-paysage.jpg"]
};
// Formats acceptés par Gemini : 1:2 n'existe pas, 9:16 est le plus proche.
const RATIOS_ETIQUETTE = { portrait: "9:16", paysage: "3:2" };

function texteEtiquette(r) {
  return (r.etiquetteTexte || r.nom).toUpperCase();
}
function illustrationEtiquette(r) {
  if (r.etiquetteIllustration) return r.etiquetteIllustration;
  const noms = (r.ingredients || [])
    .filter(i => !["rhum", "sucre"].includes(i.rayon) && !i.optionnel)
    .map(i => String(i.nom).replace(/\([^)]*\)/g, "").trim().toLowerCase());
  return noms.length > 1 ? noms.slice(0, -1).join(", ") + " et " + noms[noms.length - 1] : (noms[0] || r.nom.toLowerCase());
}
function promptEtiquette(r, format) {
  const nom = texteEtiquette(r), illu = illustrationEtiquette(r);
  if (format === "portrait") return `Conception d'une étiquette de bouteille verticale (format portrait élancé, ratio d'aspect 1:2, plein cadre bord à bord, vue de face et prête à imprimer), sans décor, sans table et sans bouteille autour. Fond en papier kraft crème texturé conservant exactement la même échelle, la même taille et la même mise en page que les étiquettes portrait de référence : dans le quart supérieur, les illustrations au trait vertes d'un palmier et d'une agave avec un petit symbole au-dessus à droite ; vers le milieu, le texte en typographie serif bordeaux foncé « Les arrangés de JB » sur deux lignes de taille constante, suivi d'un fin filet horizontal bordeaux de largeur fixe ; puis en majuscules bordeaux « RHUM ${nom} » ; et dans le quart inférieur, centrée avec une taille équilibrée, une illustration botanique détaillée de ${illu}. Afficher uniquement le texte indiqué ci-dessus. N'ajouter aucun autre mot, nom, date, heure, lieu, coordonnée ou champ à remplir.`;
  return `Conception d'une étiquette de bouteille horizontale (format paysage, ratio d'aspect 3:2, plein cadre bord à bord, vue de face et prête à imprimer), sans décor, sans table et sans bouteille autour. Fond en papier kraft crème texturé conservant exactement la même échelle, la même taille et la même mise en page que les étiquettes paysage de référence : sur la moitié gauche, centrées et de taille constante, les illustrations au trait vertes d'un palmier et d'une agave avec un petit symbole au-dessus à droite ; sur la moitié droite, le texte en typographie serif bordeaux foncé « Les arrangés de JB » sur deux lignes de taille constante, un fin filet horizontal bordeaux de largeur fixe, puis en majuscules bordeaux « RHUM ${nom} » et, en dessous dans la partie basse droite, une illustration botanique détaillée de ${illu} de taille proportionnée. Afficher uniquement le texte indiqué ci-dessus. N'ajouter aucun autre mot, nom, date, heure, lieu, coordonnée ou champ à remplir.`;
}

async function imageEnBase64(url) {
  const b = await (await fetch(url)).blob();
  const d = await lireFichier(b);
  return { mime: b.type || "image/jpeg", data: d.split(",")[1] };
}

// Appel direct à Gemini avec la clé de Jb (gardée uniquement sur cet appareil).
async function genererAvecGemini(r, format) {
  const cle = localStorage.getItem("rhum-arrange.gemini-cle");
  if (!cle) throw new Error("Ajoute d'abord ta clé Gemini dans les Réglages ⚙️");
  const modele = localStorage.getItem("rhum-arrange.gemini-modele") || "gemini-3.1-flash-image";
  const refs = await Promise.all(REFERENCES_ETIQUETTE[format].map(imageEnBase64));
  const appel = async (version, configImage) => {
    const parts = [{ text: promptEtiquette(r, format) }, ...refs.map(x => ({ inline_data: { mime_type: x.mime, data: x.data } }))];
    const rep = await fetch(`https://generativelanguage.googleapis.com/${version}/models/${encodeURIComponent(modele)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": cle },
      body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["TEXT", "IMAGE"], ...configImage } })
    });
    const json = await rep.json().catch(() => ({}));
    return { ok: rep.ok, status: rep.status, json };
  };
  const ratio = RATIOS_ETIQUETTE[format];
  let res = await appel("v1", { responseFormat: { image: { aspectRatio: ratio, imageSize: "2K" } } });
  if (!res.ok && res.status === 400) res = await appel("v1beta", { imageConfig: { aspectRatio: ratio, imageSize: "2K" } });
  if (!res.ok) {
    const msg = res.json?.error?.message || "erreur " + res.status;
    if (res.status === 400 && /api key/i.test(msg)) throw new Error("Clé Gemini refusée : vérifie-la dans les Réglages.");
    if (res.status === 429) throw new Error("Quota Gemini dépassé (la génération d'images demande la facturation activée sur ta clé).");
    if (res.status === 404) throw new Error(`Modèle « ${modele} » introuvable : change-le dans les Réglages.`);
    throw new Error("Gemini : " + msg);
  }
  const parties = res.json?.candidates?.[0]?.content?.parts || [];
  const img = parties.find(p => !p.thought && (p.inlineData || p.inline_data)?.data);
  if (!img) throw new Error("Gemini n'a pas renvoyé d'image, réessaie.");
  const d = img.inlineData || img.inline_data;
  return `data:${d.mimeType || d.mime_type || "image/png"};base64,${d.data}`;
}

// Sans clé : on prépare tout pour l'appli Gemini (prompt + images de référence).
async function preparerPourGemini(r, format) {
  const texte = promptEtiquette(r, format);
  try { await navigator.clipboard.writeText(texte); } catch { /* pas grave */ }
  const fichiers = await Promise.all(REFERENCES_ETIQUETTE[format].map(async (u, i) => {
    const b = await (await fetch(u)).blob();
    return new File([b], `reference-${format}-${i + 1}.jpg`, { type: b.type || "image/jpeg" });
  }));
  if (navigator.canShare && navigator.canShare({ files: fichiers })) {
    try { await navigator.share({ files: fichiers, text: texte, title: `Étiquette ${r.nom}` }); return "partage"; }
    catch (e) { if (e.name === "AbortError") return "annule"; }
  }
  fichiers.forEach(f => { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); });
  return "telecharge";
}

function blocGeneration(r) {
  const aCle = !!localStorage.getItem("rhum-arrange.gemini-cle") && localStorage.getItem("rhum-arrange.images-payantes") === "1";
  return `
    <details class="bloc generation" style="margin-top:10px">
      <summary><strong>✨ Créer les étiquettes avec Gemini</strong></summary>
      <label>Texte de l'étiquette (après « RHUM »)</label>
      <input id="etiq-texte" value="${esc(texteEtiquette(r))}">
      <label>Illustration</label>
      <input id="etiq-illu" value="${esc(illustrationEtiquette(r))}">
      <p class="aide">Ces deux champs remplissent ton prompt habituel. Tes étiquettes Marron et Pain d'épices servent de modèle pour le style.</p>
      ${Object.entries(FORMATS_ETIQUETTE).map(([f, nom]) => `
        <div class="actions" style="margin:10px 0 0">
          <button class="petit" data-preparer="${f}">📋 Préparer pour Gemini : ${nom.toLowerCase()}</button>
          ${aCle ? `<button class="second petit" data-generer="${f}">✨ Générer ici (payant)</button>` : ""}
        </div>`).join("")}
      <p class="aide">« Préparer » est gratuit : il envoie tes étiquettes modèles et le prompt rempli à ton appli Gemini habituelle.</p>
      <div id="resultat-generation"></div>
    </details>`;
}

function brancherGeneration(r, rafraichir) {
  const champs = () => {
    const t = document.getElementById("etiq-texte").value.trim(), i = document.getElementById("etiq-illu").value.trim();
    let change = false;
    if (t && t !== texteEtiquette(r)) { r.etiquetteTexte = t; change = true; }
    if (i && i !== illustrationEtiquette(r)) { r.etiquetteIllustration = i; change = true; }
    if (change) sauver();
  };
  const zone = document.getElementById("resultat-generation");
  $app.querySelectorAll("[data-preparer]").forEach(b => b.addEventListener("click", async () => {
    champs();
    const res = await preparerPourGemini(r, b.dataset.preparer);
    if (res === "annule") return;
    zone.innerHTML = `
      <div class="bloc alerte" style="margin-top:10px">
        <strong>Ensuite, dans Gemini (gratuit) :</strong>
        <ol style="margin:6px 0 0;padding-left:20px">
          <li>${res === "partage" ? "Tu as envoyé les 2 étiquettes modèles à Gemini." : "Joins les 2 étiquettes modèles qui viennent d'être téléchargées."}</li>
          <li>Colle le prompt (il est déjà copié) et envoie.</li>
          <li>Enregistre l'image obtenue, puis reviens ici : touche « ${(r.etiquettes || {})[b.dataset.preparer] ? "Remplacer" : "＋ Ajouter"} » dans la case ${b.dataset.preparer}.</li>
        </ol>
        <div class="actions" style="margin-bottom:0">
          <a class="bouton petit" href="https://gemini.google.com/app" target="_blank" rel="noopener">Ouvrir Gemini ↗</a>
          <button class="second petit" id="recopier">📋 Recopier le prompt</button>
        </div>
      </div>`;
    document.getElementById("recopier").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(promptEtiquette(r, b.dataset.preparer)); toast("Prompt copié"); } catch { toast("Copie impossible"); }
    });
  }));
  $app.querySelectorAll("[data-generer]").forEach(b => b.addEventListener("click", async () => {
    champs();
    const format = b.dataset.generer;
    $app.querySelectorAll("[data-generer]").forEach(x => x.disabled = true);
    zone.innerHTML = `<p class="aide">⏳ Gemini dessine l'étiquette ${format}… (20 à 60 secondes)</p>`;
    try {
      const image = await genererAvecGemini(r, format);
      zone.innerHTML = `
        <img src="${image}" class="apercu" alt="Proposition">
        <div class="actions" style="margin:8px 0 0">
          <button class="petit" id="garder">✅ Garder comme étiquette ${format}</button>
          <button class="second petit" id="refaire">🔄 Recommencer</button>
        </div>`;
      document.getElementById("garder").addEventListener("click", async () => {
        const cle = `etiquette-${r.id}-${format}`;
        try {
          await photos.ecrire(cle, image);
          r.etiquettes = { ...(r.etiquettes || {}), [format]: cle };
          sauver(); toast("Étiquette enregistrée"); rafraichir();
        } catch { toast("Impossible d'enregistrer l'image"); }
      });
      document.getElementById("refaire").addEventListener("click", () => b.click());
    } catch (e) {
      zone.innerHTML = `<p class="aide" style="color:var(--danger)">${esc(e.message)}</p>`;
    } finally {
      $app.querySelectorAll("[data-generer]").forEach(x => x.disabled = false);
    }
  }));
}
