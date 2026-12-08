# 我的抹茶道具帳

記錄抹茶道具、沖泡紀錄與統計的 PWA。Google 登入後資料存在 Firebase Firestore，手機、電腦同步；沒登入或離線時資料先存在這台裝置。

網址：https://s900116-arch.github.io/matcha-book/

## 檔案

| 檔案 | 用途 |
|---|---|
| `index.html` | 網頁本體（紀錄、茶櫃、歷史、統計、指南） |
| `firebase.js` | Google 登入與 Firestore 介接 |
| `firebase-config.js` | Firebase 專案設定（要自己貼上） |
| `firestore.rules` | 資料庫權限：每人只能讀寫自己的資料 |
| `manifest.webmanifest`、`sw.js` | PWA：加到主畫面、離線使用 |
| `icons/` | App 圖示與 favicon |
| `img/` | 道具照片（網路差時改用程式插畫） |

## Firebase 設定（第一次，約 10 分鐘）

1. 到 https://console.firebase.google.com 建立專案，例如 `matcha-book`（Google Analytics 可關閉）。
2. **新增網頁應用程式**：專案總覽 → `</>` 圖示 → 暱稱填 `matcha-book` → 不用勾 Firebase Hosting → 註冊。
3. 複製畫面上的 `firebaseConfig`，貼到 `firebase-config.js` 取代 `PASTE_...` 那幾行。
4. **開啟 Google 登入**：Authentication → 開始使用 → 登入方式 → Google → 啟用 → 選支援信箱 → 儲存。
5. **加入授權網域**：Authentication → 設定 → 授權網域 → 新增 `s900116-arch.github.io`。
6. **建立資料庫**：Firestore Database → 建立資料庫 → 位置選 `asia-east1`（台灣）→ 以「正式版模式」啟動。
7. **貼上權限規則**：Firestore → 規則 → 把 `firestore.rules` 的內容整段貼上 → 發布。

完成後重新整理網頁，按頁首的「Google 登入」即可。

> `firebaseConfig` 裡的 apiKey 是公開識別碼，不是密碼，放在公開 repo 沒問題；資料安全由第 7 步的規則保護。

## 從 Claude 版搬資料

1. 在 Claude 版：茶櫃 → 最下方「進階：備份／還原」→ 複製備份。
2. 在這個網站先用 Google 登入。
3. 茶櫃 → 「進階：備份／還原」→ 查看／還原備份 → 把剛才複製的內容整段貼上 → 用這份資料還原。

## 加到 iPhone 主畫面

用 Safari 打開網址 → 分享 → 加入主畫面，會顯示抹茶碗圖示，像 App 一樣全螢幕開啟。

## 更新

修改後推到 `main` 分支，GitHub Pages 約 1 分鐘後更新。若手機一直看到舊版，把 `sw.js` 裡的 `CACHE` 版本號加 1 再推送。

## 改版紀錄

每次更新內容見 [CHANGELOG-變更紀錄.md](CHANGELOG-變更紀錄.md)，功能總覽見 [FEATURES-功能總覽.md](FEATURES-功能總覽.md)，網頁頁尾也可點「改版紀錄」查看。
