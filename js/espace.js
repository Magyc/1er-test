// Espace connecté : joueurs et MJ.
import { getApi } from './api.js';
import {
  esc, fmtDateCourte, datesEvenement, compteARebours, texteEnParagraphes, toast, action,
  lireFormulaire, bandeauDemo, ouvrirFichier, champsProfilHtml, profilComplet, nomComplet,
  badgeStatut, STATUTS_PERSO, age,
} from './ui.js';

const api = await getApi();
bandeauDemo(api);

const vue = document.getElementById('vue');
let session = await chargerSession();
if (!session) throw new Error('non connecté');

async function chargerSession() {
  try {
    const s = await api.getSession();
    if (!s) location.replace('connexion.html');
    return s;
  } catch (e) {
    toast(e.message, 'erreur');
    return null;
  }
}

const estMj = () => session.profile.role === 'mj';
const moi = () => session.profile;

// ---------------------------------------------------------------------
//  Menu et navigation (#accueil, #profil, ...)
// ---------------------------------------------------------------------
const MENU_JOUEUR = [
  ['accueil', 'Accueil'],
  ['profil', 'Mon profil'],
  ['personnage', 'Mon personnage'],
  ['bg', 'Mon BG'],
  ['envois', 'Envoyer un document'],
];
const MENU_MJ = [
  ['accueil', 'Tableau de bord'],
  ['joueurs', 'Joueurs'],
  ['annonces', 'Annonces'],
  ['fichiers-mj', 'Espace MJ'],
  ['documents', 'Documents publics'],
  ['evenement', 'Événement & site'],
  ['profil', 'Mon profil'],
];

const VUES = {
  accueil: () => (estMj() ? vueTableauDeBord() : vueAccueilJoueur()),
  profil: vueProfil,
  personnage: vuePersonnage,
  bg: vueBg,
  envois: vueEnvois,
  joueurs: vueJoueurs,
  joueur: vueFicheJoueur,
  annonces: vueAnnonces,
  'fichiers-mj': vueFichiersMj,
  documents: vueDocuments,
  evenement: vueEvenement,
};
const VUES_MJ = ['joueurs', 'joueur', 'annonces', 'fichiers-mj', 'documents', 'evenement'];

function dessinerMenu(courante) {
  const items = estMj() ? MENU_MJ : MENU_JOUEUR;
  document.getElementById('menu').innerHTML = items.map(([id, libelle]) => {
    const actif = id === courante || (courante === 'joueur' && id === 'joueurs');
    return `<a href="#${id}"${actif ? ' class="actif" aria-current="page"' : ''}>${esc(libelle)}</a>`;
  }).join('');
}

async function router() {
  const [nom, param] = (location.hash.slice(1) || 'accueil').split('/');
  let cle = VUES[nom] ? nom : 'accueil';
  if (VUES_MJ.includes(cle) && !estMj()) cle = 'accueil';
  dessinerMenu(cle);
  vue.innerHTML = '<p class="chargement">Chargement…</p>';
  try {
    await VUES[cle](param ? decodeURIComponent(param) : undefined);
  } catch (e) {
    console.error(e);
    vue.innerHTML = `<div class="encart encart-erreur">Erreur : ${esc(e.message)}</div>`;
  }
  vue.focus({ preventScroll: true });
}

window.addEventListener('hashchange', router);

document.getElementById('deconnexion').onclick = async () => {
  await api.signOut();
  location.href = 'index.html';
};

async function rafraichirSession() {
  session = await api.getSession();
  document.getElementById('qui').innerHTML = `${esc(nomComplet(moi()))}${estMj() ? ' <span class="badge badge-mj">MJ</span>' : ''}`;
}

// ---------------------------------------------------------------------
//  Vues joueur
// ---------------------------------------------------------------------
async function vueAccueilJoueur() {
  const [ev, annonces, perso, bgs] = await Promise.all([
    api.getEvent(), api.listAnnonces(), api.getPersonnage(moi().id), api.listBg(moi().id),
  ]);
  const aFaire = [
    [profilComplet(moi()), 'Compléter mon profil', '#profil'],
    [perso && perso.statut !== 'brouillon', 'Créer mon personnage et l\'envoyer aux MJ', '#personnage'],
    [bgs.length > 0, 'Recevoir mon BG (les MJ s\'en chargent)', '#bg'],
  ];
  vue.innerHTML = `
    <h1>Bonjour ${esc(moi().prenom || '')} !</h1>
    <section class="carte carte-evenement">
      <p class="surtitre">${esc(compteARebours(ev))}</p>
      <h2>${esc(ev.nom || 'Le GN')}</h2>
      <p class="hero-date">${esc(datesEvenement(ev))}</p>
      ${ev.lieu ? `<p>📍 ${esc(ev.lieu)}</p>` : ''}
    </section>
    <section class="carte">
      <h2>À faire</h2>
      <ul class="a-faire">
        ${aFaire.map(([fait, texte, lien]) => `<li class="${fait ? 'fait' : ''}"><a href="${lien}">${fait ? '✔' : '○'} ${esc(texte)}</a></li>`).join('')}
      </ul>
    </section>
    <section>
      <h2>Communications des MJ</h2>
      ${listeAnnoncesHtml(annonces, false)}
    </section>`;
}

