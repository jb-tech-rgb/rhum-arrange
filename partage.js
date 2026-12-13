"use strict";
// Étape 4a : partager une recette par lien, sans compte.
// La recette entière est compressée dans le lien (après #/partage/).
// Les étiquettes livrées avec l'appli voyagent (simple chemin) ; celles ajoutées sur l'appareil non (trop lourdes).

const b64url = {
  enc: bytes => { let s = ""; bytes.forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
  dec: str => { const s = atob(str.replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, c => c.charCodeAt(0)); }
};
async function flux(bytes, transfo) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(transfo)).arrayBuffer());
}
async function encoderRecette(r) {
  const p = copie(r);
  delete p.id;
  if (p.etiquettes) {
    Object.keys(p.etiquettes).forEach(f => { if (!estFichierEtiquette(p.etiquettes[f])) delete p.etiquettes[f]; });
    if (!Object.keys(p.etiquettes).length) delete p.etiquettes;
  }
  const brut = new TextEncoder().encode(JSON.stringify(p));
  if (typeof CompressionStream === "function") return "z" + b64url.enc(await flux(brut, new CompressionStream("deflate-raw")));
  return "j" + b64url.enc(brut);
}
async function decoderRecette(code) {
  const bytes = b64url.dec(code.slice(1));
  const brut = code[0] === "z" ? await flux(bytes, new DecompressionStream("deflate-raw")) : bytes;
  return JSON.parse(new TextDecoder().decode(brut));
}
function lienRecette(code) {
  return location.origin + location.pathname.replace(/index\.html$/, "") + "#/partage/" + code;
}

async function partagerRecette(r) {
  try {
    const url = lienRecette(await encoderRecette(r));
    const texte = `${r.emoji || "🍹"} Rhum ${r.nom} · Les arrangés de JB`;
    if (navigator.share) {
      try { await navigator.share({ title: texte, text: texte, url }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    await navigator.clipboard.writeText(`${texte}\n${url}`);
    toast("Lien copié : colle-le dans un message");
  } catch (e) { toast("Partage impossible sur cet appareil"); }
}

// Écran affiché à l'ami qui ouvre le lien.
async function ecranPartage(code) {
  let r;
  try { r = await decoderRecette(code); }
  catch { $app.innerHTML = `<p class="vide">Ce lien de recette est abîmé ou incomplet. <a href="#/">Retour</a></p>`; return; }
  const existante = donnees.recettes.find(x => x.nom.trim().toLowerCase() === String(r.nom).trim().toLowerCase());
  const ref = r.volumeRef || 1000;
  $app.innerHTML = `
    <div class="marque" style="margin-bottom:6px">
      <div class="sous">Recette partagée</div>
    </div>
    <h1>${esc(r.emoji || "🍹")} ${esc(r.nom)}</h1>
    <div>${(r.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
    <div class="infos" style="margin-top:8px">
      <span>🥃 ${esc(r.rhum?.nom || "")}${r.rhum?.degre ? " " + r.rhum.degre + "°" : ""}</span>
      <span>⏳ ${esc(formatMaceration(r.macerationJours))}</span>
      <span>🫙 pour ${formatVolume(ref)}</span>
    </div>
    ${r.etiquettes ? `<img class="apercu etiquette-partage" src="${esc(r.etiquettes.paysage || r.etiquettes.portrait)}" alt="">` : ""}
    <div class="actions">
      <button id="ajouter">${existante ? "Ajouter en double" : "➕ Ajouter à mes recettes"}</button>
      ${existante ? `<button class="second" id="remplacer">Remplacer ma recette « ${esc(existante.nom)} »</button>` : ""}
    </div>
    <h2>Ingrédients</h2>
    <div class="bloc"><ul class="ingr">
      ${(r.ingredients || []).map(i => `<li><span class="q">${esc(texteQuantite(i, 1))}</span>
        <span>${esc(i.nom)}${i.optionnel ? ` <span class="opt">(facultatif)</span>` : ""}${i.note ? `<br><span class="opt">${esc(i.note)}</span>` : ""}</span></li>`).join("")}
    </ul></div>
    ${(r.etapes || []).length ? `<h2>Préparation</h2><div class="bloc"><ol class="etapes">${r.etapes.map(e => `<li>${esc(e)}</li>`).join("")}</ol></div>` : ""}
    ${(r.suivi || []).length ? `<h2>Suivi de la macération</h2><div class="bloc"><ul class="suivi">${r.suivi.map(s => `<li><strong>Jour ${esc(s.jour)}</strong> : ${esc(s.action)}</li>`).join("")}</ul></div>` : ""}
    ${r.notes ? `<h2>Notes</h2><div class="bloc note">${esc(r.notes)}</div>` : ""}
  `;
  const ajouter = remplace => {
    const n = copie(r);
    if (remplace && existante) { n.id = existante.id; donnees.recettes[donnees.recettes.indexOf(existante)] = n; }
    else { if (existante) n.nom = n.nom + " (partagée)"; n.id = idUnique(n.nom); donnees.recettes.push(n); }
    sauver(); toast("Recette ajoutée 🎉");
    location.hash = "#/recette/" + encodeURIComponent(n.id);
  };
  document.getElementById("ajouter").addEventListener("click", () => ajouter(false));
  const rb = document.getElementById("remplacer");
  if (rb) rb.addEventListener("click", () => ajouter(true));
}
