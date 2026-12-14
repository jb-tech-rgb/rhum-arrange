// Envoie chaque matin les rappels du jour des bocaux en macération (Web Push).
// Lancé par .github/workflows/notifications.yml. Lit Supabase avec la clé secrète (secret GitHub).
import webpush from "web-push";

const URL_SB = "https://jtntqppumgvqhstsdjek.supabase.co";
const CLE = process.env.SUPABASE_SECRET_KEY;
const TEST = process.env.TEST === "true";
const h = { apikey: CLE, "Content-Type": "application/json" };
const lire = async t => {
  const r = await fetch(`${URL_SB}/rest/v1/${t}`, { headers: h });
  if (!r.ok) throw new Error(`${t} : HTTP ${r.status} ${await r.text()}`);
  return r.json();
};

// Date du jour à Paris, au format AAAA-MM-JJ
const auj = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const jour = iso => { const [a, m, j] = iso.split("-").map(Number); return Date.UTC(a, m - 1, j) / 86400000; };

function rappelsDuJour(donnees) {
  const lignes = [];
  for (const b of donnees.macerations || []) {
    if (b.statut !== "en-cours") continue;
    const j = jour(auj) - jour(b.dateDebut);
    const fait = new Set(b.suiviFait || []);
    (b.suivi || []).forEach((s, i) => { if (Number(s.jour) === j && !fait.has(i)) lignes.push(`${b.emoji || "🫙"} ${b.nom} : ${s.action}`); });
    const min = b.macerationJours?.min || 0;
    if (min && j === min && !(b.suivi || []).some(s => Number(s.jour) === min)) lignes.push(`${b.emoji || "🫙"} ${b.nom} est prêt à goûter 🎉`);
  }
  return lignes;
}

const [donnees, cles, abos] = await Promise.all([lire("donnees?select=user_id,contenu"), lire("push_cles?select=user_id,publique,privee"), lire("abonnements?select=endpoint,user_id,abonnement")]);
console.log(`${auj} : ${donnees.length} compte(s), ${abos.length} appareil(s)`);
for (const d of donnees) {
  const cle = cles.find(c => c.user_id === d.user_id);
  const mesAbos = abos.filter(a => a.user_id === d.user_id);
  if (!cle || !mesAbos.length) continue;
  let lignes = rappelsDuJour(d.contenu);
  if (TEST && !lignes.length) lignes = ["Test : les notifications fonctionnent ✅"];
  console.log(`${lignes.length} rappel(s)`);
  if (!lignes.length) continue;
  const message = JSON.stringify({
    title: lignes.length > 1 ? `🫙 ${lignes.length} bocaux ont besoin de toi` : "🫙 Un bocal a besoin de toi",
    body: lignes.join("\n"), url: "./#/bocaux", tag: "rappels-" + auj
  });
  webpush.setVapidDetails("https://jb-tech-rgb.github.io/rhum-arrange/", cle.publique, cle.privee);
  for (const a of mesAbos) {
    try { await webpush.sendNotification(a.abonnement, message, { TTL: 12 * 3600 }); console.log("envoyé"); }
    catch (e) {
      console.log("échec", e.statusCode, e.body);
      if (e.statusCode === 404 || e.statusCode === 410) {   // appareil désabonné : on l'oublie
        await fetch(`${URL_SB}/rest/v1/abonnements?endpoint=eq.${encodeURIComponent(a.endpoint)}`, { method: "DELETE", headers: h });
      }
    }
  }
}
