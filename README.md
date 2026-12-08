# Portfolio BTS SIO — style kintsugi

Portfolio pour l'épreuve E5 du BTS SIO : palette parchemin / encre / or, fissures dorées en fond.

Deux vues :
- **Vue visiteur** (par défaut) : le portfolio, en lecture seule.
- **Vue admin** (mot de passe) : tu modifies **tout le contenu directement sur la page**, puis tu publies.

## Sections

| Section | Contenu |
|---|---|
| Accueil | nom, option (SLAM / SISR), présentation, boutons « Mes réalisations » et « Mon CV » |
| Profil | présentation + infos (formation, établissement, promotion, projet) |
| Parcours | frise de tes diplômes et formations |
| Compétences | les 6 compétences du bloc 1 + tes langages et outils |
| Réalisations | tes réalisations professionnelles, avec image et lien |
| Stages | frise de tes stages (entreprise, période, missions) |
| Veille | ton sujet de veille, ta méthode et tes sources |
| Documents | tableau de synthèse, CV, attestations de stage (PDF) |
| Contact | e-mail, LinkedIn, GitHub… |

Pour l'épreuve E5, tes réalisations doivent couvrir ensemble **toutes les compétences du bloc 1**, et le
**tableau de synthèse** (modèle officiel de la circulaire) doit les récapituler. Mets son PDF dans « Documents ».

## Thèmes (direction artistique)

Dans la barre admin, le menu **Thème** change toute l'apparence du site (couleurs, fond, lignes, boutons,
couvertures des projets, icône d'onglet). Le changement est visible tout de suite ; **Publier** pour le garder.

| Thème | Style |
|---|---|
| Kintsugi | parchemin blanc, encre et or, fissures dorées (thème classique) |
| Nuit | kintsugi sur fond noir, lignes lumineuses en dégradé orange → violet |
| Noir · lignes rouges | fond noir, fissures et lignes rouges lumineuses, sans animation |
| Noir · couleur au choix | comme le précédent, avec **ta couleur** : choisis-la dans le champ **Couleur** qui apparaît à côté du menu Thème |

La couleur choisie est enregistrée avec **Publier**.

