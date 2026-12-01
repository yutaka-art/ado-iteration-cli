# Azure DevOps Iteration Generator CLI

**v0.4.3 · 公開プレビュー版 · Azure DevOps Services**

Azure Boards の Iteration Path（Sprint）をまとめて計画・作成する TypeScript / Node.js 製 CLI です。Scrum、Basic、Agile、CMMI の各プロセスで使われる Iteration Path を対象とし、日・週・月・年単位の期間計算、既存Iterationの再利用、必要に応じたTeamへの割り当てに対応しています。

> **公開状況（2026-12-01）：** v0.4.3 をGitHubとnpmで公開しました。npmの`latest`は`0.4.3`です。公開済みパッケージのインストールとオフラインの`plan`実行を検証済みです。[npm](https://www.npmjs.com/package/ado-iteration-cli) · [GitHub Release v0.4.3](https://github.com/yutaka-art/ado-iteration-cli/releases/tag/v0.4.3)

[English quick start](#english-quick-start) · [検証記録](docs/VALIDATION.md) · [公開・保守手順](docs/PUBLISHING.md) · [テスト手順](TESTING.md)

## 主な機能

- `plan`：Azure DevOpsへの接続や認証なしで、Iterationの名前・開始日・終了日を出力
- `create --what-if`：既存Iterationを照会して作成・Team割り当ての予定を表示（**書き込みなし**）
- `create`：Iterationを作成し、同名・同一期間なら既存のものを再利用
- `--team`：必要に応じて指定TeamのSprintsへIterationを割り当て
- `--start-date`、`--unit`、`--every`、`--count`、`--align`：期間を柔軟に指定
- `--parent-path`：既存の親Iteration Path配下に作成
- `--json`：CI/CD向けの機械可読な結果出力

## 前提条件

- Node.js **22以降**（Windows / Linux / macOS）。開発・テストではNode.js 22と24を利用
- Azure DevOps **Services** のOrganization / Project。`create` では必要なIteration設定権限、`--team` ではTeam設定権限が必要
- `plan` 以外ではMicrosoft Entra IDトークン、PAT、またはAzure CLIでのログインが必要

## インストール

Node.js 22以降がインストールされた環境で、公開済みパッケージをインストールします。

```powershell
npm install -g ado-iteration-cli
ado-iteration --version   # 0.4.3
```

ソースコードから開発・検証する場合は、リポジトリのルートで次を実行します。

```powershell
npm ci
npm run check
node .\dist\cli.js --version
```

グローバルインストールを避ける場合は `node .\dist\cli.js` を `ado-iteration` の代わりに使えます。生成済みの `dist/` を同梱しているため、CLIを利用するだけならTypeScriptのコンパイルは不要です。

## 使い方

### 1. 2週間単位・月曜日開始の予定表

```powershell
ado-iteration plan `
  --start-date 2027-01-04 `
  --unit week `
  --every 2 `
  --count 6
```

```text
name               startDate   finishDate
-----------------  ----------  ----------
Sprint 2027-01-04  2027-01-04  2027-01-17
Sprint 2027-01-18  2027-01-18  2027-01-31
Sprint 2027-02-01  2027-02-01  2027-02-14
Sprint 2027-02-15  2027-02-15  2027-02-28
Sprint 2027-03-01  2027-03-01  2027-03-14
Sprint 2027-03-15  2027-03-15  2027-03-28
```

### 2. Azure DevOpsへ反映する前に確認

Azure CLIで対象のAzure DevOps Organizationにアクセスできるアカウントを使ってログインします。

```powershell
az login --allow-no-subscriptions

ado-iteration create `
  --org example-org `
  --project example-project `
  --team "example Team" `
  --start-date 2027-01-04 `
  --unit week `
  --every 2 `
  --count 6 `
  --what-if
```

`example-org`、`example-project`、`example Team` は実際の値に置き換えてください。`--what-if` は認証してサーバーを読み取りますが、Iterationの作成もTeam割り当ても行いません。

### 3. 実際に作成・割り当て

上記のプレビューを確認してから、同じコマンドの `--what-if` だけを取り除きます。

- 初回：新規のIterationは `Created`、新規のTeam割り当ては `Assigned`
- 再実行：同名・同一期間は `Existing`、割り当て済みは `AlreadyAssigned`
- `--team` 省略時の `teamStatus` は `NotRequested`

**重要：** `create` はAzure DevOpsに実際に書き込みます。最初は検証用Projectを使用し、`--what-if` で事前確認してください。

### 4. その他の期間指定

```powershell
# 暦月（各月の1日〜末日）を3件
ado-iteration plan --start-date 2027-01-15 --unit month --every 1 --align calendar --count 3 --prefix Month

# 1日単位・7件・JSON形式
ado-iteration plan --start-date 2027-02-01 --unit day --every 1 --count 7 --json

# 暦年（1月1日〜12月31日）を2件
ado-iteration plan --start-date 2027-04-01 --unit year --align calendar --count 2 --prefix Year

# 水曜日を指定して、次の月曜から3週間単位で4件
ado-iteration plan --start-date 2027-01-06 --unit week --every 3 --align next-monday --count 4

# 既存の親Iteration Path配下（親ノードは自動作成しない）
ado-iteration create --org example-org --project example-project --parent-path '2027\Q1' --start-date 2027-01-04 --count 3 --what-if
```

## 主要オプション

| 引数 | 内容 | 既定値 |
|---|---|---|
| `plan` / `create` | 予定計算 / Azure DevOpsへの操作 | 必須 |
| `--org`, `--project` | OrganizationとProject | `create`で必須 |
| `--team` | TeamへのIteration割り当て | なし |
| `--parent-path` | 既存の親Iteration相対Path | ルート |
| `--start-date YYYY-MM-DD` | 開始日を正確に指定 | 省略時はローカル実行日 |
| `--from-date YYYY-MM-DD` | PowerShell版互換の基準日 | なし |
| `--unit` | `day`, `week`, `month`, `year` | `week` |
| `--every N` | 1期間あたりの単位数 | 週なら2、それ以外は1 |
| `--count N` | 作成するIteration件数（1〜100） | 6 |
| `--align` | `none`, `next-monday`, `calendar` | 指定条件による |
| `--prefix` | Iteration名の接頭辞 | `Sprint` |
| `--sprint-length-days` | 旧PowerShell版互換、7の倍数 | なし |
| `--what-if` | 読み取りのみ。POSTしない | false |
| `--format table\|json`, `--json` | 出力形式 | table |
| `--no-az-cli` | Azure CLIの自動トークン取得を無効化 | false |

- `--start-date` 指定時の `--align` 既定値は `none` です（指定日を動かさない）。
- `--align next-monday` は週単位のみで、指定日以降の最初の月曜日に合わせます。
- `--align calendar` は週の月曜・月初・年初へ戻すため、指定日より過去の開始日になる場合があります。
- 終了日は**次の期間の開始日前日（両端含む）**です。月末と閏年による日付ずれを考慮しています。
- `--from-date` と `--start-date` は併用不可、`--sprint-length-days` と `--unit` / `--every` は併用不可です。

## 認証

`create` の認証優先順位は次のとおりです。

1. `AZDO_BEARER_TOKEN`（Entra ID Bearer Token）
2. `SYSTEM_ACCESSTOKEN`（Azure Pipelines）
3. `AZDO_PAT`（PATをBasic認証に使用）
4. Azure CLIのログイン状態からAzure DevOps向けトークンを取得

Windowsではv0.4.3以降、`az.cmd` を固定コマンドとして呼び出す互換処理を実装しています。認証情報の値をコマンドライン引数、Git、公開Issueに掲載しないでください。

Azure CLIで自動認証できない場合の一時的な回避策：

```powershell
$env:AZDO_BEARER_TOKEN = az account get-access-token `
  --resource 499b84ac-1321-427f-aa17-267ca6975798 `
  --query accessToken -o tsv

# このPowerShellセッションでの確認終了後
Remove-Item Env:AZDO_BEARER_TOKEN
```

## 設計上の制限・注意

- Iteration名は `${prefix} YYYY-MM-DD` 形式です。
- 同名の既存Iterationは、開始日・終了日が完全一致する場合だけ再利用します。日付不一致・未設定では上書きせず停止します。
- 期間重複検証は**同一親Path直下の兄弟Iteration**が対象です。他階層・他Teamには及びません。
- 複数IterationのREST API操作はトランザクションではなく、途中失敗時に一部が作成済みになることがあります。再実行時は既存のものを再利用します。
- 並列実行に対する競合制御はありません。同じProject / 親Pathへの同時実行を避けてください。
- Azure DevOps Server（オンプレミス版）は未検証です。

## 開発・検証

```powershell
npm ci
npm run check       # build / typecheck / lint / 76 tests
npm audit
npm run pack:check
npm run smoke
```

v0.4.3の自動テスト76件はWindows上で成功し、GitHub ActionsのNode 22/24 × Windows/macOS/Ubuntuの6ジョブも成功しました。`smoke` のCI実行はUbuntu / Node 24のみで、他環境のジョブでは意図的にスキップしています。実環境でのIteration作成・Team割り当て・再実行も確認済みです。詳細は [docs/VALIDATION.md](docs/VALIDATION.md) を参照してください。

## English quick start

**v0.4.3 is publicly available** on [npm](https://www.npmjs.com/package/ado-iteration-cli) and [GitHub Releases](https://github.com/yutaka-art/ado-iteration-cli/releases/tag/v0.4.3).

```bash
npm install -g ado-iteration-cli
ado-iteration --version
ado-iteration plan --start-date 2027-01-04 --unit week --every 2 --count 6
az login --allow-no-subscriptions
ado-iteration create --org example-org --project example-project --start-date 2027-01-04 --unit week --every 2 --count 6 --what-if
# Remove --what-if only after verifying the plan and the target project.
```

The CLI supports Azure DevOps Services Iteration Path creation and optional Team assignment. Repeated runs reuse matching nodes and assignments. `--what-if` reads existing nodes but does not write. Production builds have no runtime npm dependencies. See the [release and maintenance guide](docs/PUBLISHING.md) for future releases.

## ライセンス・資料

MIT License（[LICENSE](LICENSE)）。著作権表示は `Copyright (c) 2026 Contributors` です。コードを再利用・投稿する際は、原著作物や所属組織の権利・公開方針に引き続き注意してください。

- [CHANGELOG](CHANGELOG.md)
- [CONTRIBUTING](CONTRIBUTING.md)
- [SECURITY](SECURITY.md)
- [TESTING](TESTING.md)
- [検証記録](docs/VALIDATION.md)
- [公開・保守手順](docs/PUBLISHING.md)
- [Azure DevOps Classification Nodes API](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/classification-nodes/create-or-update?view=azure-devops-rest-7.1)
- [Azure DevOps Team Iterations API](https://learn.microsoft.com/en-us/rest/api/azure/devops/work/iterations/post-team-iteration?view=azure-devops-rest-7.1)
- [Microsoft Entra ID認証](https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra?view=azure-devops)
