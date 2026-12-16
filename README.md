# 鈞鈞抹茶帳🍵

記錄抹茶道具、沖泡紀錄與統計的 PWA。資料存在自己的 GitHub 私人 repo，手機、電腦自動同步；離線時先存在這台裝置，連線後再同步。

網址：https://s900116-arch.github.io/matcha-book/

## 檔案

| 檔案 | 用途 |
|---|---|
| `index.html` | 網頁本體（紀錄、茶櫃、歷史、統計、指南） |
| `pricelist-table.html` | 抹茶價目表（8 家，表格＋簡介） |
| `pricelist.html` | 抹茶比較表（搜尋、篩選、每克比價） |
| `hojicha.html` | 焙茶價目表 |
| `mytea.html` | 我的抹茶價目表（手上有的茶，依等級排序） |
| `CHANGELOG-變更紀錄.md`、`FEATURES-功能總覽.md` | 變更紀錄、功能總覽 |
| `manifest.webmanifest`、`sw.js` | PWA：加到主畫面、離線使用 |
| `icons/` | App 圖示與 favicon |
| `img/` | 道具、茶罐、沖泡照片（網路差時改用程式插畫） |


## 雲端同步（GitHub）

資料存在你自己的 GitHub 私人 repo，不需要 Google 帳號，手機、電腦填同一組設定就會自動同步。

1. 建立私人 repo：到 https://github.com/new ，名稱填 `matcha-data`，選 **Private**，勾選 **Add a README file**，按 Create repository。
2. 建立權杖：GitHub 右上角頭像 → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token。
   - Token name：`鈞鈞抹茶帳`
   - Expiration：自訂（建議 1 年，到期再換）
   - Repository access：**Only select repositories** → 選 `matcha-data`
   - Permissions → Repository permissions → **Contents：Read and write**
   - 產生後複製 `github_pat_…` 開頭的權杖（只會顯示一次）
3. 打開網頁 → 頁首「GitHub 同步」→ repo 填 `s900116-arch/matcha-data`、貼上權杖 → 連線並同步。
   - 先在資料最完整的那台裝置設定，再設定其他裝置。
   - 每台裝置只要設定一次；權杖只存在那台裝置的瀏覽器裡。

雲端內容：`data.json`（茶櫃、紀錄、常用配方）與 `photos/`（紀錄照片）。多台裝置同時修改會依每筆的修改時間自動合併。

## 加到 iPhone 主畫面

用 Safari 打開網址 → 分享 → 加入主畫面，會顯示抹茶碗圖示，像 App 一樣全螢幕開啟。

## 更新

修改後推到 `main` 分支，GitHub Pages 約 1 分鐘後更新。若手機一直看到舊版，把 `sw.js` 裡的 `CACHE` 版本號加 1 再推送。

## 參考資料

- [丸久小山園價目表（台幣換算）](丸久小山園價目表.md)

## 改版紀錄

每次更新內容見 [CHANGELOG-變更紀錄.md](CHANGELOG-變更紀錄.md)，功能總覽見 [FEATURES-功能總覽.md](FEATURES-功能總覽.md)，網頁頁尾也可點「改版紀錄」查看。
