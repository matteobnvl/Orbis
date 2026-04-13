# Orbis

Jeu multijoueur en navigateur — backend NestJS + frontend Phaser 3 / Vue 3.

## Stack

| Couche   | Technologie                        |
|----------|------------------------------------|
| Backend  | NestJS · TypeScript · Node.js      |
| Frontend | Phaser 4 · Vue 3 · Vite · TypeScript |

## Prérequis

- [Node.js](https://nodejs.org) >= 18

## Installation

```bash
make install
```

Installe les dépendances de `api/` et `game/` en une seule commande.

## Lancer en développement

```bash
make dev          # API + game en parallèle
make dev-api      # API seulement  → http://localhost:3000
make dev-game     # Game seulement → http://localhost:8080
```

Le hot-reload est actif sur les deux serveurs.

## Build production

```bash
make build        # Compile les deux projets
make build-api    # NestJS → api/dist/
make build-game   # Vite   → game/dist/
```

## Tests

```bash
make test         # Tests unitaires API
make test-cov     # Tests avec rapport de couverture
```

## Nettoyage

```bash
make clean        # Supprime node_modules et dossiers dist
```

## Structure

```
orbis/
├── api/          # Backend NestJS
│   ├── src/
│   └── test/
├── game/         # Frontend Phaser 3 + Vue 3
│   ├── src/
│   │   ├── game/     # Scènes et logique Phaser
│   │   ├── App.vue
│   │   └── main.ts
│   └── public/   # Assets statiques
└── Makefile
```

## Commandes disponibles

```bash
make help
```