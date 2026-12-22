# Tavla

[Jouer à Tavla](https://akurasube.github.io/tavla/)

![Plateau de Tavla](detail.png)

Ouvrir dist/index.html directement dans Chrome ou lancer le projet avec Node.js 22.12 ou plus récent.

```sh
npm install
npm run dev
```

Le navigateur conserve la partie en cours, la dernière analyse jusqu'au début de la manche suivante et les résultats des parties individuelles. Le fichier autonome et chaque adresse locale utilisent des espaces de stockage distincts.

## Jouer

Au premier lancer, le premier dé est ivoire et le second noir. Le plus grand commence avec ces deux valeurs. Les égalités sont relancées. Cliquer sur un pion puis sur un cercle vert, ou faire glisser le pion. Pour rentrer, partir de la barre centrale. Pour sortir, viser le compteur vert à l'extrémité de la barre. Annuler reste disponible jusqu'à la validation.

Les coups sont notés du point de vue du joueur actif, de 24 vers 1. S désigne la sortie. Les numéros du plateau suivent le joueur en bas. La manche rapporte un point, ou deux pour un Mars si le perdant n'a sorti aucun pion. Manche suivante conserve le score. Nouvelle partie remet le score à zéro.

## Entraînement

Meilleur coup classe les positions atteignables avec les dés restants. Le coach compare le tour entier avant validation. L'évaluation pondère course, barrages, captures, exposition et sorties. Le risque estime les prises en un ou deux déplacements sur 36 jets, sans simuler les obligations du tour adverse ni les parcours plus longs des doubles. Expert choisit la meilleure évaluation immédiate. Les autres niveaux introduisent une variation parmi les choix classés. Les dés utilisent indépendamment Web Crypto avec rejet des octets de 252 à 255.

## Vérification

- npm test exécute les tests de règles et les simulations.
- npm run build vérifie TypeScript et reconstruit le fichier autonome.
- node browser.mjs teste le fichier autonome avec Chrome installé et écrit desktop.png et mobile.png. Une URL locale peut être passée en argument pour tester Vite.

