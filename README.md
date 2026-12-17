# Les Zampiri — Un contre mille

Prototype de jeu d'action « musou » : un seul Zampiri surpuissant face à des hordes
d'ennemis nombreux mais faibles. La sensation recherchée : la foule s'ouvre devant toi.

## Jouer

Ouvrir `index.html` dans un navigateur (double-clic suffit), ou :

```bash
python3 -m http.server 8000
# puis http://localhost:8000
```

## Contrôles

| Action | Touches |
|---|---|
| Se déplacer | ZQSD, WASD ou flèches |
| Faucher (attaque en arc) | Clic gauche, Espace ou J |
| Fureur Zampiri (ultime de zone) | E ou K (quand la jauge est pleine) |
| Recommencer après une défaite | R |

## Boucle de jeu

- Des vagues de soldats (faibles, meurent en un coup) et de champions (résistants, plus lents) convergent vers toi.
- Chaque victime recharge la jauge de **Fureur** : à 60, libère une onde qui efface tout l'écran.
- Les kills enchaînés en moins de 2 secondes alimentent le **combo**.

## État du prototype

- [x] Déplacement, caméra, arène
- [x] Foule (jusqu'à ~600 ennemis) avec séparation et poursuite via grille spatiale
- [x] Attaque en arc, recul, particules, screen shake
- [x] Ultime de zone, combo, vagues progressives, écran de défaite

## Pistes (à venir)

- Types d'ennemis variés (archers, boucliers)
- Compétences supplémentaires et montée en puissance persistante
- Sons et musique
