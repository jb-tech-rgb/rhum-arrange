"use strict";
// Étape 2 : suivi des macérations (« bocaux »).
// Un bocal = { id, recetteId, nom, emoji, dateDebut "AAAA-MM-JJ", volume (ml),
//   macerationJours {min,max}, suivi [{jour, action}] (copie de la recette au lancement),
//   suiviFait [index…], statut "en-cours" | "filtre" | "termine", journal [{id, date, texte}],
//   photoId (photo de la couleur), noteFinale (1-5), verdict ("a-refaire" | "a-modifier" | "non"), aModifier (texte) }
// Les photos sont rangées à part (IndexedDB) car trop lourdes pour le stockage simple.

const VERDICTS = { "a-refaire": "👍 À refaire", "a-modifier": "✏️ À refaire en modifiant", "non": "👎 À ne pas refaire" };
const STATUTS = { "en-cours": "En macération", "filtre": "Filtré / en bouteille", "termine": "Terminé (bu !)" };

// ---------- Dates ----------
function aujourdhui() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function versJour(iso) { const [a, m, j] = iso.split("-").map(Number); return Date.UTC(a, m - 1, j) / 86400000; }
function depuisJour(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }
function ajouterJours(iso, n) { return depuisJour(versJour(iso) + n); }
function ecart(isoA, isoB) { return versJour(isoB) - versJour(isoA); }
function dateLisible(iso) {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(a, m - 1, j).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}
function dans(n) {
  if (n === 0) return "aujourd'hui";
  if (n === 1) return "demain";
  if (n === -1) return "hier";
  return n > 0 ? `dans ${n} jours` : `il y a ${-n} jours`;
}

// ---------- Photos (IndexedDB) ----------
const photos = (() => {
  let base;
  function ouvrir() {
    if (base) return base;
    base = new Promise((ok, ko) => {
      const r = indexedDB.open("rhum-arrange-photos", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("photos");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    return base;
  }
  async function op(mode, f) {
    const db = await ouvrir();
    return new Promise((ok, ko) => {
      const t = db.transaction("photos", mode);
      const req = f(t.objectStore("photos"));
      t.oncomplete = () => ok(req && req.result);
      t.onerror = () => ko(t.error);
    });
  }
  return {
    lire: id => op("readonly", s => s.get(id)),
    ecrire: (id, data) => op("readwrite", s => s.put(data, id)),
    effacer: id => op("readwrite", s => s.delete(id)),
    tout: async () => {
      const db = await ouvrir();
      return new Promise((ok, ko) => {
        const res = {}, t = db.transaction("photos");
        t.objectStore("photos").openCursor().onsuccess = e => {
          const c = e.target.result; if (c) { res[c.key] = c.value; c.continue(); }
        };
        t.oncomplete = () => ok(res); t.onerror = () => ko(t.error);
      });
    }
  };
})();

// Réduit une photo (max 1000 px, JPEG) pour ne pas remplir le téléphone.
function reduirePhoto(fichier) {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => {
      const max = 1000, k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL("image/jpeg", 0.75));
    };
    img.onerror = ko;
    img.src = URL.createObjectURL(fichier);
  });
}

// ---------- Calculs ----------
function infosBocal(b) {
  const jour = ecart(b.dateDebut, aujourdhui());           // J+…
  const min = b.macerationJours?.min || 0, max = b.macerationJours?.max || min;
  const pret = ajouterJours(b.dateDebut, min);
  const restant = min - jour;
  const progression = min ? Math.max(0, Math.min(1, jour / min)) : 1;
  const rappels = (b.suivi || []).map((s, i) => ({
    ...s, index: i, date: ajouterJours(b.dateDebut, Number(s.jour) || 0),
    fait: (b.suiviFait || []).includes(i)
  })).sort((a, c) => a.jour - c.jour);
  const aFaire = rappels.filter(r => !r.fait && r.jour <= jour);   // en retard ou du jour
  const prochain = rappels.find(r => !r.fait && r.jour > jour);
  return { jour, min, max, pret, restant, progression, rappels, aFaire, prochain };
}
function etoiles(n) { return n ? "★".repeat(n) + "☆".repeat(5 - n) : ""; }

