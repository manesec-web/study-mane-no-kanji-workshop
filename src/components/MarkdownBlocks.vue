<script setup>
import { computed } from 'vue'
import {
  Bookmark,
  BookOpen,
  Brain,
  Layers,
  Lightbulb,
  MessageSquareText,
  Sparkles,
  Table2,
  Volume2,
} from 'lucide-vue-next'
import InlineTokens from './InlineTokens.vue'
import SectionCard from './SectionCard.vue'
import {
  extractListReadingTypes,
  groupBlocksIntoSections,
  hasRubyTokens,
  listVariantForBlock,
  readingTypeTone,
} from '../study/markdown.js'

const props = defineProps({
  blocks: { type: Array, default: () => [] },
})

const SECTION_ICONS = {
  reading: Volume2,
  origin: BookOpen,
  vocab: MessageSquareText,
  memory: Brain,
  extra: Sparkles,
  summary: Lightbulb,
  table: Table2,
  scenes: Layers,
  default: Bookmark,
}

const LEGEND_LABELS = {
  on: '音讀',
  kun: '訓讀',
  special: '特殊／熟字訓',
}

const sections = computed(() => groupBlocksIntoSections(props.blocks))

function cellText(tokens) {
  return (tokens ?? []).map((t) => t.text ?? '').join('').trim()
}
</script>

<template>
  <div class="md-body">
    <template v-for="(section, sIdx) in sections" :key="sIdx">
      <component
        :is="section.heading ? SectionCard : 'div'"
        v-bind="
          section.heading
            ? { icon: SECTION_ICONS[section.iconKey] ?? Bookmark }
            : { class: 'md-loose' }
        "
      >
        <template v-if="section.heading" #title>
          <InlineTokens :tokens="section.heading.tokens" />
        </template>

        <div v-for="(sub, subIdx) in section.subsections" :key="subIdx" class="md-sub">
          <h3 v-if="sub.heading" class="sub-heading">
            <InlineTokens :tokens="sub.heading.tokens" />
          </h3>

          <template v-for="(block, bIdx) in sub.blocks" :key="bIdx">
            <h4 v-if="block.type === 'heading'" class="md-h4">
              <InlineTokens :tokens="block.tokens" />
            </h4>

            <p v-else-if="block.type === 'paragraph'" class="md-p">
              <InlineTokens :tokens="block.tokens" />
            </p>

            <template v-else-if="block.type === 'list'">
              <div
                v-if="extractListReadingTypes(block).length > 0"
                class="md-reading-legend"
                aria-label="讀音顏色說明"
              >
                <span
                  v-for="rType in extractListReadingTypes(block)"
                  :key="rType"
                  class="md-legend-badge"
                  :class="`md-legend-badge--${rType}`"
                >
                  {{ LEGEND_LABELS[rType] }}
                </span>
              </div>
              <component
                :is="listVariantForBlock(sub.title, block) === 'ordered' ? 'ol' : 'ul'"
                class="md-list"
                :class="`md-list--${listVariantForBlock(sub.title, block)}`"
              >
                <li v-for="(itemLines, itemIdx) in block.items" :key="itemIdx" class="md-li">
                  <span
                    v-for="(lineTokens, lineIdx) in itemLines"
                    :key="lineIdx"
                    :class="[
                      lineIdx === 0 ? 'md-li-main' : 'md-li-sub',
                      lineIdx === 0 && hasRubyTokens(lineTokens) ? 'md-li-main--ruby' : '',
                    ]"
                  >
                    <InlineTokens :tokens="lineTokens" />
                  </span>
                </li>
              </component>
            </template>

            <blockquote v-else-if="block.type === 'blockquote'" class="md-quote">
              <p v-for="(lineTokens, lineIdx) in block.lines" :key="lineIdx" class="md-quote-line">
                <InlineTokens :tokens="lineTokens" />
              </p>
            </blockquote>

            <div v-else-if="block.type === 'table'" class="md-table-wrap">
              <table class="md-table">
                <thead>
                  <tr>
                    <th v-for="(cell, cIdx) in block.headers" :key="cIdx">
                      <InlineTokens :tokens="cell" />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, rIdx) in block.rows" :key="rIdx">
                    <td v-for="(cell, cIdx) in row" :key="cIdx">
                      <span
                        v-if="cIdx === 0 && readingTypeTone(cellText(cell))"
                        class="md-reading-pill"
                        :class="`md-reading-pill--${readingTypeTone(cellText(cell))}`"
                      >
                        <InlineTokens :tokens="cell" />
                      </span>
                      <InlineTokens v-else :tokens="cell" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <span v-else-if="block.type === 'hr'" class="hrule md-hr" aria-hidden="true"></span>
          </template>
        </div>
      </component>
    </template>
  </div>
</template>

<style scoped>
.md-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.md-loose {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.md-sub {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.md-sub + .md-sub {
  border-top: 1px dashed var(--line);
  padding-top: 14px;
  margin-top: 4px;
}

.md-h4 {
  margin: 4px 0 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--ink-soft);
}

.md-p {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.7;
  color: var(--ink);
}

.md-list {
  margin: 0;
  padding-left: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.md-list--ordered {
  list-style: decimal;
  padding-left: 1.45em;
  gap: 6px;
}

.md-list--ordered .md-li::marker {
  color: var(--accent);
  font-weight: 700;
}

.md-list--unordered {
  gap: 8px;
}

.md-list--unordered .md-li {
  padding: 9px 12px;
  border-radius: 10px;
  background: var(--surface-strong);
}

.md-list--plain {
  gap: 10px;
}

.md-list--plain .md-li + .md-li {
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

.md-li {
  line-height: 1.65;
  color: var(--ink);
}

.md-li-main {
  display: block;
  font-size: 0.96rem;
}

.md-li-main--ruby {
  line-height: 2.2;
}

.md-reading-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.md-legend-badge {
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.45;
}

.md-legend-badge--on,
.md-reading-pill--on {
  color: var(--reading-on);
  background: var(--reading-on-bg);
  border-color: var(--reading-on-border);
}

.md-legend-badge--kun,
.md-reading-pill--kun {
  color: var(--reading-kun);
  background: var(--reading-kun-bg);
  border-color: var(--reading-kun-border);
}

.md-legend-badge--special,
.md-reading-pill--special {
  color: var(--reading-special);
  background: var(--reading-special-bg);
  border-color: var(--reading-special-border);
}

.md-reading-pill {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 6px;
  border: 1px solid var(--line);
  font-size: 0.76rem;
  font-weight: 700;
  white-space: nowrap;
}

.md-li-sub {
  display: block;
  margin-top: 2px;
  font-size: 0.85rem;
  color: var(--ink-soft);
}

.md-quote {
  margin: 4px 0 0;
  padding: 12px 14px;
  border: 1px solid var(--tone-amber-border);
  border-left: 3px solid var(--note);
  border-radius: 0 12px 12px 0;
  background: var(--tone-amber-bg);
}

.md-quote-line {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.65;
  color: var(--note);
}

.md-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
}

.md-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
  text-align: left;
}

.md-table th,
.md-table td {
  padding: 9px 11px;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
  line-height: 1.5;
}

.md-table th {
  font-weight: 700;
  color: var(--ink-soft);
  background: var(--surface-strong);
  white-space: nowrap;
}

.md-table tbody tr:last-child td {
  border-bottom: 0;
}

.md-hr {
  margin: 6px 0;
}
</style>
