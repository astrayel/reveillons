# Réveillon Party

69 mini-jeux de moins d'une minute, 1 à 8 joueurs. La TV affiche et simule, les téléphones servent de manettes (navigateur, sans application).

## Lancer

```sh
docker compose up -d --build                                        # port 8080
WIFI_SSID=MonWifi WIFI_PASS=secret docker compose up -d --build     # + QR code Wi-Fi à l'écran (WPA)
```

Sans Docker : `npm ci && npm start` (Node ≥ 20.11).

1. Fire TV, navigateur **Silk** : `http://<IP-LAN-du-serveur>:8080/tv`, puis OK sur la télécommande (active le son et le plein écran).
2. Téléphones, sur le même LAN : scanner le QR code, choisir prénom et avatar.
3. Le premier connecté est le « chef » 👑 : il lance un tournoi (5/10/15/25 jeux) ou une sélection, et peut mettre en pause, passer, arrêter ou retirer un joueur. « Réinitialiser », en bas de son menu, fait quitter tout le monde et efface les scores (⏹ d'abord si un jeu est en cours) ; chacun revient en appuyant sur JOUER.

Le QR code reprend l'URL ouverte par la TV : utiliser l'IP LAN, pas `localhost`. `PUBLIC_URL` permet de la forcer (nom DNS, reverse proxy ; relayer alors `/ws` en WebSocket).

## À vérifier avant la soirée

- TCP/8080 ouvert sur l'hôte ; **isolation des clients Wi-Fi** désactivée et pas de SSID invité cloisonné.
- Fire TV : écran de veille sur « Jamais ». Téléphones : verrouillage automatique à 2 min ou plus (la reconnexion est automatique).

## Architecture

| Fichier | Rôle |
|---|---|
| `server.js` | Statique, QR codes, relais WebSocket. Pas d'état de jeu ni d'écriture disque ; selfies en RAM. |
| `public/tv.js` | Déroulé (salon → consigne → jeu → résultats → podium), scores, rendu adaptatif 1080p → 540p |
| `public/engine.js` | Dessin, physique, `Round` (une manche), `qcm` (squelette des jeux à questions) |
| `public/games/*.js` | Les jeux ; `data.js` contient les questions |
| `public/phone.js` | Profil et manettes (joystick, flèches, boutons, tir glissé, dessin, choix, curseur) |
| `public/avatars.js` | 129 personnages originaux composés de pièces SVG |

Pas d'authentification : à garder sur le LAN. Les WebSockets d'une autre origine sont refusés.

### Ajouter un jeu

```js
game({ id: 'x', name: 'Nom', icon: '🎲', rule: 'Consigne', bg: [200, 260], mode: 'score' /* ou 'last' */, time: 45,
  pad: { stick: 1, btns: ['A'] }, init(g) {}, tick(g, dt) {}, down(g, p, touche) {}, draw(g) {} });
```

`/tv?debug` expose `dbg.run('x')` et `dbg.speed` dans la console.

### Tests

`npm run bots -- http://IP:8080/ 7` ajoute 7 joueurs simulés : utile pour essayer seul. `npm test` nécessite Playwright (parcours téléphone, puis tous les jeux en accéléré).
