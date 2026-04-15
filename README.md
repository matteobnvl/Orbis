# Orbis

**🎮 Jouer maintenant : [https://orbis.matteo-bonneval.fr](https://orbis.matteo-bonneval.fr)**

Jeu multijoueur en navigateur — backend NestJS + frontend Phaser 4 / Vue 3.

## Stack

| Couche    | Technologie                          |
|-----------|--------------------------------------|
| Backend   | NestJS · TypeScript · Node.js        |
| Frontend  | Phaser 4 · Vue 3 · Vite · TypeScript |
| Base de données | PostgreSQL 16 · Docker         |

## Prérequis

- [Node.js](https://nodejs.org) >= 18
- [Docker](https://www.docker.com) + Docker Compose

## Installation

```bash
cp .env.example .env   # puis ajuste les variables si besoin
make install           # installe les dépendances npm
```

## Base de données

```bash
make db          # démarre PostgreSQL (Docker)
make db-down     # arrête le conteneur
make db-logs     # affiche les logs en temps réel
make db-reset    # recrée le volume (supprime toutes les données !)
```

PostgreSQL est accessible sur `localhost:5432` avec les credentials définis dans `.env`.

## Lancer en développement

```bash
make dev          # DB + API + game en parallèle
make dev-api      # API seulement  → http://localhost:3000
make dev-game     # Game seulement → http://localhost:8080
```

`make dev` démarre automatiquement le conteneur PostgreSQL avant les serveurs.  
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
├── api/                # Backend NestJS
│   ├── src/
│   └── test/
├── game/               # Frontend Phaser 4 + Vue 3
│   ├── src/
│   │   ├── game/       # Scènes et logique Phaser
│   │   ├── App.vue
│   │   └── main.ts
│   └── public/         # Assets statiques
├── docker-compose.yml
├── .env.example
└── Makefile
```

## Variables d'environnement

Copier `.env.example` en `.env` et adapter :

| Variable          | Défaut  | Description              |
|-------------------|---------|--------------------------|
| `POSTGRES_USER`     | orbis   | Utilisateur PostgreSQL   |
| `POSTGRES_PASSWORD` | orbis   | Mot de passe PostgreSQL  |
| `POSTGRES_DB`       | orbis   | Nom de la base           |
| `POSTGRES_PORT`     | 5432    | Port exposé sur l'hôte   |

## Commandes disponibles

```bash
make help
```