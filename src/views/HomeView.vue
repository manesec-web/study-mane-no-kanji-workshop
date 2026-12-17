<script setup>
import { inject, ref } from 'vue'
import { Grip, X } from 'lucide-vue-next'
import { APP_CONFIG } from '../config/app.js'
import { isInIframe } from '../ui/iframe.js'
import SiteHead from '../components/SiteHead.vue'
import ThemeToggle from '../components/ThemeToggle.vue'
import BuildFooter from '../components/BuildFooter.vue'
import AboutSheet from '../components/AboutSheet.vue'

const store = inject('store')
const sheetOpen = ref(false)
const inIframe = isInIframe()

function openScreen(screen) {
  store.send('nav.go', { screen })
}
</script>

<template>
  <section class="home">
    <a
      class="icon-button home-portal"
      :href="APP_CONFIG.portalUrl"
      :aria-label="APP_CONFIG.portalLabel"
      :title="APP_CONFIG.portalLabel"
    >
      <X v-if="inIframe" :size="22" aria-hidden="true" />
      <Grip v-else :size="22" aria-hidden="true" />
    </a>

    <div class="home-head">
      <SiteHead>
        <template #aside>
          <span class="home-theme">
            <ThemeToggle />
          </span>
        </template>
      </SiteHead>
    </div>

    <div class="home-actions">
      <button class="button primary home-button" type="button" @click="openScreen('learn')">
        學習
      </button>
      <button class="button primary home-button" type="button" @click="openScreen('practice')">
        練習
      </button>
    </div>

    <BuildFooter feedback @open="sheetOpen = true" />
    <AboutSheet :open="sheetOpen" @close="sheetOpen = false" />
  </section>
</template>

<style scoped>
.home {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: calc(100dvh - 64px);
  padding-bottom: max(8px, env(safe-area-inset-bottom));
  gap: 32px;
}

.home-portal {
  position: absolute;
  top: 0;
  right: 0;
}

.home-head {
  margin-top: max(48px, 8vh);
}

.home-theme {
  display: inline-flex;
  grid-column: 3;
  justify-self: start;
  margin-left: 8px;
}

.home-actions {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.home-button {
  min-height: 60px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.14em;
}

@media (max-width: 550px) {
  .home {
    min-height: calc(100dvh - 20px);
  }
}
</style>
