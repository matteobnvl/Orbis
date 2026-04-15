<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue';
import PhaserGame from './PhaserGame.vue';
import AuthModal from './components/AuthModal.vue';
import WorldSelectModal from './components/WorldSelectModal.vue';
import QuestHUD from './components/QuestHUD.vue';
import SettingsPanel from './components/SettingsPanel.vue';
import GameOverScreen from './components/GameOverScreen.vue';
import { useAuth } from './composables/useAuth';
import { useGameState } from './composables/useGameState';
import { EventBus } from './game/EventBus';
import { gameConfig } from './game/gameConfig';

const { user, logout }                                                           = useAuth();
const { gameState, gsChecking, fetchGameState, createGameState, updateGameState } = useGameState();
const showModal       = ref(false);
const playing         = ref(false);
const showWorldSelect = ref(false);
const showGameOver    = ref(false);
const inCinematic     = ref(false);
const loadingGame     = ref(false);
const gameError       = ref<string | null>(null);

watch(user, (u) => { if (u) fetchGameState(); }, { immediate: true });

// Synchronise les flags vers Phaser à chaque mise à jour du game state
watch(gameState, (gs) => {
  if (!gs) return;
  gameConfig.flags          = { ...gs.data.flags };
  gameConfig.currentQuestId = gs.data.currentQuestId ?? null;
  gameConfig.crystals       = gs.data.crystals ?? 0;
  // gameConfig.inventory = [...gs.data.inventory]; // à activer quand l'inventaire sera ajouté
}, { deep: true, immediate: true });

/** Nouvelle partie : crée un game state et lance le jeu. */
async function startNewGame(): Promise<void> {
  loadingGame.value = true;
  gameError.value   = null;
  try {
    await createGameState();
    playing.value = true;
  } catch (e) {
    gameError.value = e instanceof Error ? e.message : 'Erreur inconnue';
  } finally {
    loadingGame.value = false;
  }
}

/** Partie existante : reprend directement. */
function continueGame(): void {
  playing.value = true;
}

function onPortalEnter (): void { showWorldSelect.value = true; }
function closeWorldSelect (): void {
  showWorldSelect.value = false;
  EventBus.emit('portal-leave');
}

onMounted(()   => EventBus.on('portal-enter',  onPortalEnter));
onUnmounted(() => EventBus.off('portal-enter', onPortalEnter));
// ── Quête ajoutée en fin de cinématique ──────────────────────────────────────
import type { QuestPayload, FlagPayload } from './game/cinematics/types';

async function onResourceCollected (payload: { type: string; count: number }): Promise<void> {
  if (payload.type !== 'crystal') return;
  gameConfig.crystals = payload.count;
  if (gameState.value) {
    await updateGameState({ crystals: payload.count });
  }
}

async function onFlagSet (flag: FlagPayload): Promise<void> {
  gameConfig.flags = { ...gameConfig.flags, [flag.key]: flag.value };
  if (gameState.value) {
    await updateGameState({
      flags: { ...gameState.value.data.flags, [flag.key]: flag.value },
    });
  }
}

async function onQuestAdd (quest: QuestPayload): Promise<void> {
  if (!gameState.value) return;
  const current = gameState.value.data;
  // Marque la quête active précédente comme terminée
  const updatedQuests = current.quests.map(q =>
    q.status === 'active' ? { ...q, status: 'completed' as const, completedAt: new Date().toISOString() } : q,
  );
  await updateGameState({
    currentQuestId: quest.id,
    chapter:        quest.chapter ?? current.chapter,
    quests:         [...updatedQuests, { ...quest, status: 'active', startedAt: new Date().toISOString() }],
  });
}

function onGameQuit ()  { playing.value = false; showGameOver.value = false; }
function onPlayerDead() { showGameOver.value = true; }

onMounted(() => {
  EventBus.on('portal-enter',        onPortalEnter);
  EventBus.on('quest:add',           onQuestAdd);
  EventBus.on('flag:set',            onFlagSet);
  EventBus.on('resource-collected',  onResourceCollected);
  EventBus.on('game:quit',           onGameQuit);
  EventBus.on('player:dead',         onPlayerDead);
  EventBus.on('cinematic:start', () => { inCinematic.value = true;  });
  EventBus.on('cinematic:end',   () => { inCinematic.value = false; });
});
onUnmounted(() => {
  EventBus.off('portal-enter',       onPortalEnter);
  EventBus.off('quest:add',          onQuestAdd);
  EventBus.off('flag:set',           onFlagSet);
  EventBus.off('resource-collected', onResourceCollected);
  EventBus.off('game:quit',          onGameQuit);
  EventBus.off('player:dead',        onPlayerDead);
});

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
</script>

