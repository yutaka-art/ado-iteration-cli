# npm Trusted Publishing (OIDC) / 運用ガイド

対象: `yutaka-art/ado-iteration-cli`、npm `ado-iteration-cli`。初回 `v0.4.3` は **2026-12-01に手動公開済み**です。この設定は**次回以降**のバージョン用です。公開済みの `0.4.3` を再公開しないでください。

## 1. 安全設計

- 既存の `.github/workflows/ci.yml` は変更しません。
- `.github/workflows/publish.yml` は `workflow_dispatch` の**手動実行のみ**。push、PR、タグ作成、GitHub Release作成では起動しません。
- 公開権限を持たない事前検証ジョブで、タグ `vX.Y.Z`、指定バージョン `X.Y.Z`、`package.json` のバージョンが一致し、タグが `main` の履歴に含まれるか確認します。確認文字列 `PUBLISH` も必須です。成功した場合にのみ、Environmentで保護された公開ジョブへ進みます。
- GitHub Environment `npm-release` を参照します。事前にGitHubで保護ルールを設定してください。**Environmentを参照するだけでは承認必須にはなりません。**
- `id-token: write` により短命のOIDC資格情報を取得します。npmの長期トークンや `NPM_TOKEN` は使用しません。
- npmの実公開直前に `npm ci`、ビルド、型チェック、lint、76件の自動テスト、audit、パッケージ検証、インストールSmoke Testを行います。`prepublishOnly` の公開承認ガードもそのまま残します。

## 2. 最初に設定すること（公開操作なし）

### GitHub Environment

GitHub → repository **Settings → Environments → New environment** から `npm-release` を作成します。適用可能な場合は Required reviewers、Deployments branches and tags の許可対象を `v*` タグへ限定するルールを設定してください。単独メンテナーの場合は自己承認制限との相性に注意してください。

### npm Trusted Publisher

[npmパッケージ](https://www.npmjs.com/package/ado-iteration-cli) → Settings → Trusted Publisher → GitHub Actions で以下を入力します。

| npmの入力欄 | 値 |
|---|---|
| Organization or user | `yutaka-art` |
| Repository | `ado-iteration-cli` |
| Workflow filename | `publish.yml`（パスは含めない） |
| Environment name | `npm-release` |
| Allowed actions | **Allow npm publish** を有効化（直接公開を使う場合） |

**この設定は `publish.yml` がmainにマージされた後に行ってください。** 現在のnpmでは新規Trusted Publisherの許可アクションとして `npm stage publish` は標準で許可される一方、直接 `npm publish` をするには許可が必要です。初めてのOIDC公開で認証できたことを確認するまでは、既存の手動公開経路を不用意に無効化しないでください。

公式: https://docs.npmjs.com/trusted-publishers/

## 3. 次回のリリース手順（例: v0.4.4）

1. `main` を基にリリース作業用ブランチを作成し、`npm version patch --no-git-tag-version` で `package.json` とロックファイルのバージョンを更新。必要な機能・修正・Changelogを更新します。
2. `npm run check`、`npm audit`、`npm run pack:check`、`npm run smoke` を実行。コミット、PR、6ジョブのCI確認、mainへのマージを行います。
3. 更新されたmainで `git tag -a v0.4.4 -m "Release v0.4.4"`、`git push origin v0.4.4` を実行。タグがリリースしたいコミットを指すことを確認します。
4. **GitHub CLI**から、必ず `--ref v0.4.4` を指定してworkflow_dispatchを手動実行します（下記コマンド）。GitHub Web UIでは参照先としてタグを選べない場合があります。事前検証ジョブが成功するとEnvironment保護の承認へ進みます。
5. 全ステップ成功を確認し、`npm view ado-iteration-cli@0.4.4 version`、`npm view ado-iteration-cli dist-tags --json`、npmからのクリーンインストールを検証します。
6. 正式公開を確認後、GitHub Release `v0.4.4` を作成します。

**次回以降の公開用コマンド例**（上記準備が済み、v0.4.4を本当に公開する時だけ実行）：

```powershell
gh workflow run publish.yml --repo yutaka-art/ado-iteration-cli --ref v0.4.4 -f version=0.4.4 -f confirmation=PUBLISH
```

既存の `v0.4.3` に対して実行しないでください。公開済みのname/versionを再公開できません。

**注意:** GitHub APIやCLIでタグを指定した初回手動実行が拒否される環境では、ワークフローがmainに存在することを確認した上で、最初は `--ref main -f version=0.4.3 -f confirmation=CHECK` で**公開しない事前検証（失敗が正常）**を一度実行してください。この場合はpreflightだけが失敗し、publishジョブは動きません。その後、次バージョンのタグを指定します。

## 4. 注意点と障害切り分け

- **`npm publish` 時に401/403**: npm Trusted Publisherのworkflow名、Environment名、**Allow npm publish**、OIDC権限、Node/npmバージョンを確認します。`npm whoami` はOIDC成功判定には使えません。
- **Environment承認画面が出ない**: GitHub側のRequired reviewersが設定されていない可能性があります。`environment: npm-release` だけでは保護されません。
- **tagが一致しない**: 実行時に `--ref vX.Y.Z` を指定してください。`main` から起動すると安全ガードで失敗します。
- **パッケージの版が一致しない**: タグを付ける前にpackage.jsonとpackage-lock.jsonの更新・PRマージを完了してください。
- **ステージング運用**: より厳密な人手承認が必要になった場合は、別途 `npm stage publish` とnpm側Approveを使う設計へ切り替えてください。本ワークフローは確認済みタグの**直接公開**を選択しています。
- **Provenance**: GitHub-hosted runnerのOIDC公開ではnpmが来歴情報を自動生成します。npmのパッケージページで公開後に確認してください。

参考: [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) · [GitHub Actions 手動実行](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) · [GitHub Environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
