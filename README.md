# 麻雀 点数・順位計算 PWA

ビルド不要・依存ライブラリなしの静的PWA。

公開URL: https://dkt-nocryne.github.io/mahjong-calc/

## 機能
- 点数計算：牌の絵をタップして手牌を作る（ポン・チー・明槓・暗槓対応、最後に選んだ牌が和了牌）→ 役・符・翻を自動判定して点数を表示。リーチ・一発・ドラ・本場・自風/場風などを指定可。切り上げ満貫・ダブル役満の切替あり
- 順位計算：4人の持ち点（百点単位）→ 順位とウマ・オカ込みスコア。1人空欄なら自動補完、合計チェック付き
- 設定・入力は端末に保存。オフライン動作（Service Worker）

## ファイル
- `logic.js` 点数・順位の計算（DOM非依存）
- `hand.js` 手牌の面子分解・役判定・符計算（DOM非依存）
- `tiles.js` 牌の絵柄（SVG）
- `app.js` 画面制御 / `style.css` / `index.html`
- `sw.js` オフラインキャッシュ（ファイル更新時は `VERSION` を上げる）
- `manifest.webmanifest` / `icons/`

## 開発
```bash
npm test        # ロジックのユニットテスト
npm run serve   # http://localhost:8080
```

## 公開
GitHub Pages（main ブランチのルート）で配信。HTTPS の静的ホスティングならどこでも動く。
スマホで開き「ホーム画面に追加」でアプリとして使える。
