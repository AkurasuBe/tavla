# Tavla Trainer

[Jouer à Tavla Trainer](https://akurasube.github.io/tavla/)

Application solo en français, avec dix bots, un coach, 35 exercices et la révision des manches. Le mode à deux joueurs fonctionne sur le même appareil.

![Plateau de Tavla](detail.png)

## Lancement

Avec Node.js 22.14 ou plus récent, depuis le dossier du projet :

```sh
npm install
npm run dev
```

Ouvrir l’adresse locale indiquée par Vite. Pour installer la PWA, ouvrir la page publiée en HTTPS et choisir l’installation ou l’ajout à l’écran d’accueil dans le navigateur. Après le premier chargement et l’installation du service worker, les fichiers de jeu sont disponibles hors ligne. La commande `npm run build` génère aussi un fichier autonome `dist/index.html`. Le service worker nécessite HTTPS ou localhost.

## Jouer

Au premier lancer, le premier dé revient aux Ivoires et le second aux Noirs. Les égalités sont relancées. Le gagnant commence avec les deux dés. Sélectionner un pion puis une destination verte ou glisser le pion. Pour rentrer, partir de la barre centrale. Pour sortir, viser le compteur vert du bord. L’annulation est disponible avant validation. Les tours bloqués passent automatiquement.

La notation suit le joueur actif, de 24 vers 1. S désigne une sortie. Les numéros du plateau suivent le joueur du bas. Une victoire vaut un point ou deux pour un Mars si le perdant n’a rien sorti. Les matchs s’arrêtent dès que la cible de 1, 3, 5, 7 ou 9 points est atteinte.

## Aide et progression

- L’évaluation compare les positions légales avec les mêmes dés. Elle prend en compte la course, les ancres, les barrages, la sortie et l’exposition. Les appréciations et le graphique d’avantage sont heuristiques. Le compteur de jets du coach énumère les 36 résultats adverses et vérifie si au moins une suite légale capture un pion.
- Les bots diffèrent par leurs préférences et la fréquence de leurs écarts. Les trois plus forts utilisent une recherche Expectiminimax limitée à la réponse adverse sur une sélection de coups, dans un Web Worker. La recherche ne connaît aucun lancer futur. Chaque dé utilise Web Crypto avec rejet des octets de 252 à 255.
- Les exercices sont classés par nombre de positions finales distinctes. Les solutions sont vérifiées par le moteur local et les suites équivalentes sont acceptées. Un exercice rapporte des points une seule fois.
- Le niveau initial vaut 800. Un match solo terminé sans aide utilise la formule Elo avec un coefficient de 32. Activer le coach ou demander le meilleur coup exclut le match entier du classement. Les niveaux des bots sont indicatifs.
- Les résultats et les séries comptent les manches solo, entraînement inclus. Le temps est compté sur le plateau visible et sauvegardé aux actions de jeu. Les préférences sont dans LocalStorage, la partie et les historiques dans IndexedDB. Chaque origine et profil de navigateur conserve ses propres données. Les anciens résultats du même site restent inclus sans attribution fictive aux bots.

## Vérification

- `npm test` exécute Vitest sur les règles, les exercices, les bots et le classement.
- Après compilation, `node browser.mjs` teste dans Chrome l’utilisation hors ligne, les commandes, la sauvegarde, la reprise, un Mars, l’analyse et l’exercice du jour. Une URL facultative permet de tester une version servie.
- `node match.mjs` joue une manche complète dans Chrome avec les animations accélérées. Ces tests utilisent un profil temporaire.
- `node generate.mjs` régénère le catalogue d’exercices avec une graine fixe.


