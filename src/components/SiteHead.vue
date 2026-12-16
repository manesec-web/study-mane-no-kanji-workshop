<script setup>
import { APP_CONFIG } from '../config/app.js'

defineProps({
  title: { type: String, default: APP_CONFIG.title },
  subtitle: { type: String, default: APP_CONFIG.subtitle },
  lede: { type: String, default: APP_CONFIG.lede },
})
</script>

<template>
  <header class="site-head">
    <h1 class="site-title">{{ title }}</h1>
    <div class="site-subtitle-row">
      <p class="site-subtitle">{{ subtitle }}</p>
      <slot name="aside" />
    </div>
    <p v-if="lede" class="site-lede">{{ lede }}</p>
  </header>
</template>

<style scoped>
.site-head {
  text-align: center;
}

.site-title {
  margin: 0;
  font-size: clamp(1.9rem, 7.4vw, 2.6rem);
  font-weight: 700;
  letter-spacing: 0.02em;
}

.site-subtitle-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  margin-top: 10px;
}

.site-subtitle {
  grid-column: 2;
  margin: 0;
  font-size: clamp(1.05rem, 4.2vw, 1.35rem);
  font-weight: 600;
  letter-spacing: 0.16em;
  color: var(--accent);
}

.site-lede {
  margin: 10px 0 0;
  font-size: 0.85rem;
  letter-spacing: 0.08em;
  color: var(--ink-soft);
}
</style>
