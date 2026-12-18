// Accès aux données via Supabase (mode réel).

const MESSAGES = {
  'Invalid login credentials': 'Email ou mot de passe incorrect.',
  'Email not confirmed': 'Votre email n\'est pas encore confirmé : cliquez sur le lien reçu par email.',
  'User already registered': 'Un compte existe déjà avec cet email.',
};

function traduire(message) {
  if (MESSAGES[message]) return MESSAGES[message];
  if (/Password should be at least/i.test(message)) return 'Le mot de passe doit faire au moins 6 caractères.';
  if (/rate limit/i.test(message)) return 'Trop de tentatives, réessayez dans quelques minutes.';
  return message;
}

function check({ data, error }) {
  if (error) throw new Error(traduire(error.message));
  return data;
}

function nomDeFichierSur(nom) {
  return nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_');
}

const CHAMPS_PUBLICS = ['prenom', 'nom', 'role'];
const CHAMPS_PERSO = ['date_naissance', 'telephone', 'discord', 'urgence_nom', 'urgence_telephone', 'regime', 'sante', 'remarques'];

function choisir(d, cles) {
  const r = {};
  cles.forEach((k) => { if (k in d) r[k] = d[k]; });
  return r;
}

// Assemble le profil (nom, rôle) et les infos personnelles (si on a le droit de les voir)
function fusion(profil, coord) {
  if (!profil) return profil;
  const { id, valide_le, valide_par, ...reste } = coord || {};
  return { ...profil, ...reste, inscription_valide_le: valide_le, inscription_valide_par: valide_par, infos_visibles: !!coord };
}

function pageDuSite(page) {
  return location.origin + location.pathname.replace(/[^/]*$/, page);
}

