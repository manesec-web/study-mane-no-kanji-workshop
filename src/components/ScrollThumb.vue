<script setup>
import { LIST_SCROLLBAR } from '../ui/scrollbar.js'

defineProps({
  visible: { type: Boolean, default: false },
  dragging: { type: Boolean, default: false },
  length: { type: Number, default: 0 },
  offset: { type: Number, default: 0 },
})
const emit = defineEmits(['drag-start', 'drag-move', 'drag-end'])
</script>

<template>
  <span
    v-if="length > 0"
    class="list-thumb"
    :class="{ 'list-thumb--on': visible, 'list-thumb--dragging': dragging }"
    :style="{
      right: `${LIST_SCROLLBAR.inset}px`,
      height: `${length}px`,
      transform: `translateY(${offset}px)`,
    }"
    aria-hidden="true"
    @pointerdown="emit('drag-start', $event)"
    @pointermove="emit('drag-move', $event)"
    @pointerup="emit('drag-end', $event)"
    @pointercancel="emit('drag-end', $event)"
    @lostpointercapture="emit('drag-end', $event)"
  ></span>
</template>

<style scoped>
.list-thumb {
  position: absolute;
  top: 0;
  width: 4px;
  border-radius: 999px;
  background: var(--thumb);
  box-shadow: inset 0 0 0 0.5px var(--thumb-edge);
  pointer-events: none;
  opacity: 0;
  user-select: none;
  touch-action: none;
  transition: opacity 160ms ease;
}

.list-thumb::before {
  content: '';
  position: absolute;
  inset: -6px -8px;
}

.list-thumb--on {
  opacity: 1;
}

@media (hover: hover) and (pointer: fine) {
  .list-thumb--on {
    pointer-events: auto;
    cursor: grab;
  }

  .list-thumb--dragging {
    cursor: grabbing;
  }
}

@media (prefers-reduced-motion: reduce) {
  .list-thumb {
    transition: none;
  }
}
</style>
