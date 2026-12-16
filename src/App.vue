<script setup>
import { computed, inject } from 'vue'
import LoadingView from './views/LoadingView.vue'
import HomeView from './views/HomeView.vue'
import LearnView from './views/LearnView.vue'
import KanjiView from './views/KanjiView.vue'
import PracticeView from './views/PracticeView.vue'
import PageScrollBar from './components/PageScrollBar.vue'

const store = inject('store')

const views = {
  loading: LoadingView,
  home: HomeView,
  learn: LearnView,
  kanji: KanjiView,
  practice: PracticeView,
}

const current = computed(() => views[store.session.screen] ?? null)
</script>

<template>
  <div class="app-shell">
    <main class="column">
      <transition name="screen" mode="out-in">
        <component :is="current" v-if="current" :key="store.session.screen" />
        <section v-else class="placeholder">
          <p>{{ store.session.screen }}</p>
        </section>
      </transition>
    </main>
    <PageScrollBar />
  </div>
</template>
