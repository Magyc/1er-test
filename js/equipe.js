// Page publique : présentation de l'équipe orga.
import { getApi } from './api.js?v=25';
import { bandeauDemo, carteMembreHtml, toast, niveauRole, gnDeLAdresse, modulesActifs } from './ui.js?v=25';

const api = await getApi();
bandeauDemo(api);

try {
  const ev = await gnDeLAdresse(api);
  const [equipe, session] = await Promise.all([api.listEquipe(), api.getSession()]);
  if (ev.nom) {
    document.title = `L'équipe · ${ev.nom}`;
  }
  if (session) document.getElementById('lien-espace').textContent = niveauRole(session.profile.role) >= 1 ? 'Espace ORGA' : 'Mon espace';
  document.getElementById('equipe').innerHTML = !modulesActifs(ev).equipe
    ? '<p class="vide">Ce GN ne présente pas son équipe orga.</p>'
    : equipe.length
    ? equipe.map((m) => `<article class="membre">${carteMembreHtml(m)}</article>`).join('')
    : '<p class="vide">La présentation de l\'équipe arrive bientôt.</p>';
} catch (e) {
  console.error(e);
  toast('Impossible de charger la page : ' + e.message, 'erreur');
}
