# Portfolio 遠空

Site statique avec deux vues :

- **Vue visiteur** (par défaut) : affiche les projets lus dans `projects.json`.
- **Vue admin** : protégée par un mot de passe. Elle permet d'ajouter, modifier, réordonner et supprimer des projets, d'importer des images et de tout publier en un clic.

## Structure

```
index.html          la structure de la page
style.css           tout le style (visiteur + admin)
script.js           l'affichage des projets et la vue admin
projects.json       la liste des projets
images/             les visuels des projets
api/session.js      connexion / déconnexion admin (mot de passe)
api/projects.js     lecture et publication des projets
api/_lib.js         code partagé (sessions, GitHub, validation)
logo.png
```

## Mise en place (une seule fois, sur Vercel)

Le dossier `api/` est détecté automatiquement par Vercel, rien à installer.

1. **Crée un jeton GitHub** que seul le serveur utilisera (tu n'auras jamais à le taper) :
   https://github.com/settings/personal-access-tokens/new
   - *Repository access* : **Only select repositories** → le dépôt du portfolio
   - *Permissions → Contents* : **Read and write**
2. Sur **Vercel → ton projet → Settings → Environment Variables**, ajoute :

   | Nom              | Valeur                                    |
   |------------------|-------------------------------------------|
   | `ADMIN_PASSWORD` | le mot de passe de ton choix (long !)     |
   | `GITHUB_TOKEN`   | le jeton créé à l'étape 1                 |
   | `GITHUB_REPO`    | `ton-pseudo/MonPortofolito`               |
   | `GITHUB_BRANCH`  | `main` (facultatif, `main` par défaut)    |

3. Redéploie le projet (Deployments → … → Redeploy) pour que les variables soient prises en compte.

## Utilisation

- Va sur `https://ton-site.vercel.app/#admin` (ou clique sur « admin » en bas de page) et entre ton mot de passe.
- Tu restes connecté 7 jours sur cet appareil. « Déconnexion » ferme la session.
- Tes modifications restent en **brouillon** jusqu'au clic sur **Publier**.
- « Publier » enregistre `projects.json` et les nouvelles images en un seul commit, puis Vercel remet le site en ligne (~1 min).
- « Aperçu visiteur » montre le site tel que le verront les visiteurs, brouillons compris.

Pour **changer le mot de passe**, modifie `ADMIN_PASSWORD` sur Vercel puis redéploie : toutes les sessions ouvertes sont alors fermées.

## Sécurité

- Le mot de passe et le jeton GitHub restent **sur le serveur Vercel** et n'apparaissent jamais dans le code du site.
- La session est un cookie signé, inaccessible au JavaScript de la page (`HttpOnly`, `SameSite=Strict`).
- Chaque mauvais mot de passe ajoute un délai pour freiner les essais en série.
- L'espace admin ne fonctionne que sur le site en ligne : en ouvrant `index.html` directement sur ton ordinateur, seule la vue visiteur marche.
