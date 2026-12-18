// Page publique : présentation de l'équipe orga.
import { getApi } from './api.js?v=17';
import { bandeauDemo, carteMembreHtml, toast, niveauRole, gnDeLAdresse } from './ui.js?v=17';

const api = await getApi();
bandeauDemo(api);

try {
  const ev = await gnDeLAdresse(api);
  const [equipe, session] = await Promise.all([api.listEquipe(), api.getSession()]);
  if (ev.nom) {
    document.getElementById('marque').textContent = ev.nom;
    document.title = `L'équipe · ${ev.nom}`;
  }
  if (session) document.getElementById('lien-espace').textContent = niveauRole(session.profile.role) >= 1 ? 'Espace MJ' : 'Mon espace';
  document.getElementById('equipe').innerHTML = equipe.length
    ? equipe.map((m) => `<article class="membre">${carteMembreHtml(m)}</article>`).join('')
    : '<p class="vide">La présentation de l\'équipe arrive bientôt.</p>';
} catch (e) {
  console.error(e);
  toast('Impossible de charger la page : ' + e.message, 'erreur');
}