function listeAnnoncesHtml(annonces, supprimable) {
  if (!annonces.length) return '<p class="vide">Aucune communication pour l\'instant.</p>';
  return annonces.map((a) => `
    <article class="annonce">
      <header><h3>${esc(a.titre)}</h3><time>${esc(fmtDateCourte(a.created_at))}</time></header>
      <div class="texte">${texteEnParagraphes(a.contenu)}</div>
      ${supprimable ? `<button type="button" class="lien lien-danger" data-suppr="${esc(a.id)}">Supprimer</button>` : ''}
    </article>`).join('');
}

async function vueProfil() {
  await rafraichirSession();
  const p = moi();
  vue.innerHTML = `
    <h1>Mon profil</h1>
    <p class="aide">Ces informations ne sont visibles que par vous et les MJ. Les champs marqués <span class="requis">*</span> sont obligatoires.</p>
    <form id="form-profil" class="formulaire grille carte">
      <div class="champ pleine"><label>Email du compte</label><input value="${esc(p.email)}" disabled></div>
      ${champsProfilHtml(p)}
      <div class="actions pleine"><button class="bouton" type="submit">Enregistrer</button></div>
    </form>`;
  const form = document.getElementById('form-profil');
  form.onsubmit = (e) => {
    e.preventDefault();
    action(form.querySelector('[type=submit]'), async () => {
      await api.saveProfile(p.id, lireFormulaire(form));
      await rafraichirSession();
    }, 'Profil enregistré.');
  };
}

const ARCHETYPES = ['Guide', 'Généalogue', 'Autre'];

function champsPersoHtml(perso, lectureSeule) {
  const dis = lectureSeule ? ' disabled' : '';
  return `
    <div class="champ"><label for="p-nom">Nom du personnage</label><input id="p-nom" name="nom" value="${esc(perso?.nom)}" required${dis}></div>
    <div class="champ"><label for="p-groupe">Archétype / spécialisation</label><input id="p-groupe" name="groupe" list="archetypes" value="${esc(perso?.groupe)}"${dis}>
      <datalist id="archetypes">${ARCHETYPES.map((a) => `<option value="${esc(a)}">`).join('')}</datalist></div>
    <div class="champ pleine"><label for="p-concept">Concept en une phrase</label><input id="p-concept" name="concept" value="${esc(perso?.concept)}"${dis}></div>
    <div class="champ pleine"><label for="p-ancre">Ancre temporelle</label><input id="p-ancre" name="ancre" value="${esc(perso?.ancre)}"${dis}>
      <small>L'objet réel, apporté sur le jeu, qui vous maintient dans le non-temps. Protégez-le bien !</small></div>
    <div class="champ pleine"><label for="p-desc">Description, histoire, envies de jeu</label><textarea id="p-desc" name="description" rows="8"${dis}>${esc(perso?.description)}</textarea></div>`;
}

async function vuePersonnage() {
  const perso = await api.getPersonnage(moi().id);
  vue.innerHTML = `
    <h1>Mon personnage</h1>
    <p>Statut : ${badgeStatut(perso?.statut)}</p>
    ${perso?.commentaire_mj ? `<div class="encart"><strong>Message des MJ :</strong> ${esc(perso.commentaire_mj)}</div>` : ''}
    ${perso?.statut === 'valide' ? '<p class="aide">Votre personnage est validé. Si vous le modifiez, il repassera en « Envoyé aux MJ » pour une nouvelle validation.</p>' : ''}
    <form id="form-perso" class="formulaire grille carte">
      ${champsPersoHtml(perso, false)}
      <div class="pleine encart encart-discret">
        <strong>Compétences</strong> : le système de compétences arrive bientôt. Vous pourrez les choisir ici.
      </div>
      <div class="actions pleine">
        <button class="bouton bouton-secondaire" type="submit" data-statut="brouillon">Enregistrer le brouillon</button>
        <button class="bouton" type="submit" data-statut="soumis">Envoyer aux MJ</button>
      </div>
    </form>`;
  const form = document.getElementById('form-perso');
  form.onsubmit = (e) => {
    e.preventDefault();
    const statut = e.submitter?.dataset.statut || 'brouillon';
    action(e.submitter, async () => {
      await api.savePersonnage(moi().id, { ...lireFormulaire(form), statut });
      await vuePersonnage();
    }, statut === 'soumis' ? 'Personnage envoyé aux MJ !' : 'Brouillon enregistré.');
  };
}

