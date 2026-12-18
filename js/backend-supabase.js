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

function pageDuSite(page) {
  return location.origin + location.pathname.replace(/[^/]*$/, page);
}

export async function create(url, key) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const sb = createClient(url, key);

  return {
    mode: 'supabase',

    // ----- Comptes -----
    async getSession() {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return null;
      const profile = check(await sb.from('profiles').select('*').eq('id', session.user.id).single());
      return { user: { id: session.user.id, email: session.user.email }, profile };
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
      return check(await sb.from('profiles').select('*').order('nom', { ascending: true, nullsFirst: false }));
    },
    async getProfile(id) {
      return check(await sb.from('profiles').select('*').eq('id', id).single());
    },
    async saveProfile(id, d) {
      check(await sb.from('profiles').update(d).eq('id', id));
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
    async deleteBg(item) {
      check(await sb.storage.from('bg').remove([item.chemin]));
      check(await sb.from('bg_fichiers').delete().eq('id', item.id));
    },
    async bgUrl(item) {
      const data = check(await sb.storage.from('bg').createSignedUrl(item.chemin, 3600, { download: item.nom }));
      return data.signedUrl;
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
    async mjFichierUrl(item) {
      const data = check(await sb.storage.from('mj').createSignedUrl(item.chemin, 3600, { download: item.nom }));
      return data.signedUrl;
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
    async documentUrl(item) {
      return sb.storage.from('documents').getPublicUrl(item.chemin, { download: item.nom }).data.publicUrl;
    },
  };
}