Le logo (en-tête, icône d'onglet, icône iPhone) et le CV suivent la couleur :
- **Noir · lignes rouges** : fichiers dédiés (`cv-enzo-perdu-rouge.pdf`, `favicon-rouge.ico`, `favicon-32-rouge.png`, `apple-touch-icon-rouge.png`).
- **Noir · couleur au choix** : les icônes sont recolorées directement par le navigateur. Le CV est créé dans ta couleur
  quand tu cliques sur **Publier** (à partir de `cv-enzo-perdu-nuit.pdf`), puis envoyé dans ton stockage Supabase.
  Tant que tu n'as pas publié une nouvelle couleur, « Mon CV » ouvre le CV Nuit. Si tu changes ton CV Nuit, republie
  après avoir changé de couleur pour régénérer la version personnalisée.

Pour tester un thème sans rien publier : ajoute `?theme=nuit` (ou `?theme=kintsugi`, `?theme=rouge`, `?theme=perso`) à l'adresse du site.
Pour tester une couleur : `?theme=perso&couleur=22cc88` (code couleur hexadécimal, sans le #).

## CV

Ton CV existe en trois versions : `cv-enzo-perdu-kintsugi.pdf`, `cv-enzo-perdu-nuit.pdf` et `cv-enzo-perdu-rouge.pdf`
(la version « couleur au choix » est fabriquée automatiquement à partir du CV Nuit).
Le bouton « Mon CV », ainsi que tout document de la section Documents dont le nom contient « CV » ou « Curriculum »,
ouvrent toujours le CV du thème actif. Pour le mettre à jour, remplace simplement ces fichiers (mêmes noms).

## Fichiers

Tous les fichiers sont à la racine, à côté de `index.html` (aucun dossier à créer) :

```
index.html, style.css, script.js         le site
recolor.js                               recoloration du logo et du CV pour les thèmes « Noir »
favicon.ico, favicon-32.png, apple-touch-icon.png                icônes d'onglet (thème Kintsugi)
favicon-nuit.ico, favicon-32-nuit.png, apple-touch-icon-nuit.png icônes d'onglet (thème Nuit)
favicon-rouge.ico, favicon-32-rouge.png, apple-touch-icon-rouge.png icônes d'onglet (thème Noir · rouge)
cv-enzo-perdu-kintsugi.pdf, cv-enzo-perdu-nuit.pdf, cv-enzo-perdu-rouge.pdf ton CV dans chaque thème
codecore.webp, st-pixel.webp, gta-heist-calculator.webp          images de tes projets (thème Kintsugi)
setup.sql                                                        installation Supabase (pas besoin de le mettre en ligne)
```

Sur GitHub : **Add file → Upload files**, sélectionne tous ces fichiers d'un coup, puis **Commit changes**.
Vercel remet le site en ligne automatiquement.

## Mise en place Supabase

1. **SQL Editor** → colle `setup.sql` → **Run**.
2. **Authentication → Users → Add user → Create new user** : ton e-mail + un mot de passe que tu choisis,
   coche **Auto Confirm User**.
3. Dans le SQL Editor, déclare-toi admin (avec ton e-mail) :
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'ton-email@exemple.com' on conflict do nothing;
   ```
4. **Authentication → Sign In / Providers** → désactive **Allow new users to sign up**.
5. En haut de `script.js` : `SUPABASE_KEY` = ta **clé publique** (`sb_publishable_…` ou `eyJ…`, bouton **Connect**),
   `ADMIN_EMAIL` = l'e-mail de l'étape 2. **Jamais** la clé `secret` / `service_role` ni le « JWT secret ».

## Utiliser la vue admin

- Va sur `https://ton-site/#admin` (ou « admin » en bas de page) et entre ton mot de passe.
- **Clique sur n'importe quel texte** (entouré de pointillés) pour le modifier.
- **Sélectionne un mot** : mini barre pour *italique doré*, **gras**, lien, effacer.
- **Entrée** valide, **Maj + Entrée** fait un retour à la ligne (dans les blocs de texte, Entrée = nouveau paragraphe).
- Chaque liste a ses boutons : **← → / ↑ ↓** pour l'ordre, **✕** pour supprimer, **+ Ajouter** en dessous.
- **🔗** change l'adresse d'un lien ; **📄 Fichier** importe un PDF ou une image (CV, tableau de synthèse…).
- **Réalisations** : chaque projet a automatiquement une **couverture kintsugi blanc et or** avec son nom
  (aucun fichier nécessaire). « + Ajouter ta propre image » pour la remplacer, « Retirer » pour y revenir.
- **+ Ajouter une section** (avant Contact) : crée ta propre section (titre, texte, image), qui apparaît aussi dans le menu.
- **Masquer la section** (en haut à droite de chaque section) : la cache aux visiteurs, avec son lien du menu.
  « 👁 Afficher la section » la remet.
- **Aperçu visiteur** montre la page sans les outils, **Annuler** revient à la dernière version publiée,
  **Publier** enregistre tout (textes, images, PDF) dans Supabase : visible immédiatement.

Les images sont réduites et converties en WebP. Les PDF font 10 Mo maximum.
Si un fichier est refusé, le message affiché donne la raison exacte renvoyée par Supabase.
Les fichiers que tu retires sont effacés du stockage.

## En cas de problème

- **« Supabase a refusé l'enregistrement »** ou **fichier refusé** : relance `setup.sql` à jour.
- **« Ce compte n'est pas administrateur »** : refais l'étape 3 avec le bon e-mail.
- **Mot de passe oublié** : Authentication → Users → ton compte → *Send password recovery*.

## Rendre un nouvel élément modifiable

```html
<p data-edit="ma.cle">Texte simple</p>
<a href="#" class="btn" data-edit="mon.bouton" data-edit-href="mon.bouton" data-file>Bouton avec lien ou fichier</a>
<div class="prose" data-edit="mon.texte" data-multiline><p>Plusieurs paragraphes</p></div>
```

Une nouvelle liste : un conteneur `data-list="nom"` avec un `<template>` (modèle d'un élément) et des éléments `data-item`
contenant des champs `data-field="…"` (ajoute `data-href` sur un lien, `data-images` sur la liste pour des images).

## Sécurité

- Tout le monde peut **lire** le contenu ; seul un compte de la table `admins` peut le **modifier**,
  ajouter ou supprimer des fichiers. C'est vérifié par Supabase lui-même.
- Le texte est nettoyé : seuls l'italique, le gras, les retours à la ligne, les paragraphes et les liens sont gardés.