export async function create(url, key) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const sb = createClient(url, key);
  const uid = async () => (await sb.auth.getSession()).data.session?.user.id;
  const validation = async (type, oui) => ({
    [`valide_${type}_le`]: oui ? new Date().toISOString() : null,
    [`valide_${type}_par`]: oui ? await uid() : null,
  });

  return {
    mode: 'supabase',

    // ----- Comptes -----
    async getSession() {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return null;
      const uid = session.user.id;
      const [p, c] = await Promise.all([
        sb.from('profiles').select('*').eq('id', uid).single(),
        sb.from('coordonnees').select('*').eq('id', uid).maybeSingle(),
      ]);
      const profile = fusion(check(p), check(c) || { email: session.user.email });
      return { user: { id: uid, email: session.user.email }, profile };
    },
    async signIn(email, password) {
      check(await sb.auth.signInWithPassword({ email, password }));
    },
    async signUp(email, password) {
      const data = check(await sb.auth.signUp({
        email, password, options: { emailRedirectTo: pageDuSite('espace.html') },
      }));
      return { needsConfirmation: !data.session };
    },
    async resetPassword(email) {
      check(await sb.auth.resetPasswordForEmail(email, { redirectTo: pageDuSite('connexion.html?nouveau=1') }));
    },
    async updatePassword(password) {
      check(await sb.auth.updateUser({ password }));
    },
    async signOut() {
      await sb.auth.signOut();
    },

    // ----- Événement -----
    async getEvent() {
      return check(await sb.from('evenement').select('*').eq('id', 1).maybeSingle()) || {};
    },
    async saveEvent(d) {
      check(await sb.from('evenement').update({ ...d, updated_at: new Date().toISOString() }).eq('id', 1));
    },

    // ----- Annonces -----
    async listAnnonces() {
      return check(await sb.from('annonces').select('*').order('created_at', { ascending: false }));
    },
    async createAnnonce(d) {
      check(await sb.from('annonces').insert(d));
    },
    async deleteAnnonce(id) {
      check(await sb.from('annonces').delete().eq('id', id));
    },

    // ----- Profils -----
    async listProfiles() {
      const [p, c] = await Promise.all([
        sb.from('profiles').select('*').order('nom', { ascending: true, nullsFirst: false }),
        sb.from('coordonnees').select('*'),
      ]);
      const coords = check(c);
      return check(p).map((x) => fusion(x, coords.find((y) => y.id === x.id)));
    },
    async getProfile(id) {
      const [p, c] = await Promise.all([
        sb.from('profiles').select('*').eq('id', id).maybeSingle(),
        sb.from('coordonnees').select('*').eq('id', id).maybeSingle(),
      ]);
      return fusion(check(p), check(c));
    },
    async saveProfile(id, d) {
      const pub = choisir(d, CHAMPS_PUBLICS);
      const perso = choisir(d, CHAMPS_PERSO);
      if (Object.keys(pub).length) check(await sb.from('profiles').update(pub).eq('id', id));
      if (Object.keys(perso).length) check(await sb.from('coordonnees').update(perso).eq('id', id));
    },
    async validerInscription(joueurId, oui) {
      check(await sb.from('coordonnees').update({
        valide_le: oui ? new Date().toISOString() : null, valide_par: oui ? await uid() : null,
      }).eq('id', joueurId));
    },
    // ----- Photo de profil -----
    async uploadPhoto(joueurId, blob) {
      const ancien = check(await sb.from('profiles').select('photo_chemin').eq('id', joueurId).single()).photo_chemin;
      const chemin = `${joueurId}/${Date.now()}.jpg`;
      check(await sb.storage.from('photos').upload(chemin, blob, { contentType: 'image/jpeg' }));
      check(await sb.from('profiles').update({ photo_chemin: chemin }).eq('id', joueurId));
      if (ancien) await sb.storage.from('photos').remove([ancien]);
    },
    async deletePhoto(joueurId) {
      const ancien = check(await sb.from('profiles').select('photo_chemin').eq('id', joueurId).single()).photo_chemin;
      check(await sb.from('profiles').update({ photo_chemin: null }).eq('id', joueurId));
      if (ancien) await sb.storage.from('photos').remove([ancien]);
    },
    // Renvoie { id du profil: adresse de la photo } pour une liste de profils
    async photoUrls(profils) {
      const avec = profils.filter((p) => p.photo_chemin);
      if (!avec.length) return {};
      const liens = check(await sb.storage.from('photos').createSignedUrls(avec.map((p) => p.photo_chemin), 3600));
      const r = {};
      avec.forEach((p, i) => { if (liens[i]?.signedUrl) r[p.id] = liens[i].signedUrl; });
      return r;
    },
    async listReferents() {
      return check(await sb.from('referents').select('*'));
    },
    async setReferents(joueurId, mjIds) {
      check(await sb.from('referents').delete().eq('joueur_id', joueurId));
      if (mjIds.length) check(await sb.from('referents').insert(mjIds.map((m) => ({ joueur_id: joueurId, mj_id: m }))));
    },
    async listOrganisateurs() {
      return check(await sb.from('profiles').select('id, prenom, nom, role').neq('role', 'joueur').order('prenom'));
    },
    async listComptes() {
      return check(await sb.rpc('admin_liste_comptes'));
    },

    // ----- Personnages -----
    async getPersonnage(joueurId) {
      return check(await sb.from('personnages').select('*').eq('joueur_id', joueurId).maybeSingle());
    },
    async savePersonnage(joueurId, d) {
      check(await sb.from('personnages').upsert({ ...d, joueur_id: joueurId }, { onConflict: 'joueur_id' }));
    },
    async listPersonnages() {
      return check(await sb.from('personnages').select('*'));
    },
    async validerPerso(joueurId, type, oui) {
      check(await sb.from('personnages').update(await validation(type, oui)).eq('joueur_id', joueurId));
    },
    async deverrouillerPerso(joueurId) {
      check(await sb.from('personnages').update({
        ...(await validation('referent', false)), ...(await validation('mjplus', false)), statut: 'soumis',
      }).eq('joueur_id', joueurId));
    },

    // ----- BG -----
    async listBg(joueurId) {
      let q = sb.from('bg_fichiers').select('*').order('created_at', { ascending: false });
      if (joueurId) q = q.eq('joueur_id', joueurId);
      return check(await q);
    },
    async uploadBg(joueurId, file) {
      const chemin = `${joueurId}/${Date.now()}-${nomDeFichierSur(file.name)}`;
      check(await sb.storage.from('bg').upload(chemin, file));
      check(await sb.from('bg_fichiers').insert({ joueur_id: joueurId, nom: file.name, chemin }));
    },
    async validerBg(item, type, oui) {
      check(await sb.from('bg_fichiers').update(await validation(type, oui)).eq('id', item.id));
    },
    async deleteBg(item) {
      check(await sb.storage.from('bg').remove([item.chemin]));
      check(await sb.from('bg_fichiers').delete().eq('id', item.id));
    },
    async bgUrl(item, telecharger = true) {
      const data = check(await sb.storage.from('bg').createSignedUrl(item.chemin, 3600, telecharger ? { download: item.nom } : undefined));
      return data.signedUrl;
    },

    // ----- Archétypes et compétences -----
    async listArchetypes() {
      return check(await sb.from('archetypes').select('*').order('nom'));
    },
    async saveArchetype(d) {
      const { id, ...champs } = d;
      if (id) check(await sb.from('archetypes').update(champs).eq('id', id));
      else check(await sb.from('archetypes').insert(champs));
    },
    async deleteArchetype(id) {
      check(await sb.from('archetypes').delete().eq('id', id));
    },
    async listCompetences() {
      return check(await sb.from('competences').select('*').order('cout').order('nom'));
    },
    async saveCompetence(d) {
      const { id, ...champs } = d;
      if (id) check(await sb.from('competences').update(champs).eq('id', id));
      else check(await sb.from('competences').insert(champs));
    },
    async deleteCompetence(id) {
      check(await sb.from('competences').delete().eq('id', id));
    },

    // ----- Fiche secrète MJ -----
    async getSecret(joueurId) {
      return check(await sb.from('secrets_mj').select('*').eq('joueur_id', joueurId).maybeSingle());
    },
    async listSecrets() {
      return check(await sb.from('secrets_mj').select('*'));
    },
    async saveSecret(joueurId, d) {
      check(await sb.from('secrets_mj').upsert({ ...d, joueur_id: joueurId, updated_at: new Date().toISOString() }, { onConflict: 'joueur_id' }));
    },

    async deleteAccount(joueurId) {
      const bgs = check(await sb.from('bg_fichiers').select('chemin').eq('joueur_id', joueurId));
      if (bgs.length) check(await sb.storage.from('bg').remove(bgs.map((b) => b.chemin)));
      check(await sb.rpc('supprimer_compte', { cible: joueurId }));
    },

    // ----- Espace privé MJ -----
    async listMjFichiers() {
      return check(await sb.from('mj_fichiers').select('*').order('created_at', { ascending: false }));
    },
    async uploadMjFichier({ categorie, titre, description, auteur, file }) {
      const chemin = `${nomDeFichierSur(categorie)}/${Date.now()}-${nomDeFichierSur(file.name)}`;
      check(await sb.storage.from('mj').upload(chemin, file));
      check(await sb.from('mj_fichiers').insert({ categorie, titre, description, auteur, nom: file.name, chemin }));
    },
    async deleteMjFichier(item) {
      check(await sb.storage.from('mj').remove([item.chemin]));
      check(await sb.from('mj_fichiers').delete().eq('id', item.id));
    },
    async mjFichierUrl(item, telecharger = true) {
      const data = check(await sb.storage.from('mj').createSignedUrl(item.chemin, 3600, telecharger ? { download: item.nom } : undefined));
      return data.signedUrl;
    },

    // ----- Tâches des joueurs -----
    async listTaches() {
      return check(await sb.from('taches').select('*').order('ordre').order('created_at'));
    },
    async saveTache(d) {
      const { id, ...champs } = d;
      if (id) check(await sb.from('taches').update(champs).eq('id', id));
      else check(await sb.from('taches').insert(champs));
    },
    async deleteTache(id) {
      check(await sb.from('taches').delete().eq('id', id));
    },
    async listTachesFaites() {
      return check(await sb.from('taches_faites').select('*'));
    },
    async cocherTache(tacheId, joueurId, oui) {
      if (oui) check(await sb.from('taches_faites').upsert({ tache_id: tacheId, joueur_id: joueurId }, { onConflict: 'tache_id,joueur_id' }));
      else check(await sb.from('taches_faites').delete().eq('tache_id', tacheId).eq('joueur_id', joueurId));
    },

    // ----- Équipe orga -----
    async listEquipe() {
      const membres = check(await sb.from('equipe').select('*').order('ordre').order('nom'));
      return membres.map((m) => ({
        ...m, photo_url: m.photo_chemin ? sb.storage.from('documents').getPublicUrl(m.photo_chemin).data.publicUrl : null,
      }));
    },
    async saveEquipe(d, photo) {
      const { id, photo_url, ...champs } = d;
      if (photo) {
        champs.photo_chemin = `equipe/${Date.now()}-${nomDeFichierSur(photo.name)}`;
        check(await sb.storage.from('documents').upload(champs.photo_chemin, photo));
      }
      if (id) check(await sb.from('equipe').update(champs).eq('id', id));
      else check(await sb.from('equipe').insert(champs));
    },
    async deleteEquipe(item) {
      if (item.photo_chemin) await sb.storage.from('documents').remove([item.photo_chemin]);
      check(await sb.from('equipe').delete().eq('id', item.id));
    },

    // ----- Documents publics -----
    async listDocuments() {
      return check(await sb.from('documents').select('*').order('created_at', { ascending: false }));
    },
    async uploadDocument({ titre, description, file }) {
      const chemin = `${Date.now()}-${nomDeFichierSur(file.name)}`;
      check(await sb.storage.from('documents').upload(chemin, file));
      check(await sb.from('documents').insert({ titre, description, nom: file.name, chemin }));
    },
    async deleteDocument(item) {
      check(await sb.storage.from('documents').remove([item.chemin]));
      check(await sb.from('documents').delete().eq('id', item.id));
    },
    async documentUrl(item, telecharger = true) {
      return sb.storage.from('documents').getPublicUrl(item.chemin, telecharger ? { download: item.nom } : undefined).data.publicUrl;
    },
  };
}
