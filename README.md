# Portfolio 遠空

Site statique (HTML/CSS/JS, sans framework) avec deux vues :

- **Vue visiteur** (par défaut) : affiche les projets lus dans `projects.json`.
- **Vue admin** : ajouter, modifier, réordonner et supprimer des projets, importer des images, puis tout publier en un clic.

## Structure

```
index.html          le site (les deux vues)
projects.json       la liste des projets (source de vérité)
images/             les visuels des projets
logo.png
```

## Accéder à la vue admin

Ajoute `#admin` à l'adresse du site (ex. `https://mon-portfolio.vercel.app/#admin`),
ou clique sur le petit lien « admin » en bas de page.

### Première connexion : créer un jeton GitHub

1. Va sur **GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token**
   (lien direct : https://github.com/settings/personal-access-tokens/new).
2. *Repository access* : **Only select repositories** → choisis le dépôt du portfolio.
3. *Permissions → Repository permissions → Contents* : **Read and write**.
4. Génère le jeton et colle-le dans la fenêtre de connexion, avec ton pseudo GitHub,
   le nom du dépôt et la branche (`main`).

Le jeton est gardé uniquement dans le navigateur de cet appareil (localStorage).
« Déconnexion » l'efface.

## Comment ça marche

- Les modifications restent en **brouillon** dans ton navigateur tant que tu n'as pas cliqué sur **Publier**.
- « Publier » crée **un seul commit** sur le dépôt contenant `projects.json` et les nouvelles images.
- Vercel (ou GitHub Pages) redéploie automatiquement : les visiteurs voient la mise à jour ~1 min plus tard.
- Les images importées sont redimensionnées (1280 px max) et converties en WebP avant l'envoi.
- « Aperçu visiteur » montre exactement ce que verra un visiteur, brouillons compris.

## Sécurité

Un visiteur qui tape `#admin` voit seulement la fenêtre de connexion : sans un jeton
ayant le droit d'écrire sur ton dépôt, il ne peut rien modifier.
