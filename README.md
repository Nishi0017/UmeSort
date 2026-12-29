# UmeSort

## 開発

Node.js 24 と npm を使用します。

```sh
npm ci
npm test
npm run dev
npm run build
```

`dist/` が公開対象です。配布 ZIP は `dist/` の中身をアーカイブ直下に置きます。操作と比較検証の手順は [HANDOFF.md](HANDOFF.md) を参照してください。

## GitHub Pages への公開

1. GitHub のリポジトリで **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に設定します。
2. ゲームのソース、`package.json`、`package-lock.json`、テスト、Vite 設定を含む開発ファイル一式と、このワークフローを `main` に反映します。
3. **Actions → Deploy to GitHub Pages** で実行結果を確認します。公開後の URL は [https://nishi0017.github.io/UmeSort/](https://nishi0017.github.io/UmeSort/) です。

以降は `main` に push するたびに、Node.js 24 で `npm ci`、`npm test`、`npm run build` を実行し、成功したビルドの `dist/` を公開します。手動で更新する場合は **Actions → Deploy to GitHub Pages → Run workflow** で `main` を選びます。

Vite の `base: './'` により、リポジトリ配下でもアセットを読み込めます。

## BGM・効果音

`src/audio.ts` の楽曲と効果音は UmeSort 用に作成したオリジナルで、Web Audio API で合成します。外部の楽曲・録音・音源素材は使用していません。ゲームの公開にあたり音源の利用料や第三者へのクレジット表記は不要です。

## SNSでの共有

共有先は https://nishi0017.github.io/UmeSort/ です。公開先を変更した場合は `index.html` の canonical、og:url、og:image、twitter:image も更新してください。Xの投稿文には canonical のURLを使います。カード画像は `public/umesort.png` です。