<template>
  <div class="layout">
    <PhaserGame v-if="playing" />
    <QuestHUD v-if="playing && gameState" :game-state="gameState.data" />
    <SettingsPanel v-if="playing" />
    <GameOverScreen v-if="showGameOver" @close="showGameOver = false" />
    <div v-if="playing && !inCinematic" class="minimap-frame" />

    <div v-if="!playing" class="overlay">
      <header class="nav">
        <span class="brand">ORBIS</span>
        <div v-if="user" class="user-info">
          <span class="user-email">{{ user.username ?? user.email }}</span>
          <button class="btn-ghost" @click="logout">Déconnexion</button>
        </div>
        <button v-else class="btn-ghost" @click="showModal = true">Se connecter</button>
      </header>

      <main class="hero">
        <p class="eyebrow">Multijoueur · Navigateur</p>
        <h1 class="title">Orbis</h1>
        <p class="tagline">Un monde à explorer, des adversaires à affronter.</p>

        <!-- Non connecté -->
        <div v-if="!user" class="hero-actions">
          <button class="btn-primary" @click="showModal = true">Commencer</button>
        </div>

        <!-- Vérification en cours -->
        <div v-else-if="gsChecking" class="hero-actions">
          <div class="card card--loading">
            <div class="card-spinner" />
            <p class="card-loading-text">Chargement de ton aventure…</p>
          </div>
        </div>

        <!-- Partie existante → reprendre -->
        <div v-else-if="gameState" class="hero-actions">
          <div class="card" style="--glow: rgba(160,120,255,0.3); --accent: #a078ff">
            <div class="card-orb">
              <span class="card-orb-icon">🌀</span>
            </div>
            <div class="card-body">
              <p class="card-label">Ton aventure</p>
              <h2 class="card-title">{{ user.username ?? user.email }}</h2>
              <p class="card-desc" style="color: rgba(255,255,255,0.55)">
                Chapitre {{ gameState.data.chapter }} ·
                {{ gameState.data.quests.filter(q => q.status === 'completed').length }} quête(s) terminée(s)
              </p>
              <p class="card-date">Dernière sauvegarde : {{ formatDate(gameState.updatedAt) }}</p>
            </div>
            <button class="card-btn" :disabled="loadingGame" @click="continueGame">
              Continuer l'aventure
            </button>
            <p v-if="gameError" class="game-error">{{ gameError }}</p>
          </div>
        </div>

        <!-- Pas encore de partie -->
        <div v-else class="hero-actions">
          <div class="card card--new">
            <div class="card-orb card-orb--empty">
              <span class="card-orb-icon">✨</span>
            </div>
            <div class="card-body">
              <p class="card-label">Nouvelle aventure</p>
              <h2 class="card-title">Commencer l'aventure des cercles</h2>
              <p class="card-desc">
                Pars à la recherche de ta dulcinée à travers des mondes mystérieux.
                Explore, forge des alliances et maîtrise les portails anciens.
              </p>
            </div>
            <button class="card-btn card-btn--new" :disabled="loadingGame" @click="startNewGame">
              {{ loadingGame ? 'Création du monde…' : 'Commencer l\'aventure' }}
            </button>
            <p v-if="gameError" class="game-error">{{ gameError }}</p>
          </div>
        </div>
      </main>
    </div>

    <AuthModal v-if="showModal" @close="showModal = false" />
    <WorldSelectModal v-if="showWorldSelect" @close="closeWorldSelect" />
  </div>
</template>

<style scoped>
.layout {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

.minimap-frame {
  position: absolute;
  bottom: 20px;
  left: 20px;
  width: 180px;
  height: 180px;
  border-radius: 50%;
  border: 4px solid #000000;
  box-shadow: 0 0 0 2px #4a88cc;
  pointer-events: none;
  z-index: 10;
}

.overlay {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  pointer-events: none;
}
.overlay * { pointer-events: auto; }

/* ── Nav ── */
.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.5rem 2.5rem;
}
.brand {
  font-size: 1.1rem;
  font-weight: 800;
  letter-spacing: 0.25em;
  color: #fff;
  opacity: 0.9;
}
.user-info { display: flex; align-items: center; gap: 1rem; }
.user-email { color: rgba(255,255,255,0.6); font-size: 0.875rem; }

