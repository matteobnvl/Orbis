<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { EventBus } from '../game/EventBus';

const open        = ref(false);
const volumeMusic = ref(40); // 0-100
const volumeSFX   = ref(40); // 0-100

// ── Audio HTML5 ──────────────────────────────────────────────────────────────
// On gère la BGM ici plutôt que dans Phaser pour contourner la politique
// d'autoplay des navigateurs de façon fiable.
const audio = new Audio('/assets/sounds/Ballerina.mp3');
audio.loop   = true;
audio.volume = volumeMusic.value / 100;

let started = false;

function startAudio () {
  if (started) return;
  started = true;
  audio.play().catch(() => {
    // Si le navigateur bloque encore, on retente au prochain clic
    started = false;
  });
}

// Surveille les changements de volume en temps réel
watch(volumeMusic, (v) => { 
  audio.volume = v / 100; 
});
watch(volumeSFX, (v) => { 
  EventBus.emit('game:volume', v / 100);
});

// ── Panel ───────────────────────────────────────────────────────────────────
function toggle () { open.value = !open.value; }

function onQuit () {
  audio.pause();
  audio.currentTime = 0;
  open.value = false;
  EventBus.emit('game:quit');
}

function onKeydown (e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false;
  startAudio();
}

function onPointerdown () { startAudio(); }

onMounted(() => {
  // Premier clic ou touche → lance la musique
  window.addEventListener('pointerdown', onPointerdown, { capture: true });
  window.addEventListener('keydown',     onKeydown,     { capture: true });
  // Tente immédiatement (ça marche si le contexte est déjà autorisé)
  startAudio();
  EventBus.emit('game:volume', volumeSFX.value / 100);
});

onUnmounted(() => {
  window.removeEventListener('pointerdown', onPointerdown, { capture: true });
  window.removeEventListener('keydown',     onKeydown,     { capture: true });
  audio.pause();
});
</script>

<template>
  <div class="settings-wrap">

    <!-- Bouton roue crantée -->
    <button class="gear-btn" :class="{ active: open }" @click="toggle" title="Paramètres (Échap pour fermer)">
      <svg class="gear-icon" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 15.5A3.5 3.5 0 0 1 8.5 12 3.5 3.5 0 0 1 12 8.5a3.5 3.5 0 0 1 3.5 3.5 3.5 3.5 0 0 1-3.5 3.5m7.43-2.92c.04-.36.07-.72.07-1.08s-.03-.73-.07-1.08l2.32-1.82c.21-.16.27-.46.13-.7l-2.2-3.81c-.14-.24-.42-.33-.67-.24l-2.73 1.1c-.57-.44-1.18-.8-1.86-1.07l-.41-2.91A.54.54 0 0 0 14 2h-4c-.27 0-.5.19-.54.45l-.41 2.91c-.68.27-1.29.63-1.86 1.07L4.46 5.34c-.25-.09-.53 0-.67.24L1.59 9.39c-.14.24-.08.54.13.7l2.32 1.82C4.03 12.27 4 12.63 4 13s.03.73.07 1.08L1.72 15.9c-.21.16-.27.46-.13.7l2.2 3.81c.14.24.42.33.67.24l2.73-1.1c.57.44 1.18.8 1.86 1.07l.41 2.91c.04.26.27.45.54.45h4c.27 0 .5-.19.54-.45l.41-2.91c.68-.27 1.29-.63 1.86-1.07l2.73 1.1c.25.09.53 0 .67-.24l2.2-3.81c.14-.24.08-.54-.13-.7l-2.32-1.82z"/>
      </svg>
    </button>

    <!-- Panel -->
    <Transition name="panel">
      <div v-if="open" class="panel">
        <p class="panel-title">Paramètres</p>

        <div class="setting-row">
          <label class="setting-label">
            <span>🎵</span>
            <span>Musique</span>
          </label>
          <div class="slider-wrap">
            <input
              type="range"
              min="0"
              max="100"
              v-model.number="volumeMusic"
              class="slider"
              :style="{ '--pct': volumeMusic }"
            />
            <span class="slider-val">{{ volumeMusic }}%</span>
          </div>
        </div>

        <div class="setting-row">
          <label class="setting-label">
            <span>🔊</span>
            <span>Sons (SFX)</span>
          </label>
          <div class="slider-wrap">
            <input
              type="range"
              min="0"
              max="100"
              v-model.number="volumeSFX"
              class="slider"
              :style="{ '--pct': volumeSFX }"
            />
            <span class="slider-val">{{ volumeSFX }}%</span>
          </div>
        </div>

        <div class="panel-sep" />

        <button class="quit-btn" @click="onQuit">
          Quitter la partie
        </button>
      </div>
    </Transition>

  </div>
</template>

<style scoped>
.settings-wrap {
  position: absolute;
  top: 20px;
  left: 20px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  pointer-events: auto;
  z-index: 10;
}

/* ── Bouton engrenage ── */
.gear-btn {
  width: 36px;
  height: 36px;
  background: rgba(10, 14, 26, 0.72);
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 50%;
  color: rgba(255,255,255,0.6);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
  backdrop-filter: blur(8px);
  padding: 0;
}
.gear-btn:hover,
.gear-btn.active {
  background: rgba(110, 168, 254, 0.2);
  border-color: rgba(110, 168, 254, 0.5);
  color: #6ea8fe;
}
.gear-icon {
  width: 18px;
  height: 18px;
  transition: transform 0.5s ease;
}
.gear-btn:hover .gear-icon,
.gear-btn.active .gear-icon {
  transform: rotate(60deg);
}

/* ── Panel ── */
.panel {
  background: rgba(10, 14, 26, 0.88);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 14px;
  padding: 16px;
  width: 220px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  backdrop-filter: blur(16px);
  box-shadow: 0 8px 32px rgba(0,0,0,0.6);
}
.panel-title {
  margin: 0;
  font-size: 0.72rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.35);
  text-align: center;
}

/* ── Ligne de réglage ── */
.setting-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.setting-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  color: rgba(255,255,255,0.7);
}
.slider-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}
.slider {
  flex: 1;
  -webkit-appearance: none;
  appearance: none;
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(
    to right,
    #6ea8fe calc(var(--pct, 40) * 1%),
    rgba(255,255,255,0.15) calc(var(--pct, 40) * 1%)
  );
  outline: none;
  cursor: pointer;
}
.slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #6ea8fe;
  cursor: pointer;
  box-shadow: 0 0 6px rgba(110,168,254,0.6);
}
.slider::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #6ea8fe;
  cursor: pointer;
  border: none;
  box-shadow: 0 0 6px rgba(110,168,254,0.6);
}
.slider-val {
  font-size: 0.75rem;
  color: rgba(255,255,255,0.45);
  min-width: 34px;
  text-align: right;
}

.panel-sep {
  height: 1px;
  background: rgba(255,255,255,0.08);
}

/* ── Bouton quitter ── */
.quit-btn {
  width: 100%;
  background: rgba(255, 80, 80, 0.12);
  border: 1px solid rgba(255, 80, 80, 0.3);
  border-radius: 8px;
  color: #ff6b6b;
  font-size: 0.82rem;
  font-weight: 600;
  padding: 8px;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
}
.quit-btn:hover {
  background: rgba(255, 80, 80, 0.22);
  border-color: rgba(255, 80, 80, 0.55);
}

/* ── Transition ── */
.panel-enter-active { transition: opacity 0.18s ease, transform 0.18s ease; }
.panel-leave-active { transition: opacity 0.14s ease, transform 0.14s ease; }
.panel-enter-from, .panel-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.97);
}
</style>
