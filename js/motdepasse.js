// Règles des mots de passe (recommandations courantes, type ANSSI / CNIL) :
// au moins 10 caractères, avec une minuscule, une majuscule et un chiffre.
export const REGLES_MDP = [
  { test: (m) => m.length >= 10, texte: '10 caractères minimum' },
  { test: (m) => /[a-zà-ÿ]/.test(m), texte: 'une minuscule' },
  { test: (m) => /[A-ZÀ-Ý]/.test(m), texte: 'une majuscule' },
  { test: (m) => /[0-9]/.test(m), texte: 'un chiffre' },
];

// Message d'erreur si le mot de passe ne respecte pas les règles, sinon null
export function erreurMotDePasse(m = '') {
  const manque = REGLES_MDP.filter((r) => !r.test(m)).map((r) => r.texte);
  return manque.length ? `Mot de passe trop faible : il faut ${manque.join(', ')}.` : null;
}

// Affiche sous un champ la liste des règles, cochées au fur et à mesure de la saisie
export function brancherIndicateurMdp(input) {
  const ul = document.createElement('ul');
  ul.className = 'regles-mdp';
  ul.setAttribute('aria-live', 'polite');
  input.after(ul);
  const maj = () => {
    ul.innerHTML = REGLES_MDP.map((r) => `<li class="${r.test(input.value) ? 'ok' : ''}">${r.texte}</li>`).join('');
    input.setCustomValidity(input.value && erreurMotDePasse(input.value) ? 'Mot de passe trop faible' : '');
  };
  input.addEventListener('input', maj);
  maj();
}
