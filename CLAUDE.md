# Orbis — Context Claude

## Concept du jeu

Jeu d'exploration et de farming multijoueur (game jam EFREI Bordeaux).
Chaque joueur possède un **cercle** (monde circulaire). But : monter en puissance, explorer/piller les cercles des autres joueurs, crafter des potions, progresser à travers 5 cercles d'histoire pour **retrouver sa dulcinée**.

### Histoire
Le joueur vit avec sa dulcinée → un cercle lumineux apparaît → elle disparaît dans cet univers → le joueur part à sa recherche.

### Boucle de gameplay
```
Spawn sur son cercle
→ Farmer ressources
→ Aller sur cercles joueurs (pillage / micro-bases)
→ Crafter potions
→ Monter en niveau
→ Débloquer cercle d'histoire
→ Avancer dans la quête
```

### 5 ressources
| Ressource | Rôle        |
|-----------|-------------|
| Pierre    | Défense     |
| Plante    | Soin        |
| Cristal   | Énergie     |
| Métal     | Outils      |
| Essence   | Potions rares |

### 5 cercles d'histoire (non-joueurs, bloqués par niveau)
1. Départ
2. Exploration
3. Transformation
4. Danger
5. Retrouvailles

---

## Priorités game jam

**MVP d'abord**, dans cet ordre approximatif :
1. Rendu du cercle joueur (map circulaire avec ressources à farmer)
2. Système de ressources / inventaire
3. Crafting / potions
4. Navigation entre cercles
5. Cercles d'histoire
6. Multijoueur (WebSocket) — **bonus si le temps le permet**

---

## Stack technique

| Couche    | Techno                                      |
|-----------|---------------------------------------------|
| Frontend  | Phaser 4 + Vue 3 + TypeScript + Vite        |
| Backend   | NestJS 11 + PostgreSQL 16 + TypeORM + JWT   |
| Infra     | Docker + Docker Compose                     |

---

## Structure du projet

```
orbis/
├── api/          # Backend NestJS
│   └── src/
│       ├── auth/         # Auth email/OTP + JWT
│       ├── users/        # Profil utilisateur
│       ├── game/         # Circle entity + endpoints
│       └── common/       # Guards, decorators
├── game/         # Frontend Phaser + Vue
│   └── src/
│       ├── game/
│       │   ├── scenes/       # Preloader, MainMenu, Game
│       │   ├── classes/      # Player, MapGenerator, Portal
│       │   └── constants/    # PapiConfig (sprites), biomes
│       ├── components/       # AuthModal.vue
│       └── composables/      # useAuth.ts
├── docker-compose.yml
└── Makefile
```

---

## Ce qui est déjà implémenté

### Backend
- Auth email → code OTP 6 chiffres (5 min) → JWT
- Entité `User` (email, username)
- Entité `Circle` : `resource_type` (STONE/WOOD/WATER/CRYSTAL/METAL) + `seed` aléatoire
- Endpoints : `POST /auth/request-code`, `POST /auth/verify-code`, `GET /users/me`, `PATCH /users/me`, `GET /game/me`, `POST /game/start`

### Frontend / Jeu
- Landing page Vue + modal auth multi-étapes
- **Scène `Game`** : map circulaire générée procéduralement (`MapGenerator`), portal au centre, caméra qui suit le joueur
- **`MapGenerator`** : cercle jouable (rayon 800), bordure en segments physiques, obstacles aléatoires colorés selon biome
- **`Player`** (sprite "Papi") : mouvement 8 directions (ZQSD + flèches), animations idle/run × 4 directions, `freeze()`/`unfreeze()`
- **`Portal`** : zone d'overlap au centre du cercle, animation pulsation + rotation, émet `portal-enter` sur l'EventBus
- **4 biomes** : Nature, Glace, Eau, Feu (couleurs ground/border/obstacles/portal)
- Navigation portal : entrer dans le portal → sélection de biome → reconstruction de la map

### Fichiers clés
| Fichier | Rôle |
|---------|------|
| `game/src/game/scenes/Game.ts` | Scène principale : instancie map + portal + player, gère les events |
| `game/src/game/classes/MapGenerator.ts` | Génère le cercle (sol, bordure physique, obstacles) selon biome |
| `game/src/game/classes/Player.ts` | Sprite Papi, input clavier, animations |
| `game/src/game/classes/Portal.ts` | Portal animé au centre du cercle |
| `game/src/game/constants/biomes.ts` | Enum `Biome` + config couleurs par biome |
| `game/src/game/constants/index.ts` | `PapiConfig` (spritesheet 16×26px, scale 3, speed 150) |
| `game/src/game/EventBus.ts` | Bus d'événements Vue ↔ Phaser |
| `api/src/game/circle.entity.ts` | Entité DB : un cercle par joueur, resource_type + seed |

---

## Ce qui reste à faire

- Ressources visibles et farmables sur la map (clic ou contact)
- Inventaire joueur (frontend + backend)
- Crafting / potions
- Cercles d'histoire (maps scriptées)
- Navigation entre cercles joueurs
- Micro-bases constructibles
- Multijoueur WebSocket (bonus)

---

## Commandes de dev

```bash
make dev          # Lance API + Game + DB en parallèle
make dev-api      # API seule (watch mode)
make dev-game     # Frontend seul (Vite HMR)
make test         # Tests Jest
```

L'API tourne sur `http://localhost:3000`, le frontend sur `http://localhost:8080`.
