<script setup>
defineProps({
  tokens: { type: Array, default: () => [] },
})
</script>

<template>
  <template v-for="(token, idx) in tokens" :key="idx">
    <ruby v-if="token.type === 'ruby'" class="md-ruby">
      {{ token.text }}<rp>(</rp><rt class="md-rt">{{ token.reading }}</rt><rp>)</rp>
    </ruby>
    <mark
      v-else-if="token.type === 'mark'"
      class="md-hit"
      :class="token.readingType ? `md-hit--${token.readingType}` : ''"
    >
      <InlineTokens v-if="token.children" :tokens="token.children" />
      <template v-else>{{ token.text }}</template>
    </mark>
    <strong v-else-if="token.type === 'strong'" class="md-strong">{{ token.text }}</strong>
    <code v-else-if="token.type === 'code'" class="md-code">{{ token.text }}</code>
    <em v-else-if="token.type === 'em'">{{ token.text }}</em>
    <template v-else>{{ token.text }}</template>
  </template>
</template>

<style scoped>
.md-ruby {
  ruby-align: center;
}

.md-rt {
  font-size: 0.56em;
  font-weight: 500;
  color: var(--ink-soft);
  letter-spacing: 0.02em;
  line-height: 1;
}

.md-hit {
  background: var(--accent-tint);
  color: var(--accent);
  font-weight: 700;
  padding: 1px 4px;
  margin: 0 1px;
  border-radius: 5px;
}

.md-hit--on,
.md-hit--kun,
.md-hit--special {
  background: transparent;
  padding: 0;
  margin: 0;
  border-radius: 0;
  box-shadow: none;
}

.md-hit--on {
  color: var(--reading-on);
}

.md-hit--kun {
  color: var(--reading-kun);
}

.md-hit--special {
  color: var(--reading-special);
}

.md-hit--on :deep(.md-rt) {
  color: var(--reading-on);
}

.md-hit--kun :deep(.md-rt) {
  color: var(--reading-kun);
}

.md-hit--special :deep(.md-rt) {
  color: var(--reading-special);
}

.md-strong {
  font-weight: 700;
  color: var(--ink);
}

.md-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.86em;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--surface-strong);
  color: var(--highlight);
}
</style>
