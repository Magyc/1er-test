// Page publique : présentation du GN et documents de jeu.
import { getApi } from './api.js';
import { esc, datesEvenement, compteARebours, texteEnParagraphes, bandeauDemo, ouvrirFichier, toast } from './ui.js';

const api = await getApi();
bandeauDemo(api);

try {
  const ev = await api.getEvent();
  const nom = ev.nom || 'Notre GN';
  document.title = nom;
  document.getElementById('marque').textContent = nom;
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
    lien.textContent = session.profile.role === 'mj' ? 'Espace MJ' : 'Mon espace';
  }

  const docs = await api.listDocuments();
  const ul = document.getElementById('liste-documents');
  if (!docs.length) {
    ul.innerHTML = '<li class="vide">Aucun document pour l\'instant.</li>';
  } else {
    ul.innerHTML = docs.map((d, i) => `
      <li>
        <div><strong>${esc(d.titre)}</strong>${d.description ? `<p>${esc(d.description)}</p>` : ''}</div>
        <button type="button" class="bouton bouton-secondaire" data-i="${i}">Télécharger</button>
      </li>`).join('');
    ul.querySelectorAll('button').forEach((b) => {
      b.onclick = () => ouvrirFichier(api.documentUrl, docs[b.dataset.i]);
    });
  }
} catch (e) {
  console.error(e);
  toast('Impossible de charger le site : ' + e.message, 'erreur');
}