async function vueBg() {
  const bgs = await api.listBg(moi().id);
  vue.innerHTML = `
    <h1>Mon BG</h1>
    <p class="aide">Le BG (background) de votre personnage, rédigé par les MJ.</p>
    ${bgs.length ? `<ul class="liste-fichiers">${bgs.map((b, i) => `
      <li><div><strong>${esc(b.nom)}</strong><p>Ajouté le ${esc(fmtDateCourte(b.created_at))}</p></div>
      <button type="button" class="bouton" data-i="${i}">Télécharger</button></li>`).join('')}</ul>`
    : '<p class="vide">Votre BG n\'est pas encore disponible. Les MJ le déposeront ici.</p>'}`;
  vue.querySelectorAll('[data-i]').forEach((b) => {
    b.onclick = () => ouvrirFichier(api.bgUrl, bgs[b.dataset.i]);
  });
}

async function vueEnvois() {
  vue.innerHTML = `
    <h1>Envoyer un document aux MJ</h1>
    <div class="encart encart-discret">Bientôt disponible : vous pourrez déposer ici des documents pour les MJ (autorisation parentale, photo, certificat…).</div>`;
}

// ---------------------------------------------------------------------
//  Vues MJ
// ---------------------------------------------------------------------
async function chargerTout() {
  const [profils, persos, bgs, secrets] = await Promise.all([api.listProfiles(), api.listPersonnages(), api.listBg(), api.listSecrets()]);
  const joueurs = profils.filter((p) => p.role === 'joueur').map((p) => ({
    ...p,
    perso: persos.find((x) => x.joueur_id === p.id) || null,
    nbBg: bgs.filter((b) => b.joueur_id === p.id).length,
    secret: secrets.find((x) => x.joueur_id === p.id) || null,
  }));
  return { profils, joueurs };
}

