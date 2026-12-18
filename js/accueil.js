// Page d'accueil de La Forge à GN : présentation de l'outil et liste des GN.
import { getApi } from './api.js?v=18';
import { esc, datesEvenement, compteARebours, joursAvant, bandeauDemo, toast, ROLES } from './ui.js?v=18';

const api = await getApi();
bandeauDemo(api);

function extrait(texte, max = 220) {
  const t = (texte || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max).replace(/\s\S*$/, '') + '…' : t;
}

function carteGn(g) {
  const compte = compteARebours(g);
  const accent = /^#[0-9a-f]{6}$/i.test(g.accent || '') ? g.accent : null;
  return `
    <article class="carte carte-gn carte-gn-publique"${accent ? ` style="--accent:${accent}; border-top-color:${accent}"` : ''}>
      ${g.banniere_url ? `<div class="gn-banniere" style="background-image:url('${esc(g.banniere_url)}')"></div>` : ''}
      <div>
        ${compte && compte !== 'Événement passé' ? `<p class="surtitre">${esc(compte)}</p>` : ''}
        <h3>${g.logo_url ? `<img class="logo-gn" src="${esc(g.logo_url)}" alt="">` : ''}${esc(g.nom)}</h3>
        ${g.sous_titre ? `<p class="aide">${esc(g.sous_titre)}</p>` : ''}
        <p class="gn-date">${esc(datesEvenement(g) || 'Dates à venir')}</p>
        ${g.lieu ? `<p class="gn-lieu">📍 ${esc(g.lieu)}</p>` : ''}
        ${g.presentation ? `<p class="gn-extrait">${esc(extrait(g.presentation))}</p>` : ''}
        ${g.inscrit ? `<p><span class="badge badge-mj">Vous y participez${g.mon_role && g.mon_role !== 'joueur' ? ` · ${esc(ROLES[g.mon_role])}` : ''}</span></p>` : ''}
      </div>
      <a class="bouton" href="gn.html?g=${encodeURIComponent(g.slug)}">Découvrir ce GN</a>
    </article>`;
}

try {
  const [gns, session] = await Promise.all([api.listGns(), api.getSession()]);
  if (session) {
    document.getElementById('lien-espace').textContent = 'Mon espace';
    document.getElementById('lien-espace').href = 'espace.html';
    document.getElementById('hero-connexion').textContent = 'Mon espace';
    document.getElementById('hero-connexion').href = 'espace.html';
  }
  // Seuls les GN publiés figurent sur la page d'accueil, même pour leurs membres
  const publies = gns.filter((g) => g.statut === 'publie');
  const fini = (g) => {
    const j = joursAvant(g.date_fin || g.date_debut);
    return j != null && j < 0;
  };
  const aVenir = publies.filter((g) => !fini(g));
  const passes = publies.filter(fini).reverse();
  document.getElementById('liste-gns').innerHTML = aVenir.length
    ? aVenir.map(carteGn).join('')
    : '<p class="vide">Aucun GN annoncé pour le moment.</p>';
  if (passes.length) {
    document.getElementById('bloc-passes').hidden = false;
    document.getElementById('liste-passes').innerHTML = passes.map(carteGn).join('');
  }
} catch (e) {
  console.error(e);
  toast('Impossible de charger la liste des GN : ' + e.message, 'erreur');
}
