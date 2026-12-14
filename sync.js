"use strict";
// Étape 4 : synchro entre appareils via Supabase (offre gratuite).
// Toutes les données (recettes, bocaux, courses) = un seul document par compte, table public.donnees.
// Les images (photos de dégustation, étiquettes ajoutées) vont dans le stockage « images/<compte>/<clé> ».
// Règle : au démarrage et au retour sur l'appli on récupère ; après chaque modification on envoie (2 s après).
// Si les deux appareils ont changé entre-temps, on fusionne (recettes et bocaux réunis, l'appareil courant gagne).

const Sync = (() => {
  const META = "rhum-arrange.sync";
  let client = null, session = null, minuteur = null, enCours = false, relancer = false;
  let etat = "";   // texte affiché dans les Réglages

  function config() {
    const base = window.SUPABASE_CONFIG || {};
    return {
      url: localStorage.getItem("rhum-arrange.sb-url") || base.url || "",
      cle: localStorage.getItem("rhum-arrange.sb-cle") || base.cle || ""
    };
  }
  const configure = () => { const c = config(); return !!(c.url && c.cle && window.supabase); };
  const lireMeta = () => { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch { return {}; } };
  const ecrireMeta = m => localStorage.setItem(META, JSON.stringify({ ...lireMeta(), ...m }));
  function statut(t) { etat = t; const el = document.getElementById("sync-etat"); if (el) el.textContent = t; }

  function demarrer() {
    if (!configure()) return;
    const c = config();
    try {
      client = window.supabase.createClient(c.url, c.cle, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "rhum-arrange.sb-auth" } });
    } catch (e) { console.warn(e); statut("Configuration Supabase invalide"); return; }
    client.auth.onAuthStateChange((evt, s) => {
      const avant = session; session = s;
      if (s && !avant) synchroniser();
    });
    client.auth.getSession().then(({ data }) => { session = data.session; if (session) synchroniser(); else statut("Non connecté"); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") synchroniser(); });
    window.addEventListener("online", () => synchroniser());
  }

  // Appelé par sauver() à chaque modification locale.
  function changementLocal() {
    ecrireMeta({ modifie: true });
    if (!session) return;
    clearTimeout(minuteur);
    minuteur = setTimeout(synchroniser, 2000);
  }

  function fusion(distant, local) {
    const parId = (a, b) => {
      const m = new Map((a || []).map(x => [x.id, x]));
      (b || []).forEach(x => m.set(x.id, x));
      return [...m.values()];
    };
    return {
      ...distant, ...local,
      version: Math.max(distant.version || 1, local.version || 1),
      recettes: parId(distant.recettes, local.recettes),
      macerations: parId(distant.macerations, local.macerations)
    };
  }

  // Premier branchement d'un appareil : les données en ligne priment ; on garde seulement
  // ce que cet appareil a en propre (bocaux, recettes créées ici).
  function premiereFusion(distant, local) {
    const base = new Set((window.RECETTES_INITIALES || []).map(r => r.id));
    const idsR = new Set((distant.recettes || []).map(r => r.id));
    const idsB = new Set((distant.macerations || []).map(b => b.id));
    return {
      ...distant,
      recettes: [...(distant.recettes || []), ...(local.recettes || []).filter(r => !idsR.has(r.id) && !base.has(r.id))],
      macerations: [...(distant.macerations || []), ...(local.macerations || []).filter(b => !idsB.has(b.id))]
    };
  }

  async function envoyer() {
    const maj = new Date().toISOString();
    const { error } = await client.from("donnees").upsert({ user_id: session.user.id, contenu: donnees, maj });
    if (error) throw error;
    ecrireMeta({ derniereSync: maj, modifie: false });
  }

  async function synchroniser() {
    if (!client || !session) return;
    if (!navigator.onLine) { statut("Hors ligne : la synchro reprendra au retour du réseau"); return; }
    if (enCours) { relancer = true; return; }
    enCours = true; statut("Synchronisation…");
    try {
      const meta = lireMeta();
      const { data: ligne, error } = await client.from("donnees").select("contenu, maj").eq("user_id", session.user.id).maybeSingle();
      if (error) throw error;
      let recu = false;
      if (!ligne) {
        await envoyer();                                   // premier appareil : on envoie tout
      } else if (new Date(ligne.maj).getTime() !== new Date(meta.derniereSync || 0).getTime()) {
        // l'autre appareil a changé quelque chose
        const distant = ligne.contenu;
        // jamais synchronisé sur cet appareil → les données en ligne priment
        donnees = migrer(!meta.derniereSync ? premiereFusion(distant, donnees) : meta.modifie ? fusion(distant, donnees) : distant);
        localStorage.setItem(CLE, JSON.stringify(donnees));
        recu = true;
        if (meta.modifie) await envoyer(); else ecrireMeta({ derniereSync: ligne.maj, modifie: false });
      } else if (meta.modifie) {
        await envoyer();
      }
      await synchroniserImages();
      statut("À jour · " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));
      if (recu) {
        majBadge();
        if (!document.activeElement || !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) router();
        toast("Mis à jour depuis ton autre appareil");
      }
    } catch (e) {
      console.warn("Synchro", e);
      statut("Erreur de synchro : " + (e.message || e) + " (nouvel essai plus tard)");
    } finally {
      enCours = false;
      if (relancer) { relancer = false; setTimeout(synchroniser, 500); }
    }
  }

  // Images référencées par les données (hors étiquettes livrées avec l'appli).
  function clesImages() {
    const s = new Set();
    donnees.recettes.forEach(r => Object.values(r.etiquettes || {}).forEach(k => { if (k && !estFichierEtiquette(k)) s.add(k); }));
    donnees.macerations.forEach(b => {
      if (b.photoId) s.add(b.photoId);
      (b.journal || []).forEach(j => j.photoId && s.add(j.photoId));
    });
    return [...s];
  }
  async function synchroniserImages() {
    const cles = clesImages();
    if (!cles.length) return;
    const dossier = session.user.id;
    const { data: liste, error } = await client.storage.from("images").list(dossier, { limit: 1000 });
    if (error) throw error;
    const distants = new Set((liste || []).map(f => f.name));
    for (const cle of cles) {
      const local = await photos.lire(cle).catch(() => null);
      if (local && !distants.has(cle)) {
        const blob = await (await fetch(local)).blob();
        const { error: e } = await client.storage.from("images").upload(`${dossier}/${cle}`, blob, { contentType: blob.type, upsert: true });
        if (e) throw e;
      } else if (!local && distants.has(cle)) {
        const { data: blob, error: e } = await client.storage.from("images").download(`${dossier}/${cle}`);
        if (e) throw e;
        await photos.ecrire(cle, await lireFichier(blob));
      }
    }
  }

  async function connexion(email, mdp, creer) {
    if (!client) throw new Error("Synchro pas encore configurée");
    ecrireMeta({ derniereSync: null, modifie: true });
    const r = creer ? await client.auth.signUp({ email, password: mdp }) : await client.auth.signInWithPassword({ email, password: mdp });
    if (r.error) {
      const m = r.error.message || "";
      if (/invalid login/i.test(m)) throw new Error("E-mail ou mot de passe incorrect");
      if (/already registered/i.test(m)) throw new Error("Ce compte existe déjà : utilise « Se connecter »");
      if (/password/i.test(m) && creer) throw new Error("Mot de passe trop court (6 caractères minimum)");
      if (/confirm/i.test(m)) throw new Error("Confirme d'abord ton e-mail (lien reçu), ou décoche « Confirm email » dans Supabase");
      throw new Error(m);
    }
    if (creer && !r.data.session) throw new Error("Compte créé : confirme l'e-mail reçu puis connecte-toi");
    // Premier branchement de cet appareil : s'il existe déjà des données en ligne, elles priment
    // sur les recettes de base de cet appareil (on fusionne pour ne rien perdre).
  }
  async function deconnexion() {
    if (client) await client.auth.signOut();
    session = null; ecrireMeta({ derniereSync: null }); statut("Non connecté");
  }

  return {
    demarrer, changementLocal, synchroniser, connexion, deconnexion, configure,
    get session() { return session; }, get etat() { return etat; }, get client() { return client; }, config
  };
})();
