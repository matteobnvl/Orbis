<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { EventBus } from './game/EventBus';
import StartGame from './game/main';

const scene = ref();
const game = ref();

function blurFocus () {
  (document.activeElement as HTMLElement | null)?.blur();
}

function onVolumeChange (vol: number) {
  if (game.value && game.value.sound) {
    game.value.sound.volume = vol;
  }
}

onMounted(() => {
  game.value = StartGame('game-container');

  EventBus.on('current-scene-ready', (scene_instance: Phaser.Scene) => {
    scene.value = scene_instance;
  });
  EventBus.on('game:volume', onVolumeChange);
});

onUnmounted(() => {
  EventBus.off('game:volume', onVolumeChange);
  if (game.value) {
    game.value.destroy(true);
    game.value = null;
  }
});

defineExpose({ scene, game });
</script>

<template>
  <div id="game-container" @pointerdown="blurFocus" />
</template>

<style scoped>
#game-container {
  position: absolute;
  inset: 0;
}

#game-container :deep(canvas) {
  width: 100% !important;
  height: 100% !important;
  image-rendering: pixelated;     /* Chrome / Safari */
  image-rendering: crisp-edges;   /* Firefox          */
}
</style>
