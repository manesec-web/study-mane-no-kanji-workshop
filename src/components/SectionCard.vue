<script setup>
defineProps({
  title: { type: String, default: '' },
  icon: { type: [Object, Function], default: null },
  ariaLabel: { type: String, default: '' },
})
</script>

<template>
  <section class="section-card" :aria-label="ariaLabel || title || undefined">
    <header v-if="title || $slots.title" class="section-card-head">
      <div class="section-card-lead">
        <span v-if="icon" class="section-card-icon" aria-hidden="true">
          <component :is="icon" :size="15" :stroke-width="2.2" />
        </span>
        <h2 class="section-card-title">
          <slot name="title">{{ title }}</slot>
        </h2>
      </div>
      <slot name="aside" />
    </header>
    <div class="section-card-body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.section-card {
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow-card);
  overflow: clip;
}

.section-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 11px 14px;
  background: var(--card-head-bg);
  border-bottom: 1px solid var(--card-head-border);
}

.section-card-lead {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.section-card-icon {
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  border-radius: 8px;
  background: var(--accent);
  color: var(--accent-ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.section-card-title {
  margin: 0;
  font-size: 1.04rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  line-height: 1.35;
  color: var(--card-head-ink);
}

.section-card-body {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
