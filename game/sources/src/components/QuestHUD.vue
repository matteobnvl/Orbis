<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { EventBus } from '../game/EventBus';
import type { GameStateData, Quest } from '../composables/useGameState';

const props = defineProps<{ gameState: GameStateData }>();

// Visible immédiatement si une quête est déjà active (partie continuée),
// masqué pendant les cinématiques, révélé à la fin de chaque cinématique.
const visible  = ref(!!props.gameState.currentQuestId);
const expanded = ref(true);

const currentQuest = computed<Quest | null>(() => {
  if (!props.gameState.currentQuestId) return null;
  return props.gameState.quests.find(q => q.id === props.gameState.currentQuestId) ?? null;
});

const chapterRoman: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };
const chapter = computed(() => chapterRoman[props.gameState.chapter] ?? String(props.gameState.chapter));

const CRYSTALS_NEEDED = 15;
const crystals        = computed(() => props.gameState.crystals ?? 0);
const showCrystals    = computed(() => props.gameState.currentQuestId === 'collect_crystals');

function onCinematicStart() { visible.value = false; }
function onCinematicEnd()   { visible.value = true; expanded.value = true; }

onMounted(() => {
  EventBus.on('cinematic:start', onCinematicStart);
  EventBus.on('cinematic:end',   onCinematicEnd);
});
onUnmounted(() => {
  EventBus.off('cinematic:start', onCinematicStart);
  EventBus.off('cinematic:end',   onCinematicEnd);
});
</script>

<template>
  <Transition name="ms-appear">
    <div v-if="visible && currentQuest" class="manuscript">

      <!-- Bouton parchemin replié (flottant en dehors) -->
      <button class="ms-seal-btn" @click="expanded = !expanded" :title="expanded ? 'Replier' : 'Ouvrir'">
        <span class="ms-seal">{{ expanded ? '🜲' : '📜' }}</span>
      </button>

      <Transition name="ms-unfurl">
        <div v-if="expanded" class="ms-parchment">

          <!-- Coin décoration haut-gauche -->
          <span class="corner tl">✦</span>
          <span class="corner tr">✦</span>

          <!-- En-tête -->
          <div class="ms-header">
            <span class="ornament">— ❧ —</span>
            <p class="ms-chapter">Chapitre {{ chapter }}</p>
            <span class="ornament">— ❧ —</span>
          </div>

          <!-- Règle -->
          <div class="ms-rule" />

          <!-- Titre avec lettrine automatique -->
          <h3 class="ms-title">{{ currentQuest.title }}</h3>

          <!-- Corps -->
          <p class="ms-body">{{ currentQuest.description }}</p>

          <!-- Progression cristaux (chapitre 2) -->
          <div v-if="showCrystals" class="ms-crystals">
            <div class="ms-crystals-label">
              <span class="crystal-icon">◈</span>
              Cristaux récoltés
              <span class="crystal-count">{{ crystals }} / {{ CRYSTALS_NEEDED }}</span>
            </div>
            <div class="ms-crystals-track">
              <div class="ms-crystals-fill" :style="{ width: `${Math.min(crystals / CRYSTALS_NEEDED * 100, 100)}%` }" />
            </div>
          </div>

          <!-- Pied -->
          <div class="ms-rule ms-rule--bottom" />
          <p class="ms-status">
            <span class="ms-dot" />
            Quête en cours
          </p>

          <!-- Coin décoration bas -->
          <span class="corner bl">✦</span>
          <span class="corner br">✦</span>

        </div>
      </Transition>
    </div>
  </Transition>
</template>

<style scoped>
/* ── Wrapper positionné ───────────────────────────────────────────── */
.manuscript {
  position: absolute;
  top: 22px;
  right: 22px;
  width: 248px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  pointer-events: auto;
  z-index: 10;
}

/* ── Bouton sceau ────────────────────────────────────────────────── */
.ms-seal-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 2px;
  line-height: 1;
}
.ms-seal {
  font-size: 1.15rem;
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.7));
  transition: transform 0.25s;
  display: block;
}
.ms-seal-btn:hover .ms-seal { transform: scale(1.15) rotate(-5deg); }

