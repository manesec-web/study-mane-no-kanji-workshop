<script setup>
defineProps({
  bottomGap: { type: String, default: 'default' },
})
</script>

<template>
  <footer
    class="sticky-footer"
    :class="{ 'sticky-footer--primary': bottomGap === 'primary' }"
  >
    <slot />
  </footer>
</template>

<style scoped>
.sticky-footer {
  position: sticky;
  bottom: 0;
  z-index: 2;
  display: flex;
  gap: 12px;
  margin-top: auto;
  padding: 28px 0 max(10px, env(safe-area-inset-bottom));
  background: linear-gradient(
    to top,
    var(--column) 0,
    var(--column) calc(100% - 28px),
    transparent 100%
  );
}

.sticky-footer--primary {
  padding-bottom: max(20px, env(safe-area-inset-bottom));
}
</style>