// ---------- Lancer une macération ----------
function ecranLancer(recetteId) {
  const r = donnees.recettes.find(x => x.id === recetteId);
  if (!r) return introuvable();
  const vol = etat.volume || r.volumeRef || 1000;
  $app.innerHTML = `
    <a href="#/recette/${encodeURIComponent(r.id)}">← ${esc(r.nom)}</a>
    <h1>🫙 Lancer un bocal</h1>
    <p>${esc(r.emoji || "🍹")} <strong>${esc(r.nom)}</strong> · macération ${esc(formatMaceration(r.macerationJours))}</p>
    <form id="form">
      <label>Date de mise en bocal</label>
      <input type="date" name="date" value="${aujourdhui()}" max="${aujourdhui()}" required>
      <label>Volume du bocal (litres)</label>
      <input type="number" name="volume" step="0.05" min="0.1" value="${vol / 1000}" required>
      <label>Petit mot (facultatif)</label>
      <input name="texte" placeholder="ex. ananas Victoria du marché, un peu moins de sucre">
      <div class="actions"><button type="submit">C'est parti !</button></div>
    </form>
  `;
  document.getElementById("form").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target;
    const b = {
      id: "b" + Date.now().toString(36),
      recetteId: r.id, nom: r.nom, emoji: r.emoji || "🍹",
      dateDebut: f.date.value,
      volume: Math.round(parseFloat(String(f.volume.value).replace(",", ".")) * 1000) || 1000,
      macerationJours: copie(r.macerationJours || { min: 90, max: 90 }),
      suivi: copie(r.suivi || []),
      suiviFait: [], statut: "en-cours", journal: []
    };
    if (f.texte.value.trim()) b.journal.push({ id: "j" + Date.now().toString(36), date: f.date.value, texte: f.texte.value.trim() });
    // Les rappels déjà passés (bocal lancé il y a longtemps) ne sont pas marqués faits : à toi de cocher.
    donnees.macerations.push(b); sauver();
    toast("Bocal lancé 🎉");
    location.hash = "#/bocal/" + b.id;
  });
}

// ---------- Liste des bocaux ----------
function ecranBocaux() {
  const liste = [...donnees.macerations];
  const enCours = liste.filter(b => b.statut === "en-cours").sort((a, b) => infosBocal(a).restant - infosBocal(b).restant);
  const autres = liste.filter(b => b.statut !== "en-cours").sort((a, b) => b.dateDebut.localeCompare(a.dateDebut));
  const aFaire = enCours.flatMap(b => infosBocal(b).aFaire.map(r => ({ b, r })));

  const carte = b => {
    const i = infosBocal(b);
    const etatTxt = b.statut !== "en-cours" ? STATUTS[b.statut]
      : i.restant > 0 ? `J+${i.jour} · prêt ${dans(i.restant)}` : `J+${i.jour} · prêt à goûter ! 🎉`;
    const note = (b.noteFinale ? ` · <span class="etoiles">${etoiles(b.noteFinale)}</span>` : "") + (b.verdict ? ` · ${VERDICTS[b.verdict].split(" ")[0]}` : "");
    return `
      <a class="carte" href="#/bocal/${b.id}">
        <div class="emoji">${esc(b.emoji)}</div>
        <div style="flex:1">
          <div class="titre">${esc(b.nom)}</div>
          <div class="meta">${formatVolume(b.volume)} · lancé le ${esc(dateLisible(b.dateDebut))}</div>
          <div class="meta">${etatTxt}${note}</div>
          ${b.statut === "en-cours" ? `<div class="jauge"><span style="width:${Math.round(i.progression * 100)}%"></span></div>` : ""}
          ${i.aFaire.length && b.statut === "en-cours" ? `<div class="alerte-mini">🔔 ${i.aFaire.length} rappel${i.aFaire.length > 1 ? "s" : ""} à faire</div>` : ""}
        </div>
      </a>`;
  };

  $app.innerHTML = `
    <div class="ligne" style="align-items:center"><h1 style="flex:1">Mes bocaux</h1><a class="bouton second petit" style="flex:0 0 auto" href="#/stats">📊 Statistiques</a></div>
    ${aFaire.length ? `
      <div class="bloc alerte">
        <strong>🔔 À faire</strong>
        <ul>${aFaire.map(({ b, r }) => `<li><a href="#/bocal/${b.id}">${esc(b.emoji)} ${esc(b.nom)}</a> (jour ${r.jour}) : ${esc(r.action)}</li>`).join("")}</ul>
      </div>` : ""}
    <h2>En macération (${enCours.length})</h2>
    ${enCours.length ? `<div class="liste">${enCours.map(carte).join("")}</div>`
      : `<p class="vide">Aucun bocal en cours. Ouvre une recette et appuie sur « Lancer un bocal ».</p>`}
    ${enCours.length ? `<div class="actions"><button class="second" id="calendrier">📅 Ajouter tous les rappels à mon calendrier</button></div>` : ""}
    ${autres.length ? `<h2>Filtrés et terminés (${autres.length})</h2><div class="liste">${autres.map(carte).join("")}</div>` : ""}
  `;
  const cal = document.getElementById("calendrier");
  if (cal) cal.addEventListener("click", () => telechargerCalendrier(enCours, "rhum-arrange-rappels"));
}

