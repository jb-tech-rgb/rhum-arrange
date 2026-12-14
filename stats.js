"use strict";
// Statistiques sur les bocaux lancés.
function ecranStats() {
  const bocaux = donnees.macerations;
  const annee = String(new Date().getFullYear());
  const litres = l => nombre(l / 1000, 1).replace(/,0$/, "") + " L";
  const total = bocaux.reduce((t, b) => t + (b.volume || 0), 0);
  const cetteAnnee = bocaux.filter(b => b.dateDebut.startsWith(annee));
  const enCours = bocaux.filter(b => b.statut === "en-cours");

  // par recette
  const parRecette = new Map();
  bocaux.forEach(b => {
    const k = b.recetteId || b.nom;
    const e = parRecette.get(k) || { nom: b.nom, emoji: b.emoji, id: b.recetteId, nb: 0, volume: 0, notes: [] };
    e.nb++; e.volume += b.volume || 0; if (b.noteFinale) e.notes.push(b.noteFinale);
    parRecette.set(k, e);
  });
  const recettes = [...parRecette.values()];
  const plusFaites = [...recettes].sort((a, b) => b.nb - a.nb || b.volume - a.volume).slice(0, 5);
  const moyenne = e => e.notes.reduce((t, n) => t + n, 0) / e.notes.length;
  const mieuxNotees = recettes.filter(e => e.notes.length).sort((a, b) => moyenne(b) - moyenne(a) || b.notes.length - a.notes.length).slice(0, 5);
  const aRefaire = bocaux.filter(b => b.verdict === "a-refaire" || b.verdict === "a-modifier");

  // par année
  const parAnnee = {};
  bocaux.forEach(b => { const a = b.dateDebut.slice(0, 4); parAnnee[a] = (parAnnee[a] || 0) + (b.volume || 0); });
  const maxAnnee = Math.max(1, ...Object.values(parAnnee));

  const ligne = (e, droite) => `<li><a href="${e.id ? "#/recette/" + encodeURIComponent(e.id) : "#/bocaux"}">${esc(e.emoji || "🍹")} ${esc(e.nom)}</a><span class="droite">${droite}</span></li>`;

  $app.innerHTML = `
    <a href="#/bocaux">← Mes bocaux</a>
    <h1>📊 Statistiques</h1>
    ${!bocaux.length ? `<p class="vide">Pas encore de bocal lancé.</p>` : `
    <div class="tuiles">
      <div class="tuile"><div class="chiffre">${litres(total)}</div><div class="legende">produits en tout</div></div>
      <div class="tuile"><div class="chiffre">${bocaux.length}</div><div class="legende">bocaux lancés</div></div>
      <div class="tuile"><div class="chiffre">${litres(cetteAnnee.reduce((t, b) => t + (b.volume || 0), 0))}</div><div class="legende">en ${annee}</div></div>
      <div class="tuile"><div class="chiffre">${enCours.length}</div><div class="legende">en macération</div></div>
    </div>

    <h2>Les plus faites</h2>
    <div class="bloc"><ul class="classement">${plusFaites.map(e => ligne(e, `${e.nb} bocal${e.nb > 1 ? "x" : ""} · ${litres(e.volume)}`)).join("")}</ul></div>

    <h2>Les mieux notées</h2>
    <div class="bloc">${mieuxNotees.length ? `<ul class="classement">${mieuxNotees.map(e => ligne(e, `<span class="etoiles">${etoiles(Math.round(moyenne(e)))}</span> ${nombre(moyenne(e), 1)}`)).join("")}</ul>`
      : `<p class="aide" style="margin:0">Note tes bocaux dans leur « Bilan » pour voir ce classement.</p>`}</div>

    ${aRefaire.length ? `<h2>À refaire</h2><div class="bloc"><ul class="classement">${aRefaire.map(b => `<li><a href="#/bocal/${b.id}">${esc(b.emoji)} ${esc(b.nom)}</a><span class="droite">${esc(VERDICTS[b.verdict])}</span>${b.aModifier ? `<div class="opt">✏️ ${esc(b.aModifier)}</div>` : ""}</li>`).join("")}</ul></div>` : ""}

    <h2>Litres par année</h2>
    <div class="bloc">${Object.keys(parAnnee).sort().map(a => `
      <div class="barre-annee"><span class="an">${a}</span><span class="piste"><span style="width:${Math.round(parAnnee[a] / maxAnnee * 100)}%"></span></span><span class="val">${litres(parAnnee[a])}</span></div>`).join("")}
    </div>`}
  `;
}
