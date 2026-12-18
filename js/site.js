// Page publique : présentation du GN et documents de jeu.
import { getApi } from './api.js?v=20';
import { esc, datesEvenement, compteARebours, texteEnParagraphes, bandeauDemo, toast, boutonsFichierHtml, brancherBoutonsFichier, niveauRole, gnDeLAdresse } from './ui.js?v=20';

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
    const nb = await api.nbJoueurs(ev.id);
    const complet = ev.places_max && nb >= ev.places_max;
    if (ev.places_max) {
      info.textContent = complet
        ? `Complet (${ev.places_max} places) : les nouvelles inscriptions passent en liste d'attente.`
        : `${ev.places_max - nb} place(s) restante(s) sur ${ev.places_max}`;
    }
    const moiDansGn = session ? (await api.listGns()).find((g) => g.id === ev.id) : null;
    bouton.hidden = false;
    if (moiDansGn?.inscrit) {
      bouton.textContent = moiDansGn.mon_role === 'joueur' ? 'Vous êtes inscrit · Mon espace' : 'Vous êtes dans l\'équipe · Mon espace';
      bouton.onclick = () => { api.choisirGn(ev.id); location.href = 'espace.html'; };
    } else {
      bouton.textContent = complet ? 'Rejoindre la liste d\'attente' : 'S\'inscrire à ce GN';
      bouton.onclick = async () => {
        if (!session) {
          // l'inscription se termine après la connexion ou la création du compte
          localStorage.setItem('forge-inscrire', ev.id);
          api.choisirGn(ev.id);
          location.href = `connexion.html?inscription=${encodeURIComponent(ev.nom)}`;
          return;
        }
        if (!confirm(`Vous inscrire comme joueur à ${ev.nom} ? Un ORGA+ validera votre inscription.${complet ? ' Le GN est complet : vous serez en liste d\'attente.' : ''}`)) return;
        try {
          await api.rejoindreGn(ev.id);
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
