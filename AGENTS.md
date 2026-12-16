# AGENTS.md — 開發與協作契約

本專案 **マネの漢字工坊**（`study-mane-no-kanji-workshop`）基於 `template-phone-study-ui` 架構規範建立。

## 核心開發鐵則

1. **薄視圖原則（Thin Views）**：`.vue` 檔案只包含 `<template>`、極簡狀態綁定與 `<style scoped>`。所有解析、篩選、排序與網址處理邏輯抽離至 `src/study/`、`src/ui/` 或 `src/commands/` 的純 `.js` 模組。
2. **單一命令通道（Single Command Dispatch）**：所有使用者可見的操作透過 `store.send(id, params)`（底層呼叫 `registry.dispatch`）執行。
3. **錯誤信封不拋例外**：命令回傳 `{ ok: true, result }` 或 `{ ok: false, error: { code, message, details? } }`，主動拒絕請拋出 `CommandError`。
4. **零字面色碼原則**：`src/styles/app.css` 是全專案唯一允許出現 `#hex`、`rgb()`、`rgba()`、`hsl()`、`hsla()` 的地方，`src/styles/color-literal.test.js` 會在每次 `npm test` 自動驗證。
5. **禁止 `overflow-x: hidden` 破壞吸頂**：根節點與殼層使用 `overflow-x: clip`，確保 `.bar--sticky` 與 `StickyFooter` 正常吸頂。
6. **完成驗證**：每次修改後必須執行 `npm test` 與 `npm run build` 並確認全數通過。

## 畫面清單（5 個畫面）

| Screen ID | Vue 檔案 | 用途 |
|---|---|---|
| `loading` | `src/views/LoadingView.vue` | 啟動載入、深紅色品牌圖示、弧形 Spinner 與失敗重試 |
| `home` | `src/views/HomeView.vue` | 三行標頭、主題切換鈕、【學習】【練習】入口與頁尾 |
| `learn` | `src/views/LearnView.vue` | 漢字分類目錄與即時搜尋篩選 |
| `kanji` | `src/views/KanjiView.vue` | 單一漢字獨立頁面，顯示音訓讀、部首畫數、Markdown 筆記與前後切換 |
| `practice` | `src/views/PracticeView.vue` | 練習空白頁面（籌備中） |

## 命令總覽

| Command ID | 所在模組 | 職責 |
|---|---|---|
| `app.boot` | `src/commands/boot.js` | 非同步載入編譯後的漢字索引並完成排序初始化 |
| `nav.go` | `src/commands/nav.js` | 切換 `session.screen` |
| `theme.toggle` | `src/commands/theme.js` | 切換淺／深色主題並寫入儲存 |
| `learn.update` | `src/commands/kanji.js` | 更新學習目錄分類篩選、搜尋狀態與分批顯示數量 |
| `kanji.open` / `kanji.prev` / `kanji.next` | `src/commands/kanji.js` | 開啟指定漢字獨立頁面（按需載入分塊內文）與前後漢字切換 |
| `link.copy` | `src/commands/link.js` | 複製含 `?kanji=<id>` 的分享連結 |

## 儲存鍵與深層連結

- 主題儲存鍵：`study-mane-no-kanji-workshop-theme`（`localStorage`）
- 深層連結參數：`?kanji=<id>`（例如 `?kanji=nichi`）
