// MODE DÉMO : fausses données enregistrées dans le navigateur (localStorage).
// Sert à essayer le site sans rien configurer. Rien n'est envoyé sur Internet.

const CLE_DB = 'gn-demo-db-v6';
const CLE_SESSION = 'gn-demo-session';
const TAILLE_MAX = 1.5 * 1024 * 1024; // le navigateur a peu de place en démo

const id = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const maintenant = () => new Date().toISOString();

function dansNJours(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function fichierTexte(texte) {
  return 'data:text/plain;charset=utf-8,' + encodeURIComponent(texte);
}

const GUIDE = 'arch-guide';
const GENEA = 'arch-genealogue';

function competencesDeDepart() {
  const c = (nom, cout, archetype_id, description, effet) => ({ id: 'comp-' + nom.toLowerCase().normalize('NFD').replace(/[^a-z]+/g, '-'), nom, cout, archetype_id, description, effet });
  return [
    c('Survie en milieu instable', 1, null, 'Sait se déplacer dans les bulles temporelles sans perdre pied.', 'Peut traverser une bulle instable en annonçant « Ancré » sans subir de désorientation.'),
    c('Fouille d\'anomalie', 1, null, 'Repère ce qui n\'est pas à sa place dans une époque.', 'Peut fouiller une anomalie (1 minute de RP) et recevoir la carte indice associée.'),
    c('Premiers secours', 2, null, 'Connaît les gestes qui maintiennent quelqu\'un en vie.', 'Stabilise un personnage à terre en 1 minute de RP : il ne bascule pas dans le Chaos tant qu\'on le soigne.'),
    c('Combat rapproché', 2, null, 'Entraîné au combat au corps à corps.', 'Peut utiliser les armes de mêlée longues et bloquer avec un bouclier.'),
    c('Mémoire tenace', 2, null, 'Ses souvenirs résistent au temps qui se défait.', 'Lors d\'une instance de récupération de son fantôme, l\'équipe gagne 2 minutes de recherche.'),
    c('Regard fixe', 3, null, 'Sait soutenir le regard des Chronophages.', 'Une fois par instance, en fixant un Chronophage dans les yeux et en annonçant « Figé », l\'immobilise 10 secondes.'),
    c('Vision du passé', 3, GUIDE, 'Perçoit l\'histoire d\'un objet, d\'un lieu ou d\'une anomalie.', 'Une fois par jour, touche une cible et demande à un orga une vision de son passé. Coûte des années de vie (coût inconnu du joueur).'),
    c('Écho du futur', 4, GUIDE, 'Entrevoit un fragment de ce qui va arriver.', 'Une fois par GN, reçoit d\'un orga un fragment de futur. Coûte beaucoup d\'années de vie.'),
    c('Lecture de lignée', 3, GENEA, 'Sait croiser les indices généalogiques.', 'En réunissant les 3 cartes d\'un trio (joueur, ascendant, position), peut placer un ascendant dans l\'arbre d\'un PJ.'),
    c('Ancrage de lignée', 4, GENEA, 'Peut sceller une lignée complète sur la fresque.', 'Une fois un arbre complété, le reporte sur la fresque : ses ascendants primordiaux sont protégés. Coûte des années de vie.'),
  ];
}

function donneesDeDepart() {
  const comps = competencesDeDepart();
  const cid = (nom) => comps.find((x) => x.nom === nom).id;
  const admin = 'demo-admin', mjplus = 'demo-mjplus', mj = 'demo-mj', alice = 'demo-alice', bastien = 'demo-bastien', chloe = 'demo-chloe';
  return {
    evenement: {
      id: 1,
      nom: 'Chronophages',
      sous_titre: 'GN SF temporelle et post-apo',
      date_debut: dansNJours(120),
      date_fin: dansNJours(122),
      lieu: 'Lieu à confirmer',
      presentation: 'Le temps est en train d\'être dévoré. Des créatures appelées Chronophages rongent la chronologie comme des mites rongent un tissu : elles peuvent frapper une personne aujourd\'hui et, à travers elle, effacer un ancêtre dans le passé ou un descendant dans le futur.\n\nRéfugiés dans une zone de non-temps, vous partirez en instance à différentes époques pour traquer les anomalies temporelles et réparer le temps. Mais modifier la chronologie a un prix : chacun possède un nombre caché d\'années de vie…\n\nCe texte est un exemple : les MJ peuvent le modifier depuis l\'espace MJ, onglet « Événement & site ».',
      points_competences: 10,
      infos_pratiques: 'Arrivée la veille du jeu à partir de 16 h.\nRepas fournis pendant tout le jeu.\nPrévoir un costume, un sac de couchage et une lampe.',
    },
    archetypes: [
      { id: GUIDE, nom: 'Guide', description: 'Capte des fragments du passé ou du futur. Chaque vision coûte des années de vie.' },
      { id: GENEA, nom: 'Généalogue', description: 'Reconstitue les lignées pour savoir de quels ancêtres dépend l\'existence de chacun.' },
    ],
    competences: comps,
    users: [
      { id: admin, email: 'admin@demo.fr', password: 'demo', last_sign_in_at: maintenant() },
      { id: mjplus, email: 'mjplus@demo.fr', password: 'demo' },
      { id: mj, email: 'mj@demo.fr', password: 'demo' },
      { id: alice, email: 'alice@demo.fr', password: 'demo' },
      { id: bastien, email: 'bastien@demo.fr', password: 'demo' },
      { id: chloe, email: 'chloe@demo.fr', password: 'demo' },
    ],
    profiles: [
      { id: admin, email: 'admin@demo.fr', role: 'admin', prenom: 'Morgane', nom: 'Jardin', created_at: maintenant() },
      { id: mjplus, email: 'mjplus@demo.fr', role: 'mjplus', prenom: 'Théo', nom: 'Brunel', created_at: maintenant() },
      { id: mj, email: 'mj@demo.fr', role: 'mj', prenom: 'Léa', nom: 'Dumas', created_at: maintenant() },
      {
        id: alice, email: 'alice@demo.fr', role: 'joueur', prenom: 'Alice', nom: 'Martin',
        date_naissance: '1995-04-12', telephone: '06 12 34 56 78', discord: 'iris_vss', urgence_nom: 'Paul Martin (frère)',
        urgence_telephone: '06 98 76 54 32', regime: 'Végétarien', sante: '', remarques: '', created_at: maintenant(),
        inscription_valide_le: maintenant(), inscription_valide_par: mjplus,
      },
      {
        id: bastien, email: 'bastien@demo.fr', role: 'joueur', prenom: 'Bastien', nom: 'Leroy',
        date_naissance: '2001-09-30', telephone: '07 11 22 33 44', urgence_nom: 'Sophie Leroy (mère)',
        urgence_telephone: '07 55 66 77 88', regime: 'Aucun', sante: 'Allergie aux noix', remarques: '', created_at: maintenant(),
      },
      { id: chloe, email: 'chloe@demo.fr', role: 'joueur', prenom: 'Chloé', nom: '', created_at: maintenant() },
    ],
    personnages: [
      {
        id: id(), joueur_id: alice, nom: 'Iris Vasseur', archetype_id: GUIDE,
        concept: 'Ancienne archiviste qui entrevoit des fragments du futur, au prix de ses années.',
        ancre: 'Une montre à gousset arrêtée sur 4 h 17',
        description: 'Iris s\'est réveillée dans le non-temps sans souvenir de son arrivée...',
        competences: [cid('Vision du passé'), cid('Regard fixe'), cid('Fouille d\'anomalie'), cid('Survie en milieu instable')], statut: 'valide', commentaire_mj: 'Super perso, on te prépare un BG aux petits oignons !',
        valide_referent_le: maintenant(), valide_referent_par: mj, valide_mjplus_le: maintenant(), valide_mjplus_par: mjplus, updated_at: maintenant(),
      },
      {
        id: id(), joueur_id: bastien, nom: 'Malo Kerbrat', archetype_id: GENEA,
        concept: 'Reconstitue les lignées pour savoir qui protéger… ou qui effacer.', ancre: 'Un carnet de famille annoté', description: '', competences: [cid('Lecture de lignée'), cid('Premiers secours')], statut: 'soumis', commentaire_mj: null, updated_at: maintenant(),
      },
    ],
    bg_fichiers: [
      {
        id: id(), joueur_id: alice, nom: 'BG - Iris Vasseur.txt', created_at: maintenant(),
        valide_referent_le: maintenant(), valide_referent_par: mj, valide_mjplus_le: maintenant(), valide_mjplus_par: mjplus,
        url: fichierTexte('BG d\'Iris Vasseur\n\n(Fichier d\'exemple du mode démo.)'),
      },
    ],
    annonces: [
      {
        id: id(), titre: 'Les inscriptions sont ouvertes !', created_at: maintenant(),
        contenu: 'Bienvenue à toutes et à tous. Pensez à remplir votre profil, à créer votre personnage et à choisir votre ancre temporelle avant la fin du mois.',
      },
    ],
    mj_fichiers: [
      {
        id: id(), categorie: 'Lore', titre: 'Origine des Chronophages', description: 'La vérité cachée sur plusieurs opus (ne pas diffuser !).',
        nom: 'chronologie.txt', auteur: 'Morgane Jardin', created_at: maintenant(),
        url: fichierTexte('Origine des Chronophages\n\n(Fichier d\'exemple du mode démo.)'),
      },
    ],
    taches: [
      { id: 'tache-1', ordre: 1, titre: 'Compléter mon profil', verification: 'profil_complet', description: 'Nom, téléphone, contact d\'urgence…', echeance: dansNJours(14) },
      { id: 'tache-2', ordre: 2, titre: 'Faire valider mon inscription', verification: 'inscription_validee', description: 'Un MJ+ vérifie vos informations.', echeance: dansNJours(21) },
      { id: 'tache-3', ordre: 3, titre: 'Créer ma fiche et l\'envoyer aux MJ', verification: 'fiche_envoyee', description: 'Choisissez vos compétences puis cliquez sur « Envoyer aux MJ ».', echeance: dansNJours(5) },
      { id: 'tache-4', ordre: 4, titre: 'Obtenir la validation de ma fiche', verification: 'fiche_validee', description: 'Votre MJ référent puis un MJ+ valident la fiche.', echeance: dansNJours(45) },
      { id: 'tache-5', ordre: 5, titre: 'Recevoir mon BG', verification: 'bg_recu', description: 'Les MJ le déposent dans « Mon BG ».', echeance: dansNJours(75) },
      { id: 'tache-6', ordre: 6, titre: 'Apporter mon ancre temporelle', verification: 'manuelle', description: 'Préparez l\'objet réel qui représente votre ancre et prévoyez de le protéger.', echeance: dansNJours(110) },
    ],
    taches_faites: [],
    equipe: [
      { id: 'eq-1', ordre: 1, nom: 'Morgane Jardin', role_orga: 'Coordination générale', bio: 'Organise des GN depuis dix ans. Garde le planning et la boussole du projet.', photo_url: null },
      { id: 'eq-2', ordre: 2, nom: 'Théo Brunel', role_orga: 'Scénario et lore', bio: 'Écrit la trame des Chronophages et la vérité sur leur origine… que vous ne connaîtrez pas tout de suite.', photo_url: null },
      { id: 'eq-3', ordre: 3, nom: 'Léa Dumas', role_orga: 'Suivi des joueurs', bio: 'MJ référente : votre interlocutrice pour votre personnage et votre BG.', photo_url: null },
    ],
    referents: [
      { joueur_id: alice, mj_id: mj },
      { joueur_id: bastien, mj_id: mj },
      { joueur_id: chloe, mj_id: mjplus },
    ],
    secrets_mj: [
      { joueur_id: alice, annees_vie: 42, traits_secrets: '', notes: 'Vision du futur prévue samedi soir.' },
      { joueur_id: bastien, annees_vie: 17, traits_secrets: 'Est lui-même une anomalie temporelle.', notes: '' },
    ],
    documents: [
      {
        id: id(), titre: 'Règles du jeu', description: 'Les règles de base, à lire avant le jeu.',
        nom: 'regles.txt', created_at: maintenant(),
        url: fichierTexte('Règles du jeu\n\n(Fichier d\'exemple du mode démo.)'),
      },
    ],
  };
}

function lireDb() {
  try {
    const brut = localStorage.getItem(CLE_DB);
    if (brut) return JSON.parse(brut);
  } catch (e) { /* données abîmées : on repart de zéro */ }
  const db = donneesDeDepart();
  ecrireDb(db);
  return db;
}

function ecrireDb(db) {
  try {
    localStorage.setItem(CLE_DB, JSON.stringify(db));
  } catch (e) {
    throw new Error('Le navigateur n\'a plus de place pour la démo. Utilisez un fichier plus petit.');
  }
}

function lireFichier(file) {
  if (file.size > TAILLE_MAX) {
    return Promise.reject(new Error('En mode démo, les fichiers sont limités à 1,5 Mo.'));
  }
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => ko(new Error('Impossible de lire le fichier.'));
    r.readAsDataURL(file);
  });
}