async function vueTableauDeBord() {
  const [{ joueurs }, ev] = await Promise.all([chargerTout(), api.getEvent()]);
  const n = joueurs.length;
  const complets = joueurs.filter(profilComplet).length;
  const parStatut = { brouillon: 0, soumis: 0, valide: 0 };
  joueurs.forEach((j) => { if (j.perso) parStatut[j.perso.statut]++; });
  const sansPerso = joueurs.filter((j) => !j.perso).length;
  const avecBg = joueurs.filter((j) => j.nbBg > 0).length;
  const ages = joueurs.map((j) => age(j.date_naissance, ev.date_debut)).filter((a) => a != null);
  const mineurs = ages.filter((a) => a < 18).length;
  const ageMoyen = ages.length ? Math.round(ages.reduce((s, a) => s + a, 0) / ages.length) : null;
  const regimes = {};
  joueurs.forEach((j) => { if (j.regime) regimes[j.regime] = (regimes[j.regime] || 0) + 1; });
  const sante = joueurs.filter((j) => j.sante).length;
  const SEUIL_DANGER = 10;
  const enDanger = joueurs.filter((j) => j.secret?.annees_vie != null && j.secret.annees_vie <= SEUIL_DANGER);
  const archetypes = {};
  joueurs.forEach((j) => { if (j.perso?.groupe) archetypes[j.perso.groupe] = (archetypes[j.perso.groupe] || 0) + 1; });

  const pct = (x) => (n ? Math.round((x / n) * 100) : 0);
  const barres = (entrees) => {
    const max = Math.max(1, ...entrees.map(([, v]) => v));
    return `<ul class="barres">${entrees.map(([l, v]) => `
      <li><span class="barre-libelle">${esc(l)}</span>
      <span class="barre"><span style="width:${(v / max) * 100}%"></span></span>
      <span class="barre-valeur">${v}</span></li>`).join('')}</ul>`;
  };

  vue.innerHTML = `
    <h1>Tableau de bord</h1>
    <p class="aide">${esc(ev.nom || 'Le GN')} · ${esc(datesEvenement(ev))} · ${esc(compteARebours(ev))}</p>
    <div class="tuiles">
      <div class="tuile"><span class="tuile-valeur">${n}</span><span class="tuile-libelle">joueurs inscrits</span></div>
      <div class="tuile"><span class="tuile-valeur">${pct(complets)} %</span><span class="tuile-libelle">profils complets (${complets}/${n})</span></div>
      <div class="tuile"><span class="tuile-valeur">${parStatut.valide}</span><span class="tuile-libelle">persos validés</span></div>
      <div class="tuile"><span class="tuile-valeur">${parStatut.soumis}</span><span class="tuile-libelle">persos à relire</span></div>
      <div class="tuile"><span class="tuile-valeur">${avecBg}/${n}</span><span class="tuile-libelle">joueurs avec un BG</span></div>
      <div class="tuile"><span class="tuile-valeur">${mineurs}</span><span class="tuile-libelle">mineurs le jour J</span></div>
      <div class="tuile"><span class="tuile-valeur">${enDanger.length}</span><span class="tuile-libelle">persos à ${SEUIL_DANGER} ans de vie ou moins</span></div>
    </div>
    <div class="grille-2">
      <section class="carte">
        <h2>Personnages</h2>
        ${barres([['Pas encore de perso', sansPerso], [STATUTS_PERSO.brouillon, parStatut.brouillon], [STATUTS_PERSO.soumis, parStatut.soumis], [STATUTS_PERSO.valide, parStatut.valide]])}
      </section>
      <section class="carte">
        <h2>Régimes alimentaires</h2>
        ${Object.keys(regimes).length ? barres(Object.entries(regimes).sort((a, b) => b[1] - a[1])) : '<p class="vide">Pas encore renseigné.</p>'}
        <p class="aide">${sante} joueur(s) ont signalé une info médicale ou une allergie.</p>
      </section>
      <section class="carte">
        <h2>Archétypes</h2>
        ${Object.keys(archetypes).length ? barres(Object.entries(archetypes).sort((a, b) => b[1] - a[1])) : '<p class="vide">Pas encore de personnages.</p>'}
        ${enDanger.length ? `<p class="aide">En fin de vie : ${enDanger.map((j) => `<a href="#joueur/${encodeURIComponent(j.id)}">${esc(j.perso?.nom || nomComplet(j))}</a> (${j.secret.annees_vie} ans)`).join(', ')}</p>` : ''}
      </section>
      <section class="carte">
        <h2>Âges</h2>
        ${ageMoyen != null ? `<p>Âge moyen le jour J : <strong>${ageMoyen} ans</strong> (sur ${ages.length} joueurs renseignés)</p>` : '<p class="vide">Pas encore de dates de naissance.</p>'}
      </section>
      <section class="carte">
        <h2>Raccourcis</h2>
        <p><a href="#joueurs">Voir la liste des joueurs</a></p>
        <p><a href="#annonces">Publier une annonce</a></p>
        <p><a href="#fichiers-mj">Ouvrir l'espace MJ</a></p>
      </section>
    </div>`;
}

async function vueJoueurs() {
  const { profils, joueurs } = await chargerTout();
  const mjs = profils.filter((p) => p.role === 'mj');
  vue.innerHTML = `
    <h1>Joueurs <span class="compteur">${joueurs.length}</span></h1>
    <div class="barre-outils">
      <input type="search" id="recherche" placeholder="Rechercher un nom, un email, un perso…" aria-label="Rechercher">
      <button type="button" class="bouton bouton-secondaire" id="export">Exporter en CSV (tableur)</button>
    </div>
    <div class="tableau-conteneur">
      <table class="tableau">
        <thead><tr><th>Nom</th><th>Contact</th><th>Profil</th><th>Personnage</th><th>BG</th></tr></thead>
        <tbody id="lignes"></tbody>
      </table>
    </div>
    <h2>MJ (${mjs.length})</h2>
    <ul class="liste-simple">${mjs.map((m) => `<li><a href="#joueur/${encodeURIComponent(m.id)}">${esc(nomComplet(m))}</a> · ${esc(m.email)}</li>`).join('')}</ul>`;

  const tbody = document.getElementById('lignes');
  const dessiner = (filtre) => {
    const f = filtre.toLowerCase();
    const liste = joueurs.filter((j) => !f || [nomComplet(j), j.email, j.perso?.nom, j.perso?.groupe].join(' ').toLowerCase().includes(f));
    tbody.innerHTML = liste.length ? liste.map((j) => `
      <tr>
        <td><a href="#joueur/${encodeURIComponent(j.id)}">${esc(nomComplet(j))}</a></td>
        <td>${esc(j.email)}<br><small>${esc(j.telephone || '')}</small></td>
        <td>${profilComplet(j) ? '<span class="badge badge-valide">Complet</span>' : '<span class="badge badge-brouillon">Incomplet</span>'}</td>
        <td>${j.perso?.nom ? esc(j.perso.nom) + '<br>' : ''}${badgeStatut(j.perso?.statut)}</td>
        <td>${j.nbBg ? `✔ ${j.nbBg}` : '—'}</td>
      </tr>`).join('') : '<tr><td colspan="5" class="vide">Aucun joueur trouvé.</td></tr>';
  };
  dessiner('');
  document.getElementById('recherche').oninput = (e) => dessiner(e.target.value);
  document.getElementById('export').onclick = () => exporterCsv(joueurs);
}

