// Si l'espace ne se charge pas (ancienne version en cache, réseau…), proposer de recharger.
// Fichier séparé (et non script dans la page) pour respecter la politique de sécurité du site.
setTimeout(function () {
  var v = document.getElementById('vue');
  if (!v || !/Chargement/.test(v.textContent)) return;
  v.innerHTML = '<div class="encart encart-erreur">Le chargement prend trop de temps. '
    + '<a href="connexion.html">Se connecter</a> ou <a href="#" id="recharger">recharger la page</a> '
    + '(sur ordinateur : Ctrl + F5, ou Cmd + Maj + R sur Mac).</div>';
  document.getElementById('recharger').onclick = function (e) { e.preventDefault(); location.reload(); };
}, 8000);