// ---------- Détail d'un bocal ----------
async function ecranBocal(id) {
  const b = donnees.macerations.find(x => x.id === id);
  if (!b) return introuvable();
  const i = infosBocal(b);
  const recette = donnees.recettes.find(r => r.id === b.recetteId);

  $app.innerHTML = `
    <a href="#/bocaux">← Mes bocaux</a>
    <h1>${esc(b.emoji)} ${esc(b.nom)}</h1>
    <div class="infos">
      <span>🫙 ${formatVolume(b.volume)}</span>
      <span>📅 lancé le ${esc(dateLisible(b.dateDebut))}</span>
      <span>⏳ ${esc(formatMaceration(b.macerationJours))}</span>
    </div>

    <div class="bloc" style="margin-top:14px">
      ${b.statut === "en-cours" ? `
        <div class="grand">J+${i.jour}</div>
        <div>${i.restant > 0 ? `Prêt le <strong>${esc(dateLisible(i.pret))}</strong> (${dans(i.restant)})` : `Prêt depuis le ${esc(dateLisible(i.pret))} : à goûter ! 🎉`}</div>
        <div class="jauge"><span style="width:${Math.round(i.progression * 100)}%"></span></div>
        ${i.max > i.min ? `<p class="aide">Peut continuer jusqu'au ${esc(dateLisible(ajouterJours(b.dateDebut, i.max)))}.</p>` : ""}
      ` : `<div class="grand" style="font-size:1.2rem">${esc(STATUTS[b.statut])}</div>`}
      <label>Statut</label>
      <select id="statut">${Object.entries(STATUTS).map(([k, v]) => `<option value="${k}" ${k === b.statut ? "selected" : ""}>${v}</option>`).join("")}</select>
    </div>

    ${i.rappels.length ? `
      <h2>Rappels</h2>
      <div class="bloc">
        <ul class="rappels">
          ${i.rappels.map(r => `
            <li class="${r.fait ? "fait" : r.jour <= i.jour ? "du-jour" : ""}">
              <label><input type="checkbox" data-rappel="${r.index}" ${r.fait ? "checked" : ""}>
              <span><strong>Jour ${r.jour}</strong> · ${esc(dateLisible(r.date))} (${dans(ecart(aujourdhui(), r.date))})<br>${esc(r.action)}</span></label>
            </li>`).join("")}
        </ul>
        <div class="actions" style="margin-bottom:0"><button class="second petit" id="calendrier">📅 Ajouter à mon calendrier</button></div>
      </div>` : ""}

    <h2>Couleur</h2>
    <div class="bloc">
      ${b.photoId ? `<img class="photo" id="photo-bocal" alt="Couleur du rhum">` : `<p class="aide" style="margin-top:0">Une photo pour garder la couleur du rhum.</p>`}
      <label class="bouton second petit" style="display:inline-block;margin-top:8px;color:var(--accent)">📷 ${b.photoId ? "Changer la photo" : "Prendre la photo"}
        <input type="file" id="photo-fichier" accept="image/*" hidden></label>
    </div>

    <h2>Bilan</h2>
    <div class="bloc">
      <label style="margin-top:0">Ma note</label>
      <div class="choix-etoiles" id="etoiles">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}">${n <= (b.noteFinale || 0) ? "★" : "☆"}</button>`).join("")}</div>
      <label>Verdict</label>
      <div class="filtres" style="margin:0">
        ${Object.entries(VERDICTS).map(([k, v]) => `<button type="button" class="puce ${b.verdict === k ? "active" : ""}" data-verdict="${k}">${v}</button>`).join("")}
      </div>
      <label>Ce que je changerais la prochaine fois</label>
      <textarea id="a-modifier" rows="2" placeholder="Moins de sucre, retirer la cannelle plus tôt…">${esc(b.aModifier || "")}</textarea>
    </div>

    <h2>Journal de dégustation</h2>
    <div class="bloc">
      <form id="journal">
        <label style="margin-top:0">Date</label><input type="date" name="date" value="${aujourdhui()}" required>
        <label>Ce que tu en penses</label>
        <textarea name="texte" rows="3" placeholder="Arôme, sucre, évolution…"></textarea>
        <div class="actions" style="margin-bottom:0"><button type="submit">Ajouter au journal</button></div>
      </form>
      <div id="entrees"></div>
    </div>

    <div class="actions">
      ${recette ? `<a class="bouton second" href="#/recette/${encodeURIComponent(recette.id)}">📖 Voir la recette</a>` : ""}
      <button class="danger" id="supprimer">Supprimer ce bocal</button>
    </div>
  `;

  document.getElementById("statut").addEventListener("change", e => {
    b.statut = e.target.value; sauver(); ecranBocal(id);
  });
  $app.querySelectorAll("[data-rappel]").forEach(c => c.addEventListener("change", () => {
    const n = Number(c.dataset.rappel);
    b.suiviFait = (b.suiviFait || []).filter(x => x !== n);
    if (c.checked) b.suiviFait.push(n);
    sauver(); ecranBocal(id);
  }));
  const cal = document.getElementById("calendrier");
  if (cal) cal.addEventListener("click", () => telechargerCalendrier([b], "rhum-" + slug(b.nom)));

  // Photo de la couleur (une seule par bocal)
  const imgB = document.getElementById("photo-bocal");
  if (imgB) photos.lire(b.photoId).then(d => { if (d) imgB.src = d; else imgB.remove(); }).catch(() => imgB.remove());
  document.getElementById("photo-fichier").addEventListener("change", async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const cle = b.id + "-couleur-" + Date.now().toString(36);
      await photos.ecrire(cle, await reduirePhoto(f));
      if (b.photoId) photos.effacer(b.photoId).catch(() => {});
      b.photoId = cle; sauver(); toast("Photo enregistrée"); ecranBocal(id);
    } catch { toast("Photo non enregistrée (stockage plein ?)"); }
  });

  // Bilan
  document.querySelectorAll("#etoiles button").forEach(x => x.addEventListener("click", () => {
    const n = Number(x.dataset.n);
    b.noteFinale = b.noteFinale === n ? 0 : n; sauver(); ecranBocal(id);
  }));
  $app.querySelectorAll("[data-verdict]").forEach(x => x.addEventListener("click", () => {
    b.verdict = b.verdict === x.dataset.verdict ? "" : x.dataset.verdict; sauver(); ecranBocal(id);
  }));
  document.getElementById("a-modifier").addEventListener("change", e => { b.aModifier = e.target.value.trim(); sauver(); toast("Enregistré"); });

  // Journal
  const form = document.getElementById("journal");
  form.addEventListener("submit", e => {
    e.preventDefault();
    const texte = form.texte.value.trim();
    if (!texte) return toast("Écris quelques mots");
    b.journal = b.journal || [];
    b.journal.push({ id: "j" + Date.now().toString(36), date: form.date.value, texte });
    sauver(); toast("Ajouté au journal"); ecranBocal(id);
  });

  const zone = document.getElementById("entrees");
  const entrees = [...(b.journal || [])].sort((x, y) => y.date.localeCompare(x.date) || y.id.localeCompare(x.id));
  zone.innerHTML = entrees.length ? entrees.map(j => `
    <div class="entree">
      <div class="meta"><strong>${esc(dateLisible(j.date))}</strong> · J+${ecart(b.dateDebut, j.date)} ${j.note ? `<span class="etoiles">${etoiles(j.note)}</span>` : ""}
        <button class="lien-x" data-suppr="${j.id}" title="Supprimer">✕</button></div>
      ${j.texte ? `<div class="note">${esc(j.texte)}</div>` : ""}
      ${j.photoId ? `<img class="photo" data-photo="${esc(j.photoId)}" alt="">` : ""}
    </div>`).join("") : `<p class="aide">Pas encore d'entrée.</p>`;
  zone.querySelectorAll("[data-photo]").forEach(async img => {
    try { const d = await photos.lire(img.dataset.photo); if (d) img.src = d; else img.remove(); } catch { img.remove(); }
  });
  zone.querySelectorAll("[data-suppr]").forEach(x => x.addEventListener("click", async () => {
    if (!x.dataset.confirme) { x.dataset.confirme = "1"; x.textContent = "Supprimer ?"; return; }
    const j = b.journal.find(e => e.id === x.dataset.suppr);
    if (j?.photoId) photos.effacer(j.photoId).catch(() => {});
    b.journal = b.journal.filter(e => e.id !== x.dataset.suppr);
    sauver(); ecranBocal(id);
  }));

  document.getElementById("supprimer").addEventListener("click", () => {
    const bt = document.getElementById("supprimer");
    if (!bt.dataset.confirme) { bt.dataset.confirme = "1"; bt.textContent = "Confirmer la suppression"; return; }
    (b.journal || []).forEach(j => j.photoId && photos.effacer(j.photoId).catch(() => {}));
    if (b.photoId) photos.effacer(b.photoId).catch(() => {});
    donnees.macerations = donnees.macerations.filter(x => x.id !== id);
    sauver(); toast("Bocal supprimé"); location.hash = "#/bocaux";
  });
}

