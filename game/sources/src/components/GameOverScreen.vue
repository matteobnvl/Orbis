<script setup lang="ts">
import { EventBus } from '../game/EventBus';

const emit = defineEmits<{ close: [] }>();

function restart(): void {
    EventBus.emit('game:restart');
    emit('close');
}

function quit(): void {
    EventBus.emit('game:quit');
    emit('close');
}
</script>

<template>
  <div class="gameover-backdrop">
    <div class="gameover-panel">
      <div class="skull">☠</div>
      <h2 class="title">Vous êtes mort</h2>
      <p class="subtitle">Votre aventure s'arrête ici… pour l'instant.</p>
      <div class="actions">
        <button class="btn btn--restart" @click="restart">Reprendre la quête</button>
        <button class="btn btn--quit"    @click="quit">Quitter</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gameover-backdrop {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: fade-in 0.6s ease;
}
@keyframes fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}

.gameover-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 3rem 2.5rem;
  background: rgba(8, 6, 18, 0.92);
  border: 1px solid rgba(180, 40, 40, 0.4);
  border-radius: 20px;
  box-shadow: 0 0 60px rgba(180, 0, 0, 0.25), 0 8px 32px rgba(0,0,0,0.7);
  animation: panel-in 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes panel-in {
  from { transform: scale(0.88) translateY(20px); opacity: 0; }
  to   { transform: scale(1)    translateY(0);    opacity: 1; }
}

.skull {
  font-size: 3.5rem;
  line-height: 1;
  animation: pulse 2.5s ease-in-out infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1;    transform: scale(1); }
  50%       { opacity: 0.6; transform: scale(0.94); }
}

.title {
  margin: 0;
  font-size: 2rem;
  font-weight: 900;
  color: #e84444;
  letter-spacing: 0.04em;
}

.subtitle {
  margin: 0;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.4);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 0.5rem;
  width: 100%;
}

.btn {
  width: 100%;
  border: none;
  border-radius: 12px;
  padding: 0.85rem 1.5rem;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.2s, transform 0.15s;
}
.btn:hover { opacity: 0.88; transform: translateY(-1px); }

.btn--restart {
  background: #e84444;
  color: #fff;
}
.btn--quit {
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.18);
  color: rgba(255,255,255,0.6);
}
</style>
