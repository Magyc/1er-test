// Petits outils partagés par toutes les pages.

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function fmtDate(d) {
  if (!d) return '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T12:00:00') : new Date(d);
  return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function fmtDateCourte(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function datesEvenement(ev) {
  if (!ev?.date_debut) return 'Date à venir';
  if (!ev.date_fin || ev.date_fin === ev.date_debut) return 'Le ' + fmtDate(ev.date_debut);
  return `Du ${fmtDate(ev.date_debut)} au ${fmtDate(ev.date_fin)}`;
}

export function joursAvant(dateIso) {
  if (!dateIso) return null;
  const debut = new Date(dateIso + 'T00:00:00');
  const auj = new Date();
  auj.setHours(0, 0, 0, 0);
  return Math.round((debut - auj) / 86400000);
}

export function compteARebours(ev) {
  const j = joursAvant(ev?.date_debut);
  if (j == null) return '';
  if (j > 1) return `J-${j}`;
  if (j === 1) return 'C\'est demain !';
  if (j === 0) return 'C\'est aujourd\'hui !';
  return 'Événement passé';
}

export function toast(message, type = 'ok') {
  let zone = document.getElementById('toasts');
  if (!zone) {
    zone = document.createElement('div');
    zone.id = 'toasts';
    document.body.appendChild(zone);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', 'status');
  el.textContent = message;
  zone.appendChild(el);
  setTimeout(() => el.remove(), type === 'erreur' ? 6000 : 3500);
}

// Exécute une action en affichant les erreurs proprement
export async function action(bouton, fn, messageOk) {
  if (bouton) bouton.disabled = true;
  try {
    const r = await fn();
    if (messageOk) toast(messageOk);
    return r;
  } catch (e) {
    console.error(e);
    toast(e.message || 'Une erreur est survenue.', 'erreur');
    return undefined;
  } finally {
    if (bouton) bouton.disabled = false;
  }
}

export function lireFormulaire(form) {
  const d = {};
  for (const el of form.elements) {
    if (!el.name || el.type === 'file') continue;
    d[el.name] = el.value.trim() === '' ? null : el.value.trim();
  }
  return d;
}

export function texteEnParagraphes(t) {
  return esc(t || '').split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
}

export function bandeauDemo(api) {
  if (api.mode !== 'demo') return;
  const b = document.createElement('div');
  b.className = 'bandeau-demo';
  b.innerHTML = 'Mode démo : données fictives enregistrées dans votre navigateur uniquement. '
    + '<button type="button" class="lien">Réinitialiser la démo</button>';
  b.querySelector('button').onclick = () => {
    if (confirm('Effacer toutes les données de démo et repartir de zéro ?')) {
      api.resetDemo();
      location.href = 'index.html';
    }
  };
  document.body.prepend(b);
}

// Ouvre un fichier (BG, document) dans un nouvel onglet ou le télécharge
export async function ouvrirFichier(obtenirUrl, item) {
  const url = await action(null, () => obtenirUrl(item));
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  a.download = item.nom || '';
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const CHAMPS_PROFIL = [
  { k: 'prenom', l: 'Prénom', req: true },
  { k: 'nom', l: 'Nom', req: true },
  { k: 'date_naissance', l: 'Date de naissance', type: 'date', req: true },
  { k: 'telephone', l: 'Téléphone', type: 'tel', req: true },
  { k: 'urgence_nom', l: 'Contact d\'urgence (nom et lien)', req: true, aide: 'Ex. : Marie Dupont (mère)' },
  { k: 'urgence_telephone', l: 'Téléphone du contact d\'urgence', type: 'tel', req: true },
  { k: 'regime', l: 'Régime alimentaire', type: 'select', options: ['Aucun', 'Végétarien', 'Végétalien', 'Sans gluten', 'Sans porc', 'Autre (préciser dans les remarques)'] },
  { k: 'sante', l: 'Allergies, traitements ou infos médicales utiles aux organisateurs', type: 'textarea' },
  { k: 'remarques', l: 'Remarques', type: 'textarea' },
];

export function profilComplet(p) {
  return CHAMPS_PROFIL.filter((c) => c.req).every((c) => p?.[c.k]);
}

export function nomComplet(p) {
  const n = `${p?.prenom || ''} ${p?.nom || ''}`.trim();
  return n || p?.email || 'Sans nom';
}

export function champsProfilHtml(p) {
  return CHAMPS_PROFIL.map((c) => {
    const v = p?.[c.k] ?? '';
    const req = c.req ? ' required' : '';
    const etoile = c.req ? ' <span class="requis" aria-hidden="true">*</span>' : '';
    let champ;
    if (c.type === 'textarea') {
      champ = `<textarea id="f-${c.k}" name="${c.k}" rows="3">${esc(v)}</textarea>`;
    } else if (c.type === 'select') {
      champ = `<select id="f-${c.k}" name="${c.k}"><option value="">— Choisir —</option>${c.options.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    } else {
      champ = `<input id="f-${c.k}" name="${c.k}" type="${c.type || 'text'}" value="${esc(v)}"${req}>`;
    }
    const pleine = c.type === 'textarea' ? ' pleine' : '';
    return `<div class="champ${pleine}"><label for="f-${c.k}">${esc(c.l)}${etoile}</label>${champ}${c.aide ? `<small>${esc(c.aide)}</small>` : ''}</div>`;
  }).join('');
}

export const STATUTS_PERSO = {
  brouillon: 'Brouillon',
  soumis: 'Envoyé aux MJ',
  valide: 'Validé par les MJ',
};

export function badgeStatut(statut) {
  if (!statut) return '<span class="badge badge-vide">Pas de perso</span>';
  return `<span class="badge badge-${statut}">${esc(STATUTS_PERSO[statut] || statut)}</span>`;
}

export function age(dateNaissance, aLaDate) {
  if (!dateNaissance) return null;
  const n = new Date(dateNaissance + 'T12:00:00');
  const ref = aLaDate ? new Date(aLaDate + 'T12:00:00') : new Date();
  let a = ref.getFullYear() - n.getFullYear();
  const m = ref.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < n.getDate())) a--;
  return a;
}