.btn-ghost {
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.2);
  color: #fff;
  padding: 0.5rem 1.25rem;
  border-radius: 8px;
  font-size: 0.875rem;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
}
.btn-ghost:hover {
  background: rgba(255,255,255,0.14);
  border-color: rgba(255,255,255,0.35);
}

/* ── Hero ── */
.hero {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  color: #fff;
  padding: 2rem;
  gap: 0.75rem;
}
.eyebrow {
  font-size: 0.8rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.45);
  margin: 0;
}
.title {
  font-size: clamp(4rem, 10vw, 8rem);
  font-weight: 900;
  letter-spacing: -0.02em;
  margin: 0;
  line-height: 1;
  background: linear-gradient(160deg, #ffffff 30%, #6ea8fe 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
.tagline {
  font-size: clamp(1rem, 2vw, 1.25rem);
  color: rgba(255,255,255,0.55);
  margin: 0.25rem 0 0;
  max-width: 480px;
}
.hero-actions {
  margin-top: 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* ── Card ── */
.card {
  --glow: rgba(110,168,254,0.3);
  --accent: #6ea8fe;

  position: relative;
  width: min(420px, 90vw);
  background: rgba(10, 14, 26, 0.75);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 20px;
  padding: 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
  backdrop-filter: blur(16px);
  box-shadow: 0 0 60px var(--glow), 0 8px 32px rgba(0,0,0,0.5);
  transition: box-shadow 0.4s;
}
.card::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 20px;
  border: 1px solid var(--accent);
  opacity: 0.25;
  pointer-events: none;
}

.card--new { --glow: rgba(255,255,255,0.1); --accent: rgba(255,255,255,0.4); }
.card--loading {
  --glow: rgba(110,168,254,0.1);
  gap: 0.75rem;
  padding: 2.5rem 2rem;
}

/* Orbe */
.card-orb {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, color-mix(in srgb, var(--accent) 60%, white), var(--accent));
  box-shadow: 0 0 32px var(--glow), 0 0 8px var(--glow);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  animation: pulse-orb 3s ease-in-out infinite;
}
.card-orb--empty {
  background: radial-gradient(circle at 35% 35%, rgba(255,255,255,0.2), rgba(255,255,255,0.06));
  box-shadow: 0 0 24px rgba(255,255,255,0.1);
}
@keyframes pulse-orb {
  0%, 100% { transform: scale(1);    box-shadow: 0 0 32px var(--glow); }
  50%       { transform: scale(1.06); box-shadow: 0 0 48px var(--glow); }
}

/* Contenu */
.card-body { display: flex; flex-direction: column; align-items: center; gap: 0.4rem; width: 100%; }
.card-label {
  font-size: 0.7rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.35);
  margin: 0;
}
.card-title {
  font-size: 1.4rem;
  font-weight: 800;
  color: #fff;
  margin: 0;
  line-height: 1.2;
}
.card-date {
  font-size: 0.75rem;
  color: rgba(255,255,255,0.3);
  margin: 0.25rem 0 0;
}
.card-desc {
  font-size: 0.85rem;
  color: rgba(255,255,255,0.45);
  margin: 0.25rem 0 0;
  line-height: 1.5;
  max-width: 300px;
}

/* Bouton card */
.card-btn {
  width: 100%;
  background: var(--accent);
  color: #0a0e1a;
  border: none;
  border-radius: 12px;
  padding: 0.875rem 1.5rem;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.2s, transform 0.15s;
}
.card-btn:hover  { opacity: 0.88; transform: translateY(-1px); }
.card-btn:disabled { opacity: 0.45; cursor: not-allowed; transform: none; }
.card-btn--new {
  background: #fff;
  color: #0a0e1a;
}

/* Spinner */
.card-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid rgba(255,255,255,0.1);
  border-top-color: #6ea8fe;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.card-loading-text { color: rgba(255,255,255,0.4); font-size: 0.85rem; margin: 0; }

/* Bouton non connecté */
.btn-primary {
  background: #fff;
  color: #0a0e1a;
  border: none;
  border-radius: 10px;
  padding: 0.875rem 2.5rem;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.2s, transform 0.15s;
}
.btn-primary:hover  { opacity: 0.9; transform: translateY(-1px); }

.game-error {
  color: #ff6b6b;
  font-size: 0.82rem;
  margin: 0;
}
</style>
