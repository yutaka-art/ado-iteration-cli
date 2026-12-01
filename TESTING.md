# v0.4.2 — Windows PowerShell 7 最終ローカル検証

v0.4.1 で脆弱性0件・68テスト成功を確認済みです。v0.4.2 は Windows `DEP0190` 警告の原因となった検証スクリプトのみを修正しました。

```powershell
# 解凍した v0.4.2 のルートで実行
npm install   # 正規の package-lock.json を生成・更新
npm audit
npm run check
npm run pack:check
npm run smoke
npm install -g .
ado-iteration --version
```

期待：npm audit 0 vulnerabilities / 72 tests passed / `pack:check` と `smoke` が DEP0190 警告なしで成功 / v0.4.2。

**注意**：このZIPには環境依存の `node_modules` と `package-lock.json` は含まれません。npmに接続できるローカル環境で生成した `package-lock.json` をコミットし、GitHub Actions の `npm ci` を動作させてください。

`DEP0190` が残った場合、`node --trace-deprecation scripts/check-package.mjs` の直接実行では `npm_execpath` が未設定になるため、**npm run コマンド経由**で起動してください。原因の追跡には次を使用できます。

```powershell
$env:NODE_OPTIONS = '--trace-deprecation'
npm run pack:check
npm run smoke
Remove-Item Env:NODE_OPTIONS
```

Azure DevOpsの既存Iterationは削除する必要はありません。前回のTeam割り当ては `--what-if` のみが確認済みなので、公開前に `Assigned` → `AlreadyAssigned` の実環境検証を残します。

## v0.4.2 表示バージョン修正版の検証

旧v0.4.2の `--version` は誤って `0.4.1` を表示していました。修正版はインストール済みパッケージの `package.json` に従います。

```powershell
npm install
npm run check
npm run pack:check
npm run smoke
npm install -g .
ado-iteration --version  # 0.4.2
ado-iteration --help     # ヘッダーにも 0.4.2
npm audit
```

期待：72+1=73 件のテスト成功、パッケージ／スモークテスト成功、npm audit 0 件。
GitHub Actions を動かす前に生成された `package-lock.json` をコミットします。
