<script setup lang="ts">
import { EventBus } from '../game/EventBus';
import { Biome } from '../game/constants/biomes';

const emit = defineEmits<{ close: [] }>();

const worlds = [
    { biome: Biome.Nature, label: 'Nature',  icon: '🌿', color: '#2d5a27', accent: '#6ea8fe' },
    { biome: Biome.Ice,    label: 'Glace',   icon: '❄️', color: '#6a9ab8', accent: '#a0d8ff' },
    { biome: Biome.Water,  label: 'Eau',     icon: '🌊', color: '#1a4a6a', accent: '#00c8e8' },
    { biome: Biome.Fire,   label: 'Feu',     icon: '🔥', color: '#7a2800', accent: '#ff6600' },
];

function select (biome: Biome): void {
    EventBus.emit('biome-select', biome);
    emit('close');
}
</script>

<template>
  <div class="backdrop" @click.self="emit('close')">
    <div class="modal">
      <h2 class="modal-title">Choisir un monde</h2>
      <p class="modal-sub">Sélectionne un biome pour régénérer la carte.</p>

      <div class="grid">
        <button
          v-for="w in worlds"
          :key="w.biome"
          class="card"
          :style="{ '--bg': w.color, '--accent': w.accent }"
          @click="select(w.biome)"
        >
          <span class="card-icon">{{ w.icon }}</span>
          <span class="card-label">{{ w.label }}</span>
        </button>
      </div>

      <button class="btn-close" @click="emit('close')">Annuler</button>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal {
  background: #0e1525;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 20px;
  padding: 2.5rem 2rem;
  width: min(480px, 90vw);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
  box-shadow: 0 24px 64px rgba(0,0,0,0.6);
}

.modal-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 800;
  color: #fff;
  letter-spacing: -0.01em;
}

.modal-sub {
  margin: 0;
  font-size: 0.85rem;
  color: rgba(255,255,255,0.45);
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  width: 100%;
}

.card {
  background: var(--bg);
  border: 2px solid transparent;
  border-radius: 14px;
  padding: 1.75rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
  cursor: pointer;
  transition: border-color 0.2s, transform 0.15s, box-shadow 0.2s;
}

.card:hover {
  border-color: var(--accent);
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0,0,0,0.4);
}

.card-icon {
  font-size: 2rem;
  line-height: 1;
}

.card-label {
  font-size: 0.95rem;
  font-weight: 700;
  color: #fff;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.btn-close {
  margin-top: 0.25rem;
  background: transparent;
  border: 1px solid rgba(255,255,255,0.18);
  color: rgba(255,255,255,0.5);
  border-radius: 8px;
  padding: 0.5rem 1.5rem;
  font-size: 0.875rem;
  cursor: pointer;
  transition: border-color 0.2s, color 0.2s;
}

.btn-close:hover {
  border-color: rgba(255,255,255,0.4);
  color: rgba(255,255,255,0.8);
}
</style>
