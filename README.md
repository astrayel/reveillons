# Réveillon Party

207 mini-jeux de moins d'une minute, 1 à 10 joueurs. La TV affiche et simule, les téléphones servent de manettes (navigateur, sans application).

## Lancer

```sh
docker compose up -d --build                                        # port 8080
WIFI_SSID=MonWifi WIFI_PASS=secret docker compose up -d --build     # + QR code Wi-Fi à l'écran (WPA)
```

Sans Docker : `npm ci && npm start` (Node ≥ 20.11).

1. Fire TV, navigateur **Silk** : `http://<IP-LAN-du-serveur>:8080/tv`, puis OK sur la télécommande (active le son et le plein écran).
2. Téléphones, sur le même LAN : scanner le QR code, choisir prénom et avatar.
3. Le premier connecté est le « chef » 👑 : il lance un tournoi (5/10/15/25 jeux, ou le nombre de son choix) ou une sélection, et peut mettre en pause, passer, arrêter ou retirer un joueur. « Réinitialiser », en bas de son menu, fait quitter tout le monde et efface les scores (⏹ d'abord si un jeu est en cours) ; chacun revient en appuyant sur JOUER.

Avant chaque jeu : la consigne avec un extrait vidéo, puis le terrain figé, où chacun essaie ses commandes et appuie sur PRÊT.

Le QR code reprend l'URL ouverte par la TV : utiliser l'IP LAN, pas `localhost`. `PUBLIC_URL` permet de la forcer (nom DNS, reverse proxy ; relayer alors `/ws` en WebSocket).

## À vérifier avant la soirée

- TCP/8080 ouvert sur l'hôte ; **isolation des clients Wi-Fi** désactivée et pas de SSID invité cloisonné.
- Fire TV : écran de veille sur « Jamais ». Téléphones : verrouillage automatique à 2 min ou plus (la reconnexion est automatique).

## Architecture

| Fichier | Rôle |
|---|---|
| `server.js` | Statique, QR codes, relais WebSocket. Pas d'état de jeu ni d'écriture disque ; selfies en RAM. |
| `public/tv.js` | Déroulé (salon → consigne → repérage → jeu → résultats → podium), scores, rendu adaptatif 1080p → 540p |
| `public/engine.js` | Dessin (volumes, matières et personnages, mis en cache), physique, `Round` (une manche), `qcm` (squelette des jeux à questions) |
| `public/games/*.js` | Les jeux ; `data.js` contient les questions |
| `public/phone.js` | Profil et manettes (joystick, flèches, boutons, tir glissé, dessin, choix, curseur) |
| `public/avatars.js` | Catalogue des 133 personnages |
| `public/scenes.js` | Décors : une image par lieu, plus ampoules et neige animées |
| `public/audio.js`, `public/audio/` | Lecture des 19 musiques, des bruitages (stéréo) et des ambiances par décor |
| `tools/compose.py` | Partitions et synthèse → `public/audio` (`python3 tools/compose.py` ; numpy, scipy, ffmpeg) |
| `public/img/`, `public/icons.js` | Objets, personnages, décors et matières 3D ; table caractère → image |
| `public/video/`, `tools/film.mjs` | Extraits de la consigne, enregistrés dans le vrai moteur avec des joueurs simulés |
| `tools/render/` | Modèles 3D (Blender en Python) d'où sortent toutes les images |

Pas d'authentification : à garder sur le LAN. Les WebSockets d'une autre origine sont refusés.

### Ajouter un jeu

```js
game({ id: 'x', name: 'Nom', icon: '🎲', rule: 'Consigne', bg: 'village' /* public/img/bg */, mu: 'rush' /* public/audio */, mode: 'score' /* ou 'last' */, time: 45,
  pad: { stick: 1, btns: ['A'] }, init(g) {}, tick(g, dt) {}, down(g, p, touche) {}, draw(g) {} });
```

`still(g, 'clé', () => …)` dessine une seule fois un élément fixe de la manche ; la couleur `'@bois'` (feutre, neige, glace, brique, metal, pierre) remplit un `rect` d'une matière. Tout personnage dessiné par `hero` ou `face` est désigné automatiquement pendant le repérage.

`g.add` (points, enchaînements, pièces vers le bandeau), `g.boom`, `g.burst`, `g.hurt` et `g.kill` portent déjà effets visuels, sons et vibrations.

Manettes communes : déplacement à gauche, actions à droite (vert, puis bleu). Réutiliser les verbes existants (`TIRER`, `SAUTER`, `FONCER`, `POSER`…) ; `'◀'` et `'▶'` s'affichent en grandes flèches.

### Vidéos de la consigne

`node tools/film.mjs x` enregistre le jeu `x` ; `manquants` complète, `i/n` répartit. À refaire quand un jeu change d'aspect. Nécessite Playwright et ffmpeg. Si les joueurs simulés ne comprennent pas le but, leur donner une cible dans `BUT`.

### Images 3D

Dans le code, un émoji n'est qu'une clé : `emo('🎁', x, y, taille)` affiche `public/img/props/1f381.webp`. `node test/assets.js` échoue si une clé, un décor ou une matière n'a pas son image. Pour en ajouter, modéliser dans `tools/render/props_more.py` (ou `scenes.py`, `avatars.txt`), puis :

```sh
pip install bpy==5.3.1 pillow                                       # Python 3.13, rendu sur CPU
cd tools/render
python3 props.py /tmp/props; python3 heads.py /tmp/heads; python3 scenes.py /tmp/scenes   # suffixe « i/n » pour répartir, --essai pour un décor en brouillon
node ../pack.mjs /tmp/props /tmp/heads /tmp/scenes                  # réécrit public/img en entier
```

`/tv?debug` expose `dbg.run('x')` et `dbg.speed` dans la console.

### Tests

`npm run bots -- http://IP:8080/ 7` ajoute 7 joueurs simulés : utile pour essayer seul. `npm test` nécessite Playwright (parcours téléphone, puis tous les jeux en accéléré).

## Licences tierces

Polices : Lilita One et Fredoka (OFL 1.1). Textes dans `public/THIRD_PARTY.txt`, à conserver en cas de redistribution.