/* ── Parchemin ───────────────────────────────────────────────────── */
.ms-parchment {
  position: relative;
  width: 100%;
  padding: 18px 16px 14px;

  /* Texture parchmin : couches de radial-gradient + base chaude */
  background:
    radial-gradient(ellipse at 12% 18%, rgba(140, 85, 25, 0.18) 0%, transparent 42%),
    radial-gradient(ellipse at 88% 78%, rgba(120, 65, 15, 0.15) 0%, transparent 38%),
    radial-gradient(ellipse at 55% 10%, rgba(210,185,130, 0.13) 0%, transparent 32%),
    radial-gradient(ellipse at 30% 90%, rgba(100, 60, 20, 0.10) 0%, transparent 35%),
    linear-gradient(165deg, #eedcac 0%, #e5cc96 22%, #d8b97a 50%, #dfc48c 75%, #ecdcaa 100%);

  /* Cadre parchemin : double filet brun */
  border: 1px solid rgba(90, 45, 12, 0.55);
  box-shadow:
    0 0 0 3px rgba(200,165,95,0.35),
    0 0 0 4px rgba(90, 45, 12, 0.30),
    inset 0 0 28px rgba(100, 55, 15, 0.18),
    inset 0 0  6px rgba( 80, 40, 10, 0.10),
    0 8px 36px rgba(0, 0, 0, 0.65),
    0 3px 10px rgba(0, 0, 0, 0.45);

  /* Légère inclinaison pour effet artisanal */
  transform: rotate(-1deg);
  transform-origin: top right;
}

/* ── Coins décoratifs ────────────────────────────────────────────── */
.corner {
  position: absolute;
  font-size: 0.55rem;
  color: rgba(90,45,12,0.45);
  line-height: 1;
}
.tl { top:  5px; left:  6px; }
.tr { top:  5px; right: 6px; }
.bl { bottom: 5px; left:  6px; }
.br { bottom: 5px; right: 6px; }

/* ── En-tête ─────────────────────────────────────────────────────── */
.ms-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  margin-bottom: 6px;
}
.ornament {
  font-family: Georgia, serif;
  font-size: 0.6rem;
  color: rgba(90, 45, 12, 0.5);
  letter-spacing: 0.08em;
}
.ms-chapter {
  margin: 0;
  font-family: 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif;
  font-size: 0.62rem;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: rgba(70, 32, 8, 0.65);
}

/* ── Filet ───────────────────────────────────────────────────────── */
.ms-rule {
  height: 1px;
  background: linear-gradient(to right, transparent 0%, rgba(90,45,12,0.4) 20%, rgba(90,45,12,0.4) 80%, transparent 100%);
  margin: 4px 0 8px;
}
.ms-rule--bottom {
  margin: 8px 0 4px;
}

/* ── Titre ───────────────────────────────────────────────────────── */
.ms-title {
  margin: 0 0 8px;
  font-family: 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif;
  font-size: 0.92rem;
  font-weight: 700;
  font-style: italic;
  line-height: 1.3;
  color: #2a1205;
  text-align: center;
  /* Lettrine sur le premier caractère */
  &::first-letter {
    font-size: 1.6em;
    font-style: normal;
    float: left;
    line-height: 0.85;
    margin-right: 3px;
    color: #5a1e06;
  }
}

/* ── Corps ───────────────────────────────────────────────────────── */
.ms-body {
  margin: 0;
  font-family: 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif;
  font-size: 0.72rem;
  line-height: 1.65;
  color: rgba(42, 18, 5, 0.78);
  text-align: justify;
  hyphens: auto;
}

/* ── Cristaux ────────────────────────────────────────────────────── */
.ms-crystals {
  margin: 6px 0 2px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ms-crystals-label {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: Georgia, serif;
  font-size: 0.65rem;
  color: rgba(42, 18, 5, 0.72);
  font-style: italic;
}
.crystal-icon {
  color: #1a6e8a;
  font-style: normal;
  font-size: 0.75rem;
}
.crystal-count {
  margin-left: auto;
  font-weight: 700;
  font-style: normal;
  color: #1a6e8a;
  font-size: 0.68rem;
}
.ms-crystals-track {
  height: 5px;
  background: rgba(90, 45, 12, 0.18);
  border-radius: 3px;
  overflow: hidden;
  border: 1px solid rgba(90, 45, 12, 0.2);
}
.ms-crystals-fill {
  height: 100%;
  background: linear-gradient(to right, #44aacc, #88ddff);
  border-radius: 3px;
  transition: width 0.4s ease;
  box-shadow: 0 0 6px rgba(68, 170, 204, 0.6);
}

/* ── Statut ──────────────────────────────────────────────────────── */
.ms-status {
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: Georgia, serif;
  font-size: 0.62rem;
  letter-spacing: 0.14em;
  font-style: italic;
  color: rgba(60, 90, 30, 0.75);
}
.ms-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #5a8030;
  box-shadow: 0 0 5px rgba(80,120,40,0.6);
  animation: ink-pulse 2.8s ease-in-out infinite;
  flex-shrink: 0;
}
@keyframes ink-pulse {
  0%, 100% { opacity: 1; }
  50%       { opacity: 0.35; }
}

/* ── Transitions ─────────────────────────────────────────────────── */
.ms-appear-enter-active {
  transition: opacity 0.7s ease, transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}
.ms-appear-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease-in;
}
.ms-appear-enter-from, .ms-appear-leave-to {
  opacity: 0;
  transform: translateY(-12px) rotate(-1deg);
}

.ms-unfurl-enter-active { transition: opacity 0.4s ease 0.05s, max-height 0.4s ease; max-height: 400px; overflow: hidden; }
.ms-unfurl-leave-active { transition: opacity 0.2s ease, max-height 0.3s ease; overflow: hidden; }
.ms-unfurl-enter-from   { opacity: 0; max-height: 0; }
.ms-unfurl-leave-to     { opacity: 0; max-height: 0; }
</style>
