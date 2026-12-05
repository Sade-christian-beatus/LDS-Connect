# Voir et tester LDS Connect sur son ordinateur (Docker)

Ce guide installe toute la plateforme sur un ordinateur : site public, espace officiels, base
de données, SMS et paiements **simulés** (aucun SMS réel n'est envoyé, aucun argent ne circule).
Tout reste sur l'ordinateur ; rien n'est publié sur Internet.

## 1. Avant de commencer

- **Docker Desktop** installé et **démarré** (icône de la baleine active). Sous Windows, il
  utilise WSL 2 : Docker Desktop le propose à l'installation.
- **Git** : <https://git-scm.com/downloads>.
- 8 Go de mémoire vive conseillés, 10 Go d'espace disque libre.
- Une connexion Internet **pour la première installation seulement** (téléchargement des images).
  Ensuite, la plateforme fonctionne sans Internet.

Sous Windows, les commandes se tapent dans **PowerShell** (l'invite commence par `PS`). Dans
l'**Invite de commandes** (cmd), taper d'abord `powershell`, ou suivre l'encadré « cmd » de
l'étape 3. Sous Mac et Linux, dans le **Terminal**. Chaque bloc se copie et se colle en entier.

## 2. Récupérer le code

Windows (PowerShell) :

```powershell
git clone --config core.autocrlf=input https://github.com/Sade-christian-beatus/LDS-Connect.git lds-connect
cd lds-connect
```

Mac et Linux :

```bash
git clone https://github.com/Sade-christian-beatus/LDS-Connect.git lds-connect && cd lds-connect
```

## 3. Créer la configuration et les clés

Les clés (chiffrement des CNIB, signature des licences et des billets) sont générées sur
l'ordinateur ; elles ne quittent jamais le fichier `.env`, qui n'est pas versionné.

Windows (PowerShell) :

```powershell
Copy-Item .env.example .env
docker compose build api
docker compose run --rm --no-deps -v "${PWD}/.env:/tmp/lds.env" api python -m lds_api.cli gen-keys --write /tmp/lds.env
```

Windows (Invite de commandes, cmd) :

```bat
copy .env.example .env
docker compose build api
docker compose run --rm --no-deps -v "%cd%\.env:/tmp/lds.env" api python -m lds_api.cli gen-keys --write /tmp/lds.env
```

Les commandes des étapes suivantes s'utilisent telles quelles dans cmd comme dans PowerShell.

Mac et Linux :

```bash
make env
```

## 4. Lancer la plateforme

La première fois, la construction prend 10 à 15 minutes.

Windows (PowerShell) :

```powershell
docker compose up -d --build
docker compose exec api alembic upgrade head
docker compose exec api python -m lds_api.cli seed
```

Mac et Linux :

```bash
make up && make migrate && make seed
```

Si la commande `alembic` répond que la base n'est pas prête, attendre 20 secondes et la relancer.

## 5. Ouvrir la plateforme

| Quoi | Adresse |
|---|---|
| Site public et espace officiels | <http://localhost:3000> |
| Connexion des officiels | <http://localhost:3000/connexion> |
| SMS et paiements simulés (codes de vote, paiement des billets) | <http://localhost:8090> |
| Courriels envoyés | <http://localhost:8025> |

Mot de passe de tous les comptes de démonstration : `Lds2027-demo`.

| Compte | Pour tester |
|---|---|
| `superadmin@lds.local` | tout, dont l'identité visuelle (logo) et les comptes |
| `admin@lds.local` | registre, licences, calendrier, saison, billetterie, votes, talents, journal |
| `club.vinnim@lds.local` | un club : l'effectif de Vinnim du Kadiogo |
| `delegue@lds.local` | la feuille de match (sur téléphone : outils de développement, vue mobile) |
| `controle@lds.local` | le contrôle des licences et des billets au stade |

Pour voter : choisir un vote, saisir un numéro, puis lire le code reçu dans
<http://localhost:8090>. Pour un billet : payer dans le simulateur à la même adresse.

## 6. Préparer une démonstration (comme sur la présentation)

Une seule commande charge le logo de la Ligue, les blasons, les vrais joueurs (sans CNIB), joue
trois journées (deux matchs laissés en direct), crée une billetterie avec des billets payés et
scannés, et quatre votes du public. Elle prend moins d'une minute. Les scores, acheteurs et
votants sont **fictifs** : la commande est refusée sur une plateforme en production.

Les équipes dont les joueurs n'ont pas encore de date de naissance (Koulsé, Mouhoun) n'ont pas
de licenciés : leurs matchs restent « à jouer », comme ils le resteraient en compétition. Dès que
les dates sont saisies (back-office, fiche du joueur), les licences se délivrent normalement.

Placer `logo-lds.png`, `blasons.zip` et `joueurs-selections-regionales.csv` dans le dossier
`lds-connect`, puis (cmd ou PowerShell) :

```bat
docker compose cp logo-lds.png api:/tmp/demo-logo
docker compose cp blasons.zip api:/tmp/demo-blasons.zip
docker compose cp joueurs-selections-regionales.csv api:/tmp/demo-joueurs.csv
docker compose exec api python -m lds_api.cli prepare-demo --logo /tmp/demo-logo --blasons /tmp/demo-blasons.zip --joueurs /tmp/demo-joueurs.csv
```

Mac et Linux : `make demo LOGO=logo-lds.png BLASONS=blasons.zip JOUEURS=joueurs-selections-regionales.csv`.

Pour repartir d'une plateforme vierge avant une nouvelle démonstration : `docker compose down -v`,
puis reprendre à l'étape 4. Avant de présenter, ouvrir une fois chaque page : en mode
développement, la première visite d'une page prend quelques secondes.

## 6 bis. Ajouter seulement les blasons, le logo ou les vrais joueurs

Ces fichiers ne sont **pas** dans le dépôt (dépôt public) : on les garde à part, par exemple
dans un dossier `pieces` à côté du code.

**Blasons des équipes** (archive ZIP des 20 images) :

```powershell
docker compose cp .\blasons.zip api:/tmp/blasons.zip
docker compose exec api python -m lds_api.cli import-logos --zip /tmp/blasons.zip
```

**Logo de la Ligue** : se connecter avec `superadmin@lds.local`, menu « Identité », envoyer
l'image.

**Vrais joueurs** (fichier CSV des listes de sélection régionales) : faire d'abord un essai à
blanc, qui n'écrit rien, puis l'import. Les joueurs fictifs des équipes concernées sont retirés de
l'effectif. Les joueurs sans date de naissance complète sont importés, avec la mention « Date à
compléter » : leur licence reste bloquée tant que la date n'est pas saisie à l'écran. Les listes
d'attente ne sont pas importées. **Les numéros de CNIB ne sont jamais importés**, même si le
fichier en contient : ils se saisissent à l'écran, joueur par joueur, au moment de la licence.
Relancer l'import ne crée pas de doublon.

```powershell
docker compose cp .\joueurs-selections-regionales.csv api:/tmp/joueurs.csv
docker compose exec api python -m lds_api.cli import-players --csv /tmp/joueurs.csv --dry-run
docker compose exec api python -m lds_api.cli import-players --csv /tmp/joueurs.csv --remplacer-fictifs
```

Mac et Linux : `make import-logos ZIP=blasons.zip` puis `make import-players CSV=joueurs.csv`
(ajouter `DRY=1` pour l'essai à blanc).

Le fichier des joueurs contient des données personnelles, dont celles de mineurs : ne pas
l'envoyer par messagerie, ne pas le mettre dans le dépôt, le supprimer de l'ordinateur quand il
n'est plus utile.

## 7. Arrêter, relancer, repartir de zéro

Les données sont conservées d'un lancement à l'autre.

| Action | Commande |
|---|---|
| Arrêter | `docker compose down` |
| Relancer | `docker compose up -d` |
| Voir ce qui se passe | `docker compose logs -f --tail=100` |
| Tout effacer et repartir de zéro | `docker compose down -v`, puis reprendre à l'étape 4 |

## 7 bis. Mettre à jour après une nouvelle version

Les données de démonstration sont conservées. Une commande à la fois, depuis le dossier
`lds-connect` :

```bash
git checkout main
git pull
docker compose build
```

Ajouter les nouvelles clés éventuelles au fichier `.env` (celles qui existent ne changent pas).
cmd :

```bat
docker compose run --rm --no-deps -v "%cd%\.env:/tmp/lds.env" api python -m lds_api.cli gen-keys --write /tmp/lds.env
```

PowerShell : `docker compose run --rm --no-deps -v "${PWD}/.env:/tmp/lds.env" api python -m lds_api.cli gen-keys --write /tmp/lds.env`

Puis relancer **en recréant les conteneurs**, et mettre la base à jour :

```bash
docker compose up -d --build --force-recreate --renew-anon-volumes
docker compose exec api alembic upgrade head
```

Enfin, dans le navigateur, recharger la page en vidant le cache : **Ctrl + F5** (Mac :
Cmd + Maj + R).

> Pourquoi `--force-recreate --renew-anon-volumes` ? Sous Windows, Docker ne signale pas au
> site les fichiers modifiés par `git pull`, et `docker compose up -d --build` ne relance pas
> le site quand son image n'a pas changé : l'ancienne version reste affichée. Ces deux options
> le redémarrent et effacent sa copie préparée de l'ancienne version (jamais la base de
> données, qui est dans un volume nommé).

## 8. En cas de problème

- **« ports are not available » ou « port is already allocated »** : un port est déjà pris
  (par exemple un PostgreSQL installé sur l'ordinateur) ou réservé par Windows. Ajouter à la fin
  du fichier `.env` d'autres ports, puis relancer `docker compose up -d` :

  ```
  POSTGRES_HOST_PORT=55432
  REDIS_HOST_PORT=56379
  ```

  Pour le site ou l'API, changer de même `WEB_PORT` ou `API_PORT` (l'adresse du site devient
  alors `http://localhost:<WEB_PORT>`). Pour voir les ports que Windows se réserve :
  `netsh interface ipv4 show excludedportrange protocol=tcp`.
- **Docker ne répond pas** : vérifier que Docker Desktop est démarré ; sous Windows, que WSL 2
  est activé (Docker Desktop, Paramètres, Général).
- **Page blanche ou lente au premier affichage** : en mode développement, chaque page est
  préparée à sa première visite ; patienter quelques secondes et recharger.
- **« Billetterie : commande refusée par l'API »** pendant `prepare-demo` : le paiement simulé
  n'est pas actif. Mettre à jour le code (`git pull`), puis `docker compose up -d` et relancer
  la même commande : elle reprend là où elle s'était arrêtée, sans rien recréer en double.
- **Les changements n'apparaissent pas après `git pull`** : suivre l'étape 7 bis (relance en
  recréant les conteneurs, puis Ctrl + F5). Vérifier aussi la version : `git log -1 --oneline`
  doit afficher la dernière fusion annoncée.
- **Clés manquantes au démarrage de l'API** : l'étape 3 n'a pas été faite, ou `.env` a été
  remplacé. Relancer l'étape 3 (les clés existantes ne sont jamais écrasées).