const copie = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));

export function create() {
  const moi = () => {
    const uid = localStorage.getItem(CLE_SESSION);
    return uid ? lireDb().profiles.find((p) => p.id === uid) : null;
  };
  const NIVEAU = { joueur: 0, mj: 1, mjplus: 2, admin: 3 };
  const niveau = () => NIVEAU[moi()?.role] ?? -1;
  const exigerMj = () => {
    if (niveau() < 1) throw new Error('Réservé aux MJ.');
  };
  const exigerMjPlus = () => {
    if (niveau() < 2) throw new Error('Réservé aux MJ+.');
  };
  const exigerAdmin = () => {
    if (niveau() < 3) throw new Error('Réservé aux administrateurs.');
  };
  const estReferent = (jid) => (lireDb().referents || []).some((r) => r.joueur_id === jid && r.mj_id === moi()?.id);
  // Comme dans la vraie base : un MJ ne gère que les joueurs dont il est référent, un MJ+ gère tout le monde
  const peutGerer = (jid) => niveau() >= 2 || (niveau() >= 1 && estReferent(jid));
  const exigerGerer = (jid) => {
    if (!peutGerer(jid)) throw new Error('Vous n\'êtes pas MJ référent de ce joueur.');
  };
  const appliquerValidation = (obj, type, oui) => {
    if (type === 'referent') {
      if (oui && !estReferent(obj.joueur_id)) throw new Error('Seul un MJ référent de ce joueur peut donner cette validation.');
      if (!oui) exigerGerer(obj.joueur_id);
    } else {
      exigerMjPlus();
    }
    obj[`valide_${type}_le`] = oui ? maintenant() : null;
    obj[`valide_${type}_par`] = oui ? moi().id : null;
  };
  const bgVisible = (b) => peutGerer(b.joueur_id) || (b.joueur_id === moi()?.id && b.valide_referent_le && b.valide_mjplus_le);
  const PERSONNEL = ['email', 'date_naissance', 'telephone', 'discord', 'urgence_nom', 'urgence_telephone', 'regime', 'sante', 'remarques', 'inscription_valide_le', 'inscription_valide_par'];
  // Comme dans la vraie base : un MJ classique ne voit pas les infos personnelles des autres
  const filtrer = (p) => {
    if (!p) return p;
    const visible = p.id === moi()?.id || niveau() >= 2;
    const r = { ...p, infos_visibles: visible };
    if (!visible) PERSONNEL.forEach((k) => delete r[k]);
    return r;
  };

  return {
    mode: 'demo',

    resetDemo() {
      localStorage.removeItem(CLE_DB);
      localStorage.removeItem(CLE_SESSION);
    },
    comptesDemo() {
      return lireDb().profiles.map((p) => ({ email: p.email, role: p.role, nom: `${p.prenom || ''} ${p.nom || ''}`.trim() }))
        .sort((a, b) => (NIVEAU[b.role] - NIVEAU[a.role]));
    },

    // ----- Comptes -----
    async getSession() {
      const p = moi();
      return p ? { user: { id: p.id, email: p.email }, profile: { ...copie(p), infos_visibles: true } } : null;
    },
    async signIn(email, password) {
      const u = lireDb().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
      if (!u || u.password !== password) throw new Error('Email ou mot de passe incorrect.');
      localStorage.setItem(CLE_SESSION, u.id);
      const db = lireDb();
      db.users.find((x) => x.id === u.id).last_sign_in_at = maintenant();
      ecrireDb(db);
    },
    async signUp(email, password) {
      const db = lireDb();
      email = email.trim().toLowerCase();
      if (db.users.some((x) => x.email === email)) throw new Error('Un compte existe déjà avec cet email.');
      if (password.length < 6) throw new Error('Le mot de passe doit faire au moins 6 caractères.');
      const uid = id();
      db.users.push({ id: uid, email, password });
      db.profiles.push({ id: uid, email, role: 'joueur', created_at: maintenant() });
      ecrireDb(db);
      localStorage.setItem(CLE_SESSION, uid);
      return { needsConfirmation: false };
    },
    async resetPassword(email) {
      if (niveau() >= 3) return; // en démo, on fait comme si l'email était parti
      void email;
      throw new Error('En mode démo, aucun email n\'est envoyé. Les comptes démo utilisent le mot de passe « demo ».');
    },
    async updatePassword() {},
    async signOut() {
      localStorage.removeItem(CLE_SESSION);
    },

    // ----- Événement -----
    async getEvent() {
      return copie(lireDb().evenement);
    },
    async saveEvent(d) {
      exigerMjPlus();
      const db = lireDb();
      db.evenement = { ...db.evenement, ...d };
      ecrireDb(db);
    },

    // ----- Annonces -----
    async listAnnonces() {
      return copie(lireDb().annonces).sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async createAnnonce(d) {
      exigerMjPlus();
      const db = lireDb();
      db.annonces.push({ id: id(), created_at: maintenant(), ...d });
      ecrireDb(db);
    },
    async deleteAnnonce(aid) {
      exigerMjPlus();
      const db = lireDb();
      db.annonces = db.annonces.filter((a) => a.id !== aid);
      ecrireDb(db);
    },

    // ----- Profils -----
    async listProfiles() {
      exigerMj();
      return copie(lireDb().profiles).filter((p) => p.role !== 'joueur' || peutGerer(p.id)).map(filtrer);
    },
    async getProfile(pid) {
      const p = lireDb().profiles.find((x) => x.id === pid);
      if (!p || (pid !== moi()?.id && p.role === 'joueur' && !peutGerer(pid))) return null;
      return filtrer(copie(p));
    },
    async validerInscription(joueurId, oui) {
      exigerMjPlus();
      const db = lireDb();
      const p = db.profiles.find((x) => x.id === joueurId);
      p.inscription_valide_le = oui ? maintenant() : null;
      p.inscription_valide_par = oui ? moi().id : null;
      ecrireDb(db);
    },
    async listReferents() {
      const db = lireDb();
      return copie((db.referents || []).filter((r) => r.joueur_id === moi()?.id || r.mj_id === moi()?.id || niveau() >= 2));
    },
    async setReferents(joueurId, mjIds) {
      exigerMjPlus();
      const db = lireDb();
      db.referents = (db.referents || []).filter((r) => r.joueur_id !== joueurId)
        .concat(mjIds.map((m) => ({ joueur_id: joueurId, mj_id: m })));
      ecrireDb(db);
    },
    async listOrganisateurs() {
      return lireDb().profiles.filter((p) => p.role !== 'joueur').map(({ id: pid, prenom, nom, role }) => ({ id: pid, prenom, nom, role }));
    },
    async listComptes() {
      exigerAdmin();
      const db = lireDb();
      return db.profiles.map((p) => {
        const u = db.users.find((x) => x.id === p.id) || {};
        return {
          id: p.id, email: p.email, role: p.role, prenom: p.prenom, nom: p.nom, created_at: p.created_at,
          last_sign_in_at: u.last_sign_in_at || null, email_confirmed_at: p.created_at,
        };
      }).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    },
    async saveProfile(pid, d) {
      const db = lireDb();
      const p = db.profiles.find((x) => x.id === pid);
      if (!p) throw new Error('Profil introuvable.');
      if (pid !== moi()?.id && niveau() < 2) throw new Error('Réservé aux MJ+.');
      if ('role' in d && d.role !== p.role) {
        if (niveau() < 3) throw new Error('Seul un administrateur peut changer un rôle.');
        if (pid === moi().id) throw new Error('Vous ne pouvez pas changer votre propre rôle.');
      }
      const modifiePerso = PERSONNEL.some((k) => k in d && d[k] !== p[k]);
      Object.assign(p, d, { email: p.email });
      // toute modification par quelqu'un d'autre qu'un MJ+ remet l'inscription en attente
      if (niveau() < 2 && modifiePerso) { p.inscription_valide_le = null; p.inscription_valide_par = null; }
      ecrireDb(db);
    },

    // ----- Personnages -----
    async getPersonnage(joueurId) {
      if (joueurId !== moi()?.id && !peutGerer(joueurId)) return null;
      return copie(lireDb().personnages.find((p) => p.joueur_id === joueurId) || null);
    },
    async savePersonnage(joueurId, d) {
      const db = lireDb();
      const estMj = niveau() >= 1;
      if (!estMj && joueurId !== moi()?.id) throw new Error('Accès refusé.');
      if (estMj) exigerGerer(joueurId);
      let p = db.personnages.find((x) => x.joueur_id === joueurId);
      ['valide_referent_le', 'valide_referent_par', 'valide_mjplus_le', 'valide_mjplus_par'].forEach((k) => delete d[k]);
      if (d.statut === 'valide') d.statut = 'soumis'; // « validée » ne s'obtient que par la double validation
      if (!estMj) {
        if (p && (p.statut === 'valide' || p.valide_referent_le || p.valide_mjplus_le)) {
          throw new Error('Votre fiche est en cours de validation ou validée par les MJ : elle ne peut plus être modifiée.');
        }
        delete d.commentaire_mj;
        delete d.archetype_id;
        const arch = p?.archetype_id || null;
        const choisies = [...new Set(d.competences || [])].map((cid) => db.competences.find((c) => c.id === cid));
        if (choisies.some((c) => !c || (c.archetype_id && c.archetype_id !== arch))) {
          throw new Error('Une compétence choisie n\'est pas disponible pour votre archétype.');
        }
        const total = choisies.reduce((t, c) => t + c.cout, 0);
        const budget = db.evenement.points_competences ?? 10;
        if (total > budget) throw new Error(`Trop de points dépensés (${total} sur ${budget}).`);
      } else if (niveau() < 2 && d.competences) {
        const total = d.competences.map((cid) => db.competences.find((c) => c.id === cid)).filter(Boolean).reduce((t, c) => t + c.cout, 0);
        const budget = db.evenement.points_competences ?? 10;
        if (total > budget) throw new Error(`Trop de points dépensés (${total} sur ${budget}). Seul un MJ+ peut dépasser le budget.`);
      }
      if (!p) {
        p = { id: id(), joueur_id: joueurId, competences: [], statut: 'brouillon' };
        db.personnages.push(p);
      }
      Object.assign(p, d, { updated_at: maintenant() });
      ecrireDb(db);
    },
    async listPersonnages() {
      exigerMj();
      return copie(lireDb().personnages).filter((p) => peutGerer(p.joueur_id));
    },
    // type : 'referent' ou 'mjplus' ; oui = false retire la validation
    async validerPerso(joueurId, type, oui) {
      const db = lireDb();
      const p = db.personnages.find((x) => x.joueur_id === joueurId);
      if (!p) throw new Error('Pas de fiche à valider.');
      appliquerValidation(p, type, oui);
      p.statut = p.valide_referent_le && p.valide_mjplus_le ? 'valide' : (p.statut === 'valide' ? 'soumis' : p.statut);
      ecrireDb(db);
    },
    async deverrouillerPerso(joueurId) {
      exigerGerer(joueurId);
      const db = lireDb();
      const p = db.personnages.find((x) => x.joueur_id === joueurId);
      Object.assign(p, { valide_referent_le: null, valide_referent_par: null, valide_mjplus_le: null, valide_mjplus_par: null, statut: 'soumis' });
      ecrireDb(db);
    },

    // ----- BG -----
    async listBg(joueurId) {
      const tout = lireDb().bg_fichiers.filter(bgVisible);
      return copie(joueurId ? tout.filter((b) => b.joueur_id === joueurId) : tout)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async uploadBg(joueurId, file) {
      exigerGerer(joueurId);
      const url = await lireFichier(file);
      const db = lireDb();
      db.bg_fichiers.push({ id: id(), joueur_id: joueurId, nom: file.name, url, created_at: maintenant() });
      ecrireDb(db);
    },
    async deleteBg(item) {
      exigerMjPlus();
      const db = lireDb();
      db.bg_fichiers = db.bg_fichiers.filter((b) => b.id !== item.id);
      ecrireDb(db);
    },
    async bgUrl(item) {
      if (!bgVisible(item)) throw new Error('Accès refusé.');
      return item.url;
    },
    async validerBg(item, type, oui) {
      const db = lireDb();
      const b = db.bg_fichiers.find((x) => x.id === item.id);
      appliquerValidation(b, type, oui);
      ecrireDb(db);
    },

    // ----- Archétypes et compétences -----
    async listArchetypes() {
      return copie(lireDb().archetypes || []).sort((a, b) => a.nom.localeCompare(b.nom));
    },
    async saveArchetype(d) {
      exigerMjPlus();
      const db = lireDb();
      if (db.archetypes.some((a) => a.nom.toLowerCase() === d.nom.toLowerCase() && a.id !== d.id)) throw new Error('Cet archétype existe déjà.');
      if (d.id) Object.assign(db.archetypes.find((a) => a.id === d.id), d);
      else db.archetypes.push({ ...d, id: id() });
      ecrireDb(db);
    },
    async deleteArchetype(aid) {
      exigerMjPlus();
      const db = lireDb();
      db.archetypes = db.archetypes.filter((a) => a.id !== aid);
      db.competences.forEach((c) => { if (c.archetype_id === aid) c.archetype_id = null; });
      db.personnages.forEach((p) => { if (p.archetype_id === aid) p.archetype_id = null; });
      ecrireDb(db);
    },
    async listCompetences() {
      return copie(lireDb().competences || []).sort((a, b) => a.cout - b.cout || a.nom.localeCompare(b.nom));
    },
    async saveCompetence(d) {
      exigerMjPlus();
      const db = lireDb();
      if (d.id) Object.assign(db.competences.find((c) => c.id === d.id), d);
      else db.competences.push({ ...d, id: id() });
      ecrireDb(db);
    },
    async deleteCompetence(cid) {
      exigerMjPlus();
      const db = lireDb();
      db.competences = db.competences.filter((c) => c.id !== cid);
      ecrireDb(db);
    },

    // ----- Fiche secrète MJ -----
    async getSecret(joueurId) {
      if (!peutGerer(joueurId)) return null;
      return copie((lireDb().secrets_mj || []).find((x) => x.joueur_id === joueurId) || null);
    },
    async listSecrets() {
      exigerMj();
      return copie(lireDb().secrets_mj || []).filter((x) => peutGerer(x.joueur_id));
    },
    async saveSecret(joueurId, d) {
      exigerGerer(joueurId);
      const db = lireDb();
      db.secrets_mj ||= [];
      let x = db.secrets_mj.find((y) => y.joueur_id === joueurId);
      if (!x) { x = { joueur_id: joueurId }; db.secrets_mj.push(x); }
      Object.assign(x, d, { updated_at: maintenant() });
      ecrireDb(db);
    },

    async deleteAccount(joueurId) {
      exigerAdmin();
      if (joueurId === moi().id) throw new Error('Vous ne pouvez pas supprimer votre propre compte.');
      const db = lireDb();
      const garder = (x) => x.joueur_id !== joueurId;
      db.users = db.users.filter((u) => u.id !== joueurId);
      db.profiles = db.profiles.filter((p) => p.id !== joueurId);
      db.personnages = db.personnages.filter(garder);
      db.bg_fichiers = db.bg_fichiers.filter(garder);
      db.secrets_mj = (db.secrets_mj || []).filter(garder);
      db.referents = (db.referents || []).filter((r) => r.joueur_id !== joueurId && r.mj_id !== joueurId);
      ecrireDb(db);
    },

    // ----- Espace privé MJ -----
    async listMjFichiers() {
      exigerMj();
      return copie(lireDb().mj_fichiers || []).sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async uploadMjFichier({ categorie, titre, description, auteur, file }) {
      exigerMj();
      const url = await lireFichier(file);
      const db = lireDb();
      (db.mj_fichiers ||= []).push({ id: id(), categorie, titre, description, auteur, nom: file.name, url, created_at: maintenant() });
      ecrireDb(db);
    },
    async deleteMjFichier(item) {
      exigerMjPlus();
      const db = lireDb();
      db.mj_fichiers = db.mj_fichiers.filter((f) => f.id !== item.id);
      ecrireDb(db);
    },
    async mjFichierUrl(item) {
      exigerMj();
      return item.url;
    },

    // ----- Tâches des joueurs -----
    async listTaches() {
      return copie(lireDb().taches || []).sort((a, b) => a.ordre - b.ordre);
    },
    async saveTache(d) {
      exigerMjPlus();
      const db = lireDb();
      if (d.id) Object.assign(db.taches.find((t) => t.id === d.id), d);
      else db.taches.push({ ...d, id: id() });
      ecrireDb(db);
    },
    async deleteTache(tid) {
      exigerMjPlus();
      const db = lireDb();
      db.taches = db.taches.filter((t) => t.id !== tid);
      db.taches_faites = (db.taches_faites || []).filter((f) => f.tache_id !== tid);
      ecrireDb(db);
    },
    async listTachesFaites() {
      return copie(lireDb().taches_faites || []).filter((f) => f.joueur_id === moi()?.id || peutGerer(f.joueur_id));
    },
    async cocherTache(tacheId, joueurId, oui) {
      if (joueurId !== moi()?.id) exigerGerer(joueurId);
      const db = lireDb();
      db.taches_faites = (db.taches_faites || []).filter((f) => !(f.tache_id === tacheId && f.joueur_id === joueurId));
      if (oui) db.taches_faites.push({ tache_id: tacheId, joueur_id: joueurId, fait_le: maintenant() });
      ecrireDb(db);
    },

    // ----- Équipe orga -----
    async listEquipe() {
      return copie(lireDb().equipe || []).sort((a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom));
    },
    async saveEquipe(d, photo) {
      exigerMjPlus();
      const champs = { ...d };
      if (photo) champs.photo_url = await lireFichier(photo);
      const db = lireDb();
      db.equipe ||= [];
      if (champs.id) Object.assign(db.equipe.find((m) => m.id === champs.id), champs);
      else db.equipe.push({ ...champs, id: id() });
      ecrireDb(db);
    },
    async deleteEquipe(item) {
      exigerMjPlus();
      const db = lireDb();
      db.equipe = db.equipe.filter((m) => m.id !== item.id);
      ecrireDb(db);
    },

    // ----- Documents publics -----
    async listDocuments() {
      return copie(lireDb().documents).sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async uploadDocument({ titre, description, file }) {
      exigerMj();
      const url = await lireFichier(file);
      const db = lireDb();
      db.documents.push({ id: id(), titre, description, nom: file.name, url, created_at: maintenant() });
      ecrireDb(db);
    },
    async deleteDocument(item) {
      exigerMjPlus();
      const db = lireDb();
      db.documents = db.documents.filter((d) => d.id !== item.id);
      ecrireDb(db);
    },
    async documentUrl(item) {
      return item.url;
    },
  };
}
