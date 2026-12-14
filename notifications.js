"use strict";
// Notifications sur le téléphone (Web Push).
// Le téléphone s'abonne et range son abonnement dans Supabase (table abonnements).
// Chaque matin, une tâche GitHub gratuite lit les bocaux et envoie les rappels du jour.
// Les clés d'envoi (VAPID) sont créées par l'appli et rangées dans Supabase (table push_cles, privée).

const Notifs = (() => {
  const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  const possible = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  async function clePublique() {
    const sb = Sync.client;
    const { data, error } = await sb.from("push_cles").select("publique").eq("user_id", Sync.session.user.id).maybeSingle();
    if (error) throw error;
    if (data) return data.publique;
    const paire = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", paire.privateKey);
    const publique = b64(new Uint8Array([4, ...deB64(jwk.x), ...deB64(jwk.y)]));
    const { error: e2 } = await sb.from("push_cles").insert({ publique, privee: jwk.d });
    if (e2) throw e2;
    return publique;
  }

  async function activer() {
    if (!possible()) throw new Error("Ce navigateur ne gère pas les notifications. Sur iPhone : ajoute d'abord l'appli à l'écran d'accueil, puis ouvre-la depuis l'icône.");
    if (!Sync.session) throw new Error("Connecte-toi d'abord à la synchro (plus haut).");
    const perm = await Notification.requestPermission();
    if (perm !== "granted") throw new Error("Notifications refusées : autorise-les dans les réglages du téléphone pour cette appli.");
    const reg = await navigator.serviceWorker.ready;
    const publique = await clePublique();
    let abo = await reg.pushManager.getSubscription();
    if (abo) {
      const actuelle = abo.options?.applicationServerKey ? b64(new Uint8Array(abo.options.applicationServerKey)) : null;
      if (actuelle && actuelle !== publique) { await abo.unsubscribe(); abo = null; }
    }
    if (!abo) abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64(publique) });
    const { error } = await Sync.client.from("abonnements").upsert({ endpoint: abo.endpoint, abonnement: abo.toJSON(), appareil: navigator.userAgent.slice(0, 120) });
    if (error) throw error;
    localStorage.setItem("rhum-arrange.notifs", "1");
    await reg.showNotification("Les arrangés de JB", { body: "Notifications activées ✅ Tu seras prévenu chaque matin quand un bocal a besoin de toi.", icon: "icons/icon-192.png", badge: "icons/badge-96.png" });
  }

  async function desactiver() {
    const reg = await navigator.serviceWorker.ready;
    const abo = await reg.pushManager.getSubscription();
    if (abo) {
      if (Sync.session) await Sync.client.from("abonnements").delete().eq("endpoint", abo.endpoint);
      await abo.unsubscribe();
    }
    localStorage.removeItem("rhum-arrange.notifs");
  }

  async function actives() {
    if (!possible() || Notification.permission !== "granted") return false;
    const reg = await navigator.serviceWorker.getRegistration();
    return !!(reg && await reg.pushManager.getSubscription());
  }

  return { activer, desactiver, actives, possible };
})();

function blocNotifs() {
  return `
    <p>Chaque matin vers 8 h, ton téléphone te prévient quand un bocal a un rappel du jour (retirer une épice, filtrer…) ou est prêt.</p>
    <p class="aide" id="notifs-etat">Vérification…</p>
    <div class="actions" id="notifs-actions"></div>
    <p class="aide">Sur iPhone, ça ne marche que dans l'appli ajoutée à l'écran d'accueil (pas dans Safari).</p>`;
}
async function brancherNotifs() {
  const etat = document.getElementById("notifs-etat"), zone = document.getElementById("notifs-actions");
  if (!etat) return;
  const on = await Notifs.actives().catch(() => false);
  etat.textContent = !Notifs.possible() ? "Pas disponible ici (sur iPhone : ouvre l'appli depuis l'écran d'accueil)."
    : !Sync.session ? "Connecte-toi d'abord à la synchro." : on ? "✅ Activées sur cet appareil" : "Désactivées sur cet appareil";
  zone.innerHTML = on ? `<button class="second" id="notifs-off">Désactiver</button>`
    : (Notifs.possible() && Sync.session ? `<button id="notifs-on">🔔 Activer sur cet appareil</button>` : "");
  const a = document.getElementById("notifs-on"), d = document.getElementById("notifs-off");
  if (a) a.addEventListener("click", async () => {
    etat.textContent = "Activation…";
    try { await Notifs.activer(); toast("Notifications activées"); } catch (e) { toast(e.message); }
    brancherNotifs();
  });
  if (d) d.addEventListener("click", async () => { await Notifs.desactiver().catch(() => {}); brancherNotifs(); });
}