function exporterCsv(joueurs) {
  const cols = [
    ['Prénom', (j) => j.prenom], ['Nom', (j) => j.nom], ['Email', (j) => j.email], ['Téléphone', (j) => j.telephone],
    ['Date de naissance', (j) => j.date_naissance], ['Contact urgence', (j) => j.urgence_nom],
    ['Tél. urgence', (j) => j.urgence_telephone], ['Régime', (j) => j.regime], ['Santé', (j) => j.sante],
    ['Remarques', (j) => j.remarques], ['Personnage', (j) => j.perso?.nom], ['Archétype', (j) => j.perso?.groupe], ['Ancre temporelle', (j) => j.perso?.ancre],
    ['Statut perso', (j) => STATUTS_PERSO[j.perso?.statut] || ''], ['BG fournis', (j) => j.nbBg], ['Années de vie (secret)', (j) => j.secret?.annees_vie],
  ];
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.map(([t]) => cell(t)).join(';'), ...joueurs.map((j) => cols.map(([, f]) => cell(f(j))).join(';'))].join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `joueurs-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function vueFicheJoueur(id) {
  const [p, perso, bgs, secret] = await Promise.all([api.getProfile(id), api.getPersonnage(id), api.listBg(id), api.getSecret(id)]);
  if (!p) {
    vue.innerHTML = '<p class="vide">Ce compte n\'existe plus.</p><p><a href="#joueurs">← Retour</a></p>';
    return;
  }
  const cEstMoi = p.id === moi().id;
  vue.innerHTML = `
    <p><a href="#joueurs">← Tous les joueurs</a></p>
    <h1>${esc(nomComplet(p))} ${p.role === 'mj' ? '<span class="badge badge-mj">MJ</span>' : ''}</h1>
    <p class="aide">${esc(p.email)} · inscrit le ${esc(fmtDateCourte(p.created_at))}</p>

    <section class="carte">
      <h2>Profil</h2>
      <form id="form-profil" class="formulaire grille">
        ${champsProfilHtml(p)}
        <div class="actions pleine"><button class="bouton" type="submit">Enregistrer le profil</button></div>
      </form>
    </section>

    ${p.role === 'joueur' ? `
    <section class="carte">
      <h2>Personnage ${badgeStatut(perso?.statut)}</h2>
      ${perso ? `
      <form id="form-perso" class="formulaire grille">
        ${champsPersoHtml(perso, false)}
        <div class="champ"><label for="p-statut">Statut</label>
          <select id="p-statut" name="statut">${Object.entries(STATUTS_PERSO).map(([k, l]) => `<option value="${k}"${perso.statut === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
        <div class="champ pleine"><label for="p-com">Message des MJ au joueur (visible par le joueur)</label><textarea id="p-com" name="commentaire_mj" rows="3">${esc(perso.commentaire_mj)}</textarea></div>
        <div class="actions pleine"><button class="bouton" type="submit">Enregistrer le personnage</button></div>
      </form>` : '<p class="vide">Ce joueur n\'a pas encore créé de personnage.</p>'}
    </section>

    <section class="carte carte-secrete">
      <h2>Fiche secrète MJ</h2>
      <p class="aide">Invisible pour le joueur.</p>
      <form id="form-secret" class="formulaire grille">
        <div class="champ"><label for="s-annees">Années de vie restantes</label><input id="s-annees" name="annees_vie" type="number" min="0" value="${esc(secret?.annees_vie)}"></div>
        <div class="champ pleine"><label for="s-traits">Traits secrets (anomalie temporelle, ascendant primordial…)</label><textarea id="s-traits" name="traits_secrets" rows="3">${esc(secret?.traits_secrets)}</textarea></div>
        <div class="champ pleine"><label for="s-notes">Notes des MJ</label><textarea id="s-notes" name="notes" rows="3">${esc(secret?.notes)}</textarea></div>
        <div class="actions pleine"><button class="bouton" type="submit">Enregistrer la fiche secrète</button></div>
      </form>
    </section>

    <section class="carte">
      <h2>BG du joueur</h2>
      <ul class="liste-fichiers" id="liste-bg">${bgs.length ? bgs.map((b, i) => `
        <li><div><strong>${esc(b.nom)}</strong><p>${esc(fmtDateCourte(b.created_at))}</p></div>
        <span class="boutons"><button type="button" class="bouton bouton-secondaire" data-ouvrir="${i}">Ouvrir</button>
        <button type="button" class="lien lien-danger" data-suppr="${i}">Supprimer</button></span></li>`).join('') : '<li class="vide">Aucun BG déposé.</li>'}</ul>
      <form id="form-bg" class="formulaire en-ligne">
        <label for="bg-fichier">Déposer un BG (PDF, Word…)</label>
        <input id="bg-fichier" name="fichier" type="file" required>
        <button class="bouton" type="submit">Envoyer au joueur</button>
      </form>
    </section>` : ''}

    <section class="carte zone-danger">
      <h2>Gestion du compte</h2>
      <form id="form-role" class="formulaire en-ligne">
        <label for="role">Rôle</label>
        <select id="role" name="role"${cEstMoi ? ' disabled' : ''}>
          <option value="joueur"${p.role === 'joueur' ? ' selected' : ''}>Joueur</option>
          <option value="mj"${p.role === 'mj' ? ' selected' : ''}>MJ (administrateur)</option>
        </select>
        <button class="bouton bouton-secondaire" type="submit"${cEstMoi ? ' disabled' : ''}>Changer le rôle</button>
      </form>
      ${cEstMoi ? '<p class="aide">Vous ne pouvez pas modifier votre propre rôle ni supprimer votre compte.</p>'
      : '<button type="button" class="bouton bouton-danger" id="supprimer">Supprimer ce compte</button>'}
    </section>`;

  const formProfil = document.getElementById('form-profil');
  formProfil.onsubmit = (e) => {
    e.preventDefault();
    action(e.submitter, () => api.saveProfile(id, lireFormulaire(formProfil)), 'Profil enregistré.');
  };

  const formPerso = document.getElementById('form-perso');
  if (formPerso) {
    formPerso.onsubmit = (e) => {
      e.preventDefault();
      action(e.submitter, async () => {
        await api.savePersonnage(id, lireFormulaire(formPerso));
        await vueFicheJoueur(id);
      }, 'Personnage enregistré.');
    };
  }

  const formSecret = document.getElementById('form-secret');
  if (formSecret) {
    formSecret.onsubmit = (e) => {
      e.preventDefault();
      const d = lireFormulaire(formSecret);
      d.annees_vie = d.annees_vie == null ? null : Number(d.annees_vie);
      action(e.submitter, () => api.saveSecret(id, d), 'Fiche secrète enregistrée.');
    };
  }

  const formBg = document.getElementById('form-bg');
  if (formBg) {
    formBg.onsubmit = (e) => {
      e.preventDefault();
      action(e.submitter, async () => {
        await api.uploadBg(id, formBg.fichier.files[0]);
        await vueFicheJoueur(id);
      }, 'BG déposé : le joueur peut maintenant le télécharger.');
    };
    vue.querySelectorAll('[data-ouvrir]').forEach((b) => {
      b.onclick = () => ouvrirFichier(api.bgUrl, bgs[b.dataset.ouvrir]);
    });
    vue.querySelectorAll('#liste-bg [data-suppr]').forEach((b) => {
      b.onclick = () => {
        const item = bgs[b.dataset.suppr];
        if (!confirm(`Supprimer « ${item.nom} » ?`)) return;
        action(b, async () => { await api.deleteBg(item); await vueFicheJoueur(id); }, 'BG supprimé.');
      };
    });
  }

  const formRole = document.getElementById('form-role');
  formRole.onsubmit = (e) => {
    e.preventDefault();
    const role = formRole.role.value;
    if (role === 'mj' && !confirm(`Donner les droits MJ (administrateur) à ${nomComplet(p)} ? Cette personne verra toutes les données des joueurs.`)) return;
    action(e.submitter, async () => { await api.saveProfile(id, { role }); await vueFicheJoueur(id); }, 'Rôle modifié.');
  };

  const btnSuppr = document.getElementById('supprimer');
  if (btnSuppr) {
    btnSuppr.onclick = () => {
      if (!confirm(`Supprimer définitivement le compte de ${nomComplet(p)} ? Son profil, son personnage et ses BG seront effacés.`)) return;
      action(btnSuppr, async () => { await api.deleteAccount(id); location.hash = '#joueurs'; }, 'Compte supprimé.');
    };
  }
}

async function vueAnnonces() {
  const annonces = await api.listAnnonces();
  vue.innerHTML = `
    <h1>Annonces aux joueurs</h1>
    <form id="form-annonce" class="formulaire carte">
      <div class="champ"><label for="a-titre">Titre</label><input id="a-titre" name="titre" required></div>
      <div class="champ"><label for="a-contenu">Message</label><textarea id="a-contenu" name="contenu" rows="5" required></textarea></div>
      <div class="actions"><button class="bouton" type="submit">Publier</button></div>
    </form>
    <h2>Annonces publiées</h2>
    ${listeAnnoncesHtml(annonces, true)}`;
  const form = document.getElementById('form-annonce');
  form.onsubmit = (e) => {
    e.preventDefault();
    action(e.submitter, async () => { await api.createAnnonce(lireFormulaire(form)); await vueAnnonces(); }, 'Annonce publiée.');
  };
  vue.querySelectorAll('[data-suppr]').forEach((b) => {
    b.onclick = () => {
      if (!confirm('Supprimer cette annonce ?')) return;
      action(b, async () => { await api.deleteAnnonce(b.dataset.suppr); await vueAnnonces(); }, 'Annonce supprimée.');
    };
  });
}

const CATEGORIES_MJ = ['BG joueurs', 'Lore', 'Logistique', 'Scénario', 'Règles', 'Autre'];

async function vueFichiersMj(categorieChoisie) {
  const fichiers = await api.listMjFichiers();
  const cat = categorieChoisie && CATEGORIES_MJ.includes(categorieChoisie) ? categorieChoisie : null;
  const liste = cat ? fichiers.filter((f) => f.categorie === cat) : fichiers;
  vue.innerHTML = `
    <h1>Espace MJ</h1>
    <p class="aide">Vos documents de travail (lore, logistique, BG en cours…). Seuls les MJ y ont accès.</p>
    <div class="filtres">
      <a href="#fichiers-mj" class="${!cat ? 'actif' : ''}">Tout (${fichiers.length})</a>
      ${CATEGORIES_MJ.map((c) => `<a href="#fichiers-mj/${encodeURIComponent(c)}" class="${cat === c ? 'actif' : ''}">${esc(c)} (${fichiers.filter((f) => f.categorie === c).length})</a>`).join('')}
    </div>
    <ul class="liste-fichiers">${liste.length ? liste.map((f, i) => `
      <li><div><strong>${esc(f.titre)}</strong> <span class="badge">${esc(f.categorie)}</span>
        ${f.description ? `<p>${esc(f.description)}</p>` : ''}
        <p class="aide">${esc(f.nom)} · ${esc(fmtDateCourte(f.created_at))}${f.auteur ? ' · ' + esc(f.auteur) : ''}</p></div>
      <span class="boutons"><button type="button" class="bouton bouton-secondaire" data-ouvrir="${i}">Ouvrir</button>
      <button type="button" class="lien lien-danger" data-suppr="${i}">Supprimer</button></span></li>`).join('') : '<li class="vide">Aucun document ici.</li>'}</ul>
    <form id="form-mj" class="formulaire grille carte">
      <h2 class="pleine">Ajouter un document</h2>
      <div class="champ"><label for="m-titre">Titre</label><input id="m-titre" name="titre" required></div>
      <div class="champ"><label for="m-cat">Catégorie</label><select id="m-cat" name="categorie">${CATEGORIES_MJ.map((c) => `<option${c === cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div class="champ pleine"><label for="m-desc">Description (facultatif)</label><input id="m-desc" name="description"></div>
      <div class="champ pleine"><label for="m-fichier">Fichier</label><input id="m-fichier" name="fichier" type="file" required></div>
      <div class="actions pleine"><button class="bouton" type="submit">Ajouter</button></div>
    </form>`;
  const form = document.getElementById('form-mj');
  form.onsubmit = (e) => {
    e.preventDefault();
    action(e.submitter, async () => {
      await api.uploadMjFichier({ ...lireFormulaire(form), auteur: nomComplet(moi()), file: form.fichier.files[0] });
      await vueFichiersMj(cat);
    }, 'Document ajouté.');
  };
  vue.querySelectorAll('[data-ouvrir]').forEach((b) => {
    b.onclick = () => ouvrirFichier(api.mjFichierUrl, liste[b.dataset.ouvrir]);
  });
  vue.querySelectorAll('[data-suppr]').forEach((b) => {
    b.onclick = () => {
      const item = liste[b.dataset.suppr];
      if (!confirm(`Supprimer « ${item.titre} » ?`)) return;
      action(b, async () => { await api.deleteMjFichier(item); await vueFichiersMj(cat); }, 'Document supprimé.');
    };
  });
}

async function vueDocuments() {
  const docs = await api.listDocuments();
  vue.innerHTML = `
    <h1>Documents publics</h1>
    <p class="aide">Ces documents sont visibles par tout le monde sur la page d'accueil du site (règles, guide du joueur…).</p>
    <ul class="liste-fichiers">${docs.length ? docs.map((d, i) => `
      <li><div><strong>${esc(d.titre)}</strong>${d.description ? `<p>${esc(d.description)}</p>` : ''}<p class="aide">${esc(d.nom)}</p></div>
      <span class="boutons"><button type="button" class="bouton bouton-secondaire" data-ouvrir="${i}">Ouvrir</button>
      <button type="button" class="lien lien-danger" data-suppr="${i}">Supprimer</button></span></li>`).join('') : '<li class="vide">Aucun document.</li>'}</ul>
    <form id="form-doc" class="formulaire grille carte">
      <h2 class="pleine">Publier un document</h2>
      <div class="champ"><label for="d-titre">Titre</label><input id="d-titre" name="titre" required></div>
      <div class="champ"><label for="d-desc">Description (facultatif)</label><input id="d-desc" name="description"></div>
      <div class="champ pleine"><label for="d-fichier">Fichier</label><input id="d-fichier" name="fichier" type="file" required></div>
      <div class="actions pleine"><button class="bouton" type="submit">Publier</button></div>
    </form>`;
  const form = document.getElementById('form-doc');
  form.onsubmit = (e) => {
    e.preventDefault();
    action(e.submitter, async () => {
      await api.uploadDocument({ ...lireFormulaire(form), file: form.fichier.files[0] });
      await vueDocuments();
    }, 'Document publié.');
  };
  vue.querySelectorAll('[data-ouvrir]').forEach((b) => {
    b.onclick = () => ouvrirFichier(api.documentUrl, docs[b.dataset.ouvrir]);
  });
  vue.querySelectorAll('[data-suppr]').forEach((b) => {
    b.onclick = () => {
      const item = docs[b.dataset.suppr];
      if (!confirm(`Supprimer « ${item.titre} » du site ?`)) return;
      action(b, async () => { await api.deleteDocument(item); await vueDocuments(); }, 'Document supprimé.');
    };
  });
}

async function vueEvenement() {
  const ev = await api.getEvent();
  vue.innerHTML = `
    <h1>Événement & site</h1>
    <p class="aide">Ces informations s'affichent sur la page d'accueil publique et dans l'espace des joueurs.</p>
    <form id="form-ev" class="formulaire grille carte">
      <div class="champ"><label for="e-nom">Nom du GN</label><input id="e-nom" name="nom" value="${esc(ev.nom)}" required></div>
      <div class="champ"><label for="e-st">Sous-titre</label><input id="e-st" name="sous_titre" value="${esc(ev.sous_titre)}"></div>
      <div class="champ"><label for="e-deb">Date de début</label><input id="e-deb" name="date_debut" type="date" value="${esc(ev.date_debut)}"></div>
      <div class="champ"><label for="e-fin">Date de fin</label><input id="e-fin" name="date_fin" type="date" value="${esc(ev.date_fin)}"></div>
      <div class="champ pleine"><label for="e-lieu">Lieu</label><input id="e-lieu" name="lieu" value="${esc(ev.lieu)}"></div>
      <div class="champ pleine"><label for="e-pres">Présentation du jeu (page d'accueil)</label><textarea id="e-pres" name="presentation" rows="8">${esc(ev.presentation)}</textarea><small>Laissez une ligne vide entre deux paragraphes.</small></div>
      <div class="champ pleine"><label for="e-infos">Infos pratiques</label><textarea id="e-infos" name="infos_pratiques" rows="6">${esc(ev.infos_pratiques)}</textarea></div>
      <div class="actions pleine"><a class="bouton bouton-secondaire" href="index.html" target="_blank">Voir le site</a><button class="bouton" type="submit">Enregistrer</button></div>
    </form>`;
  const form = document.getElementById('form-ev');
  form.onsubmit = (e) => {
    e.preventDefault();
    const d = lireFormulaire(form);
    if (d.date_debut && d.date_fin && d.date_fin < d.date_debut) {
      toast('La date de fin est avant la date de début.', 'erreur');
      return;
    }
    action(e.submitter, () => api.saveEvent(d), 'Événement enregistré.');
  };
}

// ---------------------------------------------------------------------
await rafraichirSession();
const ev = await api.getEvent().catch(() => ({}));
if (ev.nom) document.getElementById('marque').textContent = ev.nom;
router();