// ---------- Calendrier (.ics) ----------
// Les rappels sont mis dans le calendrier du téléphone : c'est lui qui sonnera,
// même appli fermée. Chaque rappel à 9 h le jour J.
function telechargerCalendrier(bocaux, nomFichier) {
  const echap = s => String(s).replace(/\\/g, "\\\\").replace(/[,;]/g, m => "\\" + m).replace(/\n/g, "\\n");
  const plie = l => {   // lignes de 75 octets max (norme du format calendrier)
    const out = []; let cur = "", taille = 0;
    for (const ch of l) {
      const t = new TextEncoder().encode(ch).length;
      if (taille + t > 73) { out.push(cur); cur = ""; taille = 0; }
      cur += ch; taille += t;
    }
    out.push(cur); return out.join("\r\n ");
  };
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lignes = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//rhum-arrange//FR", "CALSCALE:GREGORIAN"];
  const evenement = (uid, date, titre, desc) => {
    const d = date.replace(/-/g, "");
    lignes.push("BEGIN:VEVENT", `UID:${uid}@rhum-arrange`, `DTSTAMP:${stamp}`,
      `DTSTART:${d}T090000`, `DTEND:${d}T091500`,
      plie(`SUMMARY:${echap(titre)}`), plie(`DESCRIPTION:${echap(desc)}`),
      "BEGIN:VALARM", "ACTION:DISPLAY", plie(`DESCRIPTION:${echap(titre)}`), "TRIGGER:PT0M", "END:VALARM",
      "END:VEVENT");
  };
  let n = 0;
  bocaux.forEach(b => {
    const i = infosBocal(b);
    i.rappels.filter(r => !r.fait && r.date >= aujourdhui()).forEach(r => {
      evenement(`${b.id}-${r.index}`, r.date, `🫙 ${b.nom} (jour ${r.jour})`, r.action); n++;
    });
    if (i.pret >= aujourdhui() && !i.rappels.some(r => r.jour === i.min)) {
      evenement(`${b.id}-pret`, i.pret, `🎉 ${b.nom} est prêt`, "Fin de macération : à goûter !"); n++;
    }
  });
  lignes.push("END:VCALENDAR");
  if (!n) return toast("Aucun rappel à venir");
  const blob = new Blob([lignes.join("\r\n")], { type: "text/calendar" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nomFichier + ".ics"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`${n} rappel${n > 1 ? "s" : ""} prêt${n > 1 ? "s" : ""} : ouvre le fichier pour l'ajouter`);
}
