<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import PhaserGame from './PhaserGame.vue';
import AuthModal from './components/AuthModal.vue';
import WorldSelectModal from './components/WorldSelectModal.vue';
import { useAuth } from './composables/useAuth';
import { EventBus } from './game/EventBus';

const { user, logout } = useAuth();
const showModal       = ref(false);
const playing         = ref(false);
const showWorldSelect = ref(false);

function onPortalEnter (): void {
    showWorldSelect.value = true;
}

function closeWorldSelect (): void {
    showWorldSelect.value = false;
    EventBus.emit('portal-leave');
}

onMounted(()   => EventBus.on('portal-enter', onPortalEnter));
onUnmounted(() => EventBus.off('portal-enter', onPortalEnter));
</script>

<template>
  <div class="layout">
    <PhaserGame v-if="playing" />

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

        <div v-if="user" class="hero-actions">
          <p class="welcome">Bienvenue, {{ user.username ?? user.email }} 👋</p>
          <button class="btn-primary" @click="playing = true">Jouer</button>
        </div>
        <div v-else class="hero-actions">
          <button class="btn-primary" @click="showModal = true">Commencer</button>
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

.overlay {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  pointer-events: none;
}

/* Tous les éléments interactifs récupèrent le pointer-events */
.overlay * {
  pointer-events: auto;
}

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

.user-info {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.user-email {
  color: rgba(255,255,255,0.6);
  font-size: 0.875rem;
}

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
  gap: 0.75rem;
}

.welcome {
  color: rgba(255,255,255,0.6);
  font-size: 0.9rem;
  margin: 0;
}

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
.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}
</style>
