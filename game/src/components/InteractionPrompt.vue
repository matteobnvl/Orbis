<script setup lang="ts">
defineProps<{
    label: string;   // ex: "Aller chez le druide"
    key?:  string;   // touche affichée, défaut "E"
}>();
</script>

<template>
  <div class="prompt-wrapper">
    <div class="prompt">
      <span class="key">{{ key ?? 'E' }}</span>
      <span class="label">{{ label }}</span>
    </div>
  </div>
</template>

<style scoped>
.prompt-wrapper {
  position: fixed;
  bottom: 5rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  pointer-events: none;
  animation: fadeIn 0.2s ease;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateX(-50%) translateY(6px); }
  to   { opacity: 1; transform: translateX(-50%) translateY(0);   }
}

.prompt {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: rgba(8, 12, 28, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 10px;
  padding: 0.55rem 1.1rem;
  backdrop-filter: blur(6px);
  box-shadow: 0 4px 24px rgba(0,0,0,0.5);
}

.key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.6rem;
  height: 1.6rem;
  background: rgba(255,255,255,0.12);
  border: 1px solid rgba(255,255,255,0.35);
  border-bottom-width: 3px;
  border-radius: 5px;
  color: #fff;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  flex-shrink: 0;
}

.label {
  color: rgba(255,255,255,0.85);
  font-size: 0.875rem;
  white-space: nowrap;
}
</style>
