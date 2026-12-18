// Page publique : présentation du GN et documents de jeu.
import { getApi } from './api.js?v=27';
import { esc, datesEvenement, compteARebours, texteEnParagraphes, bandeauDemo, toast, boutonsFichierHtml, brancherBoutonsFichier, niveauRole, gnDeLAdresse, demanderInscription, textePlaces, tarifsHtml, recrutePnj } from './ui.js?v=27';

const api = await getApi();
bandeauDemo(api);

try {
  const ev = await gnDeLAdresse(api);
  const nom = ev.nom || 'Notre GN';
  document.title = nom;
  document.getElementById('hero-nom').textContent = nom;
  document.getElementById('hero-sous-titre').textContent = ev.sous_titre || '';
  document.getElementById('hero-date').textContent = datesEvenement(ev);
  document.getElementById('hero-lieu').textContent = ev.lieu ? '📍 ' + ev.lieu : '';
  document.getElementById('hero-compte').textContent = compteARebours(ev);
  document.getElementById('presentation-texte').innerHTML = texteEnParagraphes(ev.presentation) || '<p class="vide">Présentation à venir.</p>';
  document.getElementById('infos-texte').innerHTML = texteEnParagraphes(ev.infos_pratiques) || '<p class="vide">Les infos pratiques arrivent bientôt.</p>';

  const session = await api.getSession();
  if (session) {
    const lien = document.getElementById('lien-espace');
    lien.textContent = niveauRole(session.profile.role) >= 1 ? 'Espace ORGA' : 'Mon espace';
  }

  // Inscription à ce GN : places restantes, liste d'attente, déjà inscrit
  if (ev.id && ev.statut === 'publie') {
    const bouton = document.getElementById('btn-inscription');
    const info = document.getElementById('hero-places');
    const [nb, nbPnj] = await Promise.all([api.nbJoueurs(ev.id), recrutePnj(ev) ? api.nbJoueurs(ev.id, 'pnj') : 0]);
    const complet = ev.places_max && nb >= ev.places_max;
    const lignes = [];
    if (ev.places_max) lignes.push(`Joueurs : ${textePlaces(ev.places_max, nb)}`);
    if (recrutePnj(ev)) lignes.push(`PNJ : ${textePlaces(ev.places_pnj, nbPnj)}`);
    if (ev.age_min) lignes.push(`Âge minimum : ${ev.age_min} ans le jour du jeu`);
    if (ev.inscription_mode === 'invitation') lignes.push('Inscription sur invitation (code donné par l\'orga)');
    info.innerHTML = lignes.map(esc).join('<br>') + tarifsHtml(ev);
    const moiDansGn = session ? (await api.listGns()).find((g) => g.id === ev.id) : null;
    bouton.hidden = false;
    if (moiDansGn?.inscrit) {
      bouton.textContent = ['joueur', 'pnj'].includes(moiDansGn.mon_role) ? 'Vous êtes inscrit · Mon espace' : 'Vous êtes dans l\'équipe · Mon espace';
      bouton.onclick = () => { api.choisirGn(ev.id); location.href = 'espace.html'; };
    } else {
      bouton.textContent = complet && !recrutePnj(ev) ? 'Rejoindre la liste d\'attente' : 'S\'inscrire à ce GN';
      bouton.onclick = async () => {
        const choix = await demanderInscription(api, ev);
        if (!choix) return;
        if (!session) {
          // l'inscription se termine après la connexion ou la création du compte
          localStorage.setItem('forge-inscrire', JSON.stringify({ id: ev.id, ...choix }));
          api.choisirGn(ev.id);
          location.href = `connexion.html?inscription=${encodeURIComponent(ev.nom)}`;
          return;
        }
        try {
          await api.rejoindreGn(ev.id, choix);
          api.choisirGn(ev.id);
          location.href = 'espace.html#inscription';
        } catch (e) {
          toast(e.message, 'erreur');
        }
      };
    }
  }

  const ul = document.getElementById('liste-documents');
  const docs = ul ? await api.listDocuments() : [];
  if (!ul) {
    // module « Documents publics » désactivé pour ce GN
  } else if (!docs.length) {
    ul.innerHTML = '<li class="vide">Aucun document pour l\'instant.</li>';
  } else {
    ul.innerHTML = docs.map((d, i) => `
      <li>
        <div><strong>${esc(d.titre)}</strong>${d.description ? `<p>${esc(d.description)}</p>` : ''}</div>
        ${boutonsFichierHtml(i, d.nom)}
      </li>`).join('');
    brancherBoutonsFichier(ul, docs, api.documentUrl);
  }
} catch (e) {
  console.error(e);
  toast('Impossible de charger le site : ' + e.message, 'erreur');
}
