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
function extension(dataUrl) {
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
    </div>`;
}

function brancherEtiquettes(r, rafraichir) {
  $app.querySelectorAll("[data-etiquette]").forEach(async img => {
    try { const d = await photos.lire(img.dataset.etiquette); if (d) img.src = d; } catch { /* rien */ }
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
    const d = cle && await photos.lire(cle); if (!d) return toast("Image introuvable");
    const a = document.createElement("a");
    a.href = d; a.download = `etiquette-${slug(r.nom)}-${b.dataset.telecharger}.${extension(d)}`; a.click();
  }));
  $app.querySelectorAll("[data-etiq-suppr]").forEach(b => b.addEventListener("click", async () => {
    if (!b.dataset.confirme) { b.dataset.confirme = "1"; b.textContent = "Supprimer ?"; return; }
    const format = b.dataset.etiqSuppr;
    const cle = (r.etiquettes || {})[format];
    if (cle) await photos.effacer(cle).catch(() => {});
    r.etiquettes = { ...(r.etiquettes || {}) }; delete r.etiquettes[format];
    sauver(); rafraichir();
  }));
}
