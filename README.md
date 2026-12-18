# Site du GN Chronophages

Site web du GN : présentation publique, espace joueurs et espace MJ.

## Ce que fait le site

**Page publique** (`index.html`) : présentation du jeu, date et lieu, compte à rebours, infos pratiques, documents de jeu à télécharger. Tout ce contenu se modifie depuis l'espace MJ, sans toucher au code.

**Espace joueur** (`espace.html`, après connexion) :
- date de l'événement et liste « à faire » ;
- communications des MJ ;
- profil (nom, prénom, téléphone, contact d'urgence, régime, infos médicales…) ;
- création du personnage (archétype, concept, ancre temporelle, histoire) puis envoi aux MJ pour validation ;
- téléchargement de son BG ;
- *bientôt* : compétences et envoi de documents aux MJ.

**Espace MJ** (les MJ sont administrateurs) :
- tableau de bord avec statistiques (inscrits, profils complets, persos à relire/validés, BG fournis, régimes, âges, archétypes, persos en fin de vie) ;
- liste des joueurs avec recherche et export CSV (pour un tableur) ;
- fiche joueur : modifier le profil, valider le personnage et laisser un message, déposer le BG, **fiche secrète** invisible du joueur (années de vie, traits secrets, notes), changer le rôle, supprimer le compte ;
- annonces aux joueurs ;
- **espace MJ privé** pour stocker les documents de travail (BG, lore, logistique, scénario, règles…) ;
- documents publics du site ;
- réglages de l'événement et des textes de la page d'accueil.

## Essayer tout de suite : le mode démo

Tant que `js/config.js` est vide, le site tourne en **mode démo** : des données fictives sont enregistrées dans votre navigateur uniquement. Sur la page de connexion, des boutons permettent de se connecter en un clic comme joueur ou comme MJ (mot de passe : `demo`).

Pour l'ouvrir sur votre ordinateur, dans le dossier du site :

```
python3 -m http.server 8000
```

puis ouvrez http://localhost:8000 (ouvrir directement le fichier `index.html` ne marche pas, il faut ce petit serveur).

## Passer en mode réel avec Supabase (gratuit)

[Supabase](https://supabase.com) gère les comptes, la base de données et les fichiers. Le plan gratuit suffit largement pour un GN.

1. Créez un compte sur supabase.com puis un **nouveau projet** (région Europe, notez le mot de passe).
2. Dans **SQL Editor**, collez tout le contenu de [`supabase/schema.sql`](supabase/schema.sql) et cliquez sur **Run**. Cela crée les tables, les règles de sécurité et les espaces de fichiers.
3. Dans **Project Settings > API**, copiez la **Project URL** et la clé **anon public**, et collez-les dans [`js/config.js`](js/config.js).
4. Dans **Authentication > URL Configuration**, mettez l'adresse de votre site dans **Site URL** (par exemple `https://magyc.github.io/1er-test/`) et ajoutez-la aussi dans **Redirect URLs**.
5. Inscrivez-vous sur le site, puis dans **SQL Editor** lancez (avec votre email) :
   ```sql
   update public.profiles set role = 'mj' where email = 'votre@email.fr';
   ```
   Vous êtes MJ. Ensuite, vous pouvez nommer les autres MJ directement depuis le site (fiche joueur > Gestion du compte).

La clé « anon public » peut être publiée sans danger : la sécurité est assurée par les règles de la base (un joueur ne voit que ses propres données, ne peut ni se nommer MJ ni valider son perso, et ne voit jamais la fiche secrète ni l'espace MJ).

## Mettre le site en ligne avec GitHub Pages

Dans le dépôt GitHub : **Settings > Pages > Source : Deploy from a branch**, branche `main`, dossier `/ (root)`. Le site sera à l'adresse `https://magyc.github.io/1er-test/` au bout d'une minute.

## Organisation des fichiers

| Fichier | Rôle |
|---|---|
| `index.html`, `js/site.js` | Page publique |
| `connexion.html`, `js/connexion.js` | Connexion, inscription, mot de passe oublié |
| `espace.html`, `js/espace.js` | Espace joueur et espace MJ |
| `js/ui.js` | Outils partagés (champs du profil, dates, messages) |
| `js/api.js` | Choisit le mode démo ou Supabase |
| `js/backend-demo.js` | Données fictives du mode démo |
| `js/backend-supabase.js` | Connexion à Supabase |
| `js/config.js` | Vos clés Supabase |
| `css/style.css` | Couleurs et mise en page (variables en haut du fichier) |
| `supabase/schema.sql` | Base de données et règles de sécurité |

## Pour plus tard

- Système de compétences (l'emplacement est prévu sur la fiche perso).
- Dépôt de documents par les joueurs.
- La « web application » d'événements interactifs pendant le GN pourra réutiliser les mêmes comptes et la même base Supabase.
