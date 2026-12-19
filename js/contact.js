// Formulaire de contact de ForgeRôle : les demandes arrivent dans la page « Demandes » du super admin.
import { getApi } from './api.js?v=37';
import { esc, bandeauDemo, toast, action, lienDonHtml } from './ui.js?v=37';

const api = await getApi();
bandeauDemo(api);

// Champs propres à chaque motif : [clé, libellé, type, obligatoire, aide]
const DETAILS = {
  creer_gn: [
    ['nom_gn', 'Nom du GN', 'text', true],
    ['asso', 'Association ou collectif', 'text', false],
    ['dates', 'Dates envisagées', 'text', false, 'Ex. : août 2027, un week-end'],
    ['joueurs', 'Nombre de joueurs prévu', 'number', false],
    ['lieu', 'Lieu ou région', 'text', false],
  ],
  question: [['sujet', 'Sujet', 'text', false]],
  partenariat: [
    ['structure', 'Votre structure', 'text', true],
    ['activite', 'Activité', 'select', false, '', ['Artisan', 'Costumier', 'Lieu de jeu', 'Boutique', 'Association', 'Autre']],
    ['site', 'Site web ou page', 'url', false, 'https://…'],
  ],
  technique: [
    ['sujet', 'Ce qui ne marche pas, en quelques mots', 'text', true],
    ['page', 'Sur quelle page ?', 'text', false, 'Ex. : ma fiche de perso'],
    ['appareil', 'Appareil et navigateur', 'text', false, 'Ex. : téléphone Android, Chrome'],
  ],
  autre: [['sujet', 'Sujet', 'text', false]],
};
const MESSAGES_AIDE = {
  creer_gn: 'Parlez-nous de votre jeu : son univers, ce dont vous avez besoin (inscriptions, fiches, PNJ…).',
  partenariat: 'Présentez votre travail et ce que vous aimeriez proposer aux joueurs et aux orgas.',
  technique: 'Décrivez ce que vous faisiez et ce qui s\'est passé. Un message d\'erreur aide beaucoup.',
};

const form = document.getElementById('form-contact');
const zone = document.getElementById('ct-details');
const ouvertA = Date.now();

function dessinerDetails() {
  const motif = form.motif.value;
  zone.innerHTML = (DETAILS[motif] || []).map(([cle, libelle, type, oblig, aide, options]) => `
    <div class="champ${cle === 'sujet' ? ' pleine' : ''}"><label for="ctd-${cle}">${esc(libelle)}</label>
      ${type === 'select'
        ? `<select id="ctd-${cle}" name="d:${cle}"><option value="">—</option>${options.map((o) => `<option>${esc(o)}</option>`).join('')}</select>`
        : `<input id="ctd-${cle}" name="d:${cle}" type="${type}"${type === 'number' ? ' min="1"' : ''}${oblig ? ' required' : ''}${aide ? ` placeholder="${esc(aide)}"` : ''}>`}
    </div>`).join('');
  form.message.placeholder = MESSAGES_AIDE[motif] || '';
}
form.querySelectorAll('[name=motif]').forEach((r) => { r.onchange = dessinerDetails; });

const demande = new URLSearchParams(location.search).get('motif');
const choix = form.querySelector(`[name=motif][value="${demande}"]`) || form.querySelector('[name=motif][value=question]');
choix.checked = true;
dessinerDetails();

const [session, reglages] = await Promise.all([api.getSession(), api.getReglages().catch(() => ({}))]);
if (session) {
  const lien = document.getElementById('lien-espace');
  lien.textContent = 'Mon espace';
  lien.href = 'espace.html';
  form.email.value = session.user.email || '';
  const p = session.profile;
  form.nom.value = [p.prenom, p.nom].filter(Boolean).join(' ');
}
document.getElementById('pied-don').innerHTML = lienDonHtml(reglages, true);

form.onsubmit = (e) => {
  e.preventDefault();
  if (!form.reportValidity()) return;
  // un robot remplit le champ piège ou envoie en moins de 3 secondes : on fait semblant que tout va bien
  const robot = form.site_web.value || Date.now() - ouvertA < 3000;
  const details = {};
  let sujet = null;
  for (const el of form.elements) {
    if (!el.name?.startsWith('d:') || !el.value.trim()) continue;
    const cle = el.name.slice(2);
    if (cle === 'sujet') sujet = el.value.trim();
    else details[cle] = el.value.trim();
  }
  const motif = form.motif.value;
  if (!sujet && motif === 'creer_gn') sujet = `Ouvrir « ${details.nom_gn} » sur ForgeRôle`;
  if (!sujet && motif === 'partenariat') sujet = `Partenariat : ${details.structure}`;
  action(form.querySelector('[type=submit]'), async () => {
    if (!robot) await api.envoyerDemande({ motif, nom: form.nom.value, email: form.email.value, sujet, message: form.message.value, details });
    form.hidden = true;
    const ok = document.getElementById('contact-ok');
    ok.hidden = false;
    ok.innerHTML = `<h2>Merci, c'est envoyé !</h2>
      <p>Nous avons bien reçu votre demande et nous vous répondrons à <strong>${esc(form.email.value.trim())}</strong>.</p>
      <p><a class="bouton bouton-secondaire" href="index.html">Retour à ForgeRôle</a></p>`;
    ok.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
};
