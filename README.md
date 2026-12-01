> v0.4.2: Windowsのnpm検証スクリプトにおける`DEP0190`警告を解消する変更です。新規コードの実環境動作確認は今後実施します。

# Azure DevOps Iteration Generator CLI (v0.4.2 preview)

[日本語 / Japanese](#日本語--quick-start) · [English quick start](#english-quick-start)

An npm-installable, dependency-free **runtime** CLI written in TypeScript for planning and safely creating Azure DevOps Services Iteration Paths (Scrum, Basic, Agile, CMMI). Supports daily, weekly, monthly and yearly schedules with configurable start date, interval, count and date alignment.

> **v0.4.2 release candidate (dependency upgrade not yet verified online): local npm package only. NOT published to the npm registry and Validated against a live Azure DevOps environment for Iteration creation and idempotent re-runs. Team assignment has been previewed but not yet executed.** The PowerShell v0.2.2 predecessor has also been user-validated (32/32 Pester tests). Run `--what-if` before the first `create`.

## v0.4.2: 公開前のセキュリティアップデート

v0.4.0の監査で、実行時依存0件・開発時依存8件（Critical 1、Moderate 7）が報告されました。v0.4.2では開発ツールをESLint 10、typescript-eslint 8.74へ更新しました。`cross-spawn`などの間接依存の修正は、オンライン環境で `npm install` と `npm audit fix`（`--force`なし）を行って確認してください。詳細は [TESTING.md](TESTING.md)。

**この配布ZIPにロックファイルは含まれません。** CIは`npm ci`を使用するため、公開前に正規の`package-lock.json`を生成・コミットする必要があります。外部レジストリに接続できない作成環境では、更新後のESLint実行と監査は未検証です。

## 日本語 / Quick start

### 1. 前提

- Node.js 22以上（Windows / macOS / Linux）
- Azure DevOps ServicesのOrganizationとProject。`create`にはIteration Pathの作成権限が必要
- `plan` はログイン不要。`create` は環境変数による認証、または `az login` が必要

ZIPを展開したディレクトリで次を実行します。**npmレジストリへの公開前でもローカルインストール可能**です。

```powershell
node --version
npm test                  # Node.js 標準のテストランナー。npm install は不要
npm install -g .          # ローカルディレクトリからCLIをグローバル登録
ado-iteration --version
```

`npm install -g .` が実行できない環境では、`node .\dist\cli.js` をコマンドの代わりに使用できます。実行用の `dist` はZIPに同梱されています。**利用するだけなら TypeScript コンパイラも npm install も不要**です。

### 2. 認証なしで日付だけ確認（オフライン）

```powershell
ado-iteration plan `
  --start-date 2027-01-04 `
  --unit week `
  --every 2 `
  --count 6
```

期待結果の一部：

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

### 3. Azure DevOps接続（作成しない確認）

`example-org / example-project` は説明用の名前です。実際のOrganization / Projectに置き換えてください。

```powershell
az login --tenant '<your-tenant-id>'

ado-iteration create `
  --org example-org `
  --project example-project `
  --start-date 2027-01-04 `
  --unit week `
  --every 2 `
  --count 6 `
  --what-if
```

期待結果：対象の6件が既に存在する場合は `Existing / NotRequested` と表示され、**書き込みHTTPリクエストは発生しません**。

### 4. 同一条件で再実行（冪等性テスト）

```powershell
ado-iteration create `
  --org example-org `
  --project example-project `
  --start-date 2027-01-04 `
  --unit week `
  --every 2 `
  --count 6
```

事前に6件を作成済みの場合の期待結果：6件とも `Existing`。既存の日付を変更せず、重複POSTもしません。

**新しいIterationを追加する場合は検証用Projectを使用し、最初に必ず `--what-if` を実行**してください。

### 5. その他の例

```powershell
# 暦月（各月の1日～末日）を3件、JSON出力で確認
ado-iteration plan --start-date 2027-01-15 --unit month --every 1 --align calendar --count 3 --prefix Month --json

# 1日区切りで7件
ado-iteration plan --start-date 2027-02-01 --unit day --every 1 --count 7

# 1月1日～12月31日の暦年単位
ado-iteration plan --start-date 2027-04-01 --unit year --every 1 --align calendar --count 2 --prefix Year

# 指定日以降の最初の月曜日から3週間単位
ado-iteration plan --start-date 2027-01-06 --unit week --every 3 --align next-monday --count 4

# チーム割当もプレビュー（チーム名は実在するものに変更）
ado-iteration create --org example-org --project example-project --team 'example Team' --start-date 2027-01-04 --unit week --every 2 --count 6 --what-if

# 既存の親Iteration配下へ作成（親の自動作成はしない）
ado-iteration create --org example-org --project example-project --parent-path '2027\Q1' --start-date 2027-01-04 --count 3 --what-if
```

### 認証について

`create` の認証優先順位：

1. `AZDO_BEARER_TOKEN`（Entra ID Bearer token）
2. `SYSTEM_ACCESSTOKEN`（Azure Pipelines）
3. `AZDO_PAT`（Basic認証）
4. 上記がない場合、`az account get-access-token --resource 499b84ac-1321-427f-aa17-267ca6975798 --query accessToken -o tsv` を **シェル経由でなく**実行（Azure CLIのログインが必要）

環境変数での認証例：

```powershell
$env:AZDO_BEARER_TOKEN = az account get-access-token `
  --resource 499b84ac-1321-427f-aa17-267ca6975798 `
  --query accessToken -o tsv
# 実行後は必要に応じて削除
Remove-Item Env:AZDO_BEARER_TOKEN
```

意図せずAzure CLI認証を使用しないようにする場合は `--no-az-cli` を指定してください。トークンはCLI引数・Gitリポジトリに書かないでください。Microsoftは通常、PATよりEntra IDトークンの利用を推奨しています。

### パラメータとデフォルト

| 引数 | 内容 | 既定 |
|---|---|---|
| `plan` / `create` | オフライン日付計算 / API操作 | 必須 |
| `--org`, `--project` | 対象Organization / Project | `create`では必須 |
| `--start-date` | yyyy-MM-dd、開始日を正確に固定 | ローカル実行日 |
| `--unit` | `day`, `week`, `month`, `year` | `week` |
| `--every` | 一期間の単位数（1～120） | weekなら2、他は1 |
| `--count` | 作成件数（1～100） | 6 |
| `--align` | `none`, `next-monday`, `calendar` | `--start-date`ありなら`none`、なしでweekなら`next-monday` |
| `--prefix` | 生成名の接頭辞 | `Sprint` |
| `--team` | Teamへの割当（任意） | なし |
| `--parent-path` | 既存の親Iteration相対Path | ルート |
| `--what-if` | サーバーを照会、変更は行わない | false |
| `--format json` または `--json` | JSON出力 | 表形式 |
| `--from-date` | 旧PowerShell互換、週単位なら次の月曜がデフォルト | なし |
| `--sprint-length-days` | 旧PowerShell互換、7の倍数、7～840 | なし |
| `--no-az-cli` | Azure CLI自動認証を行わない | false |

- `--start-date` を指定した場合、`--align` を指定しなければ開始日は変更されません。
- `--align next-monday` は週単位だけ、指定日**以降**最初の月曜へ合わせます。
- `--align calendar` は、週ならその週の月曜、月ならその月の1日、年ならその年の1月1日に合わせます。**指定日より過去になることもあります。**
- 終了日は**次期間の開始日の前日（両端含む）**です。月・年単位の計算は元のアンカー日からの計算で、31日/2月29日の月末ずれを防ぎます。
- Iteration名は必ず `${prefix} YYYY-MM-DD` 形式です。
- `--start-date` と `--from-date` は併用不可、`--sprint-length-days` と `--unit` / `--every` は併用不可です。

### Status と TeamStatus

| Status | 意味 |
|---|---|
| `Created` | 新規作成した |
| `Existing` | 既存Iterationを再利用した |
| `Planned` | `--what-if` により作成しなかった |

| TeamStatus | 意味 |
|---|---|
| `NotRequested` | Team指定なし |
| `Assigned` | Teamへ新規割り当て |
| `AlreadyAssigned` | 既に割り当て済み |
| `Planned` | `--what-if` により割り当てしなかった |

### 設計上の重要事項と制限

- **同名かつ日付同一ならExisting、同名で日付不一致・未設定ならエラーで停止**。既存の日付を上書きしません。
- 別名の既存**直下の兄弟Iteration**と期間が重複した場合も、事前にエラーで停止します（**子孫・他の親Path・他Teamは判定外**）。
- 事前検証はすべての生成予定についてPOSTの前に行います。ただし**別プロセスとの同時実行競合**は防げません。
- Azure DevOps REST APIの複数POSTは**非トランザクション**です。途中で失敗した場合、既に作成したIterationは残ります。再実行で再利用できます。
- `plan` は完全オフライン、`create --what-if` はAPIのGETを実行します（認証が必要）。
- 対応はAzure DevOps **Services** REST API 7.1。Azure DevOps Serverは未検証です。
- 親Iterationは自動作成しません。設定権限のないTeamへの割当も失敗します。
- ローカル実行日を採用する仕様のため、CIでは `--start-date` の明示を推奨します。

## English quick start

```bash
node --version                 # >=22
npm test                       # tests work without dependencies because dist/ is committed
npm install -g .               # install CLI from this local directory (not from npm registry)
ado-iteration plan --start-date 2027-01-04 --unit week --every 2 --count 6
az login                       # sign in to the correct Azure DevOps tenant
ado-iteration create --org my-org --project my-project --start-date 2027-01-04 --count 6 --what-if
# Remove --what-if only when the preview is correct.
```

There is no public npm distribution yet. The scoped package name (`ado-iteration-cli`) is **a placeholder** and must be replaced with the maintainer's owned scope before publishing. Runtime uses only Node 22 built-ins (`fetch`, `child_process`, `node:test`); development compilation uses TypeScript and `@types/node`.

## Development / references

```bash
npm install         # install devDependencies, generate package-lock.json
npm run check       # compile, typecheck, ESLint, tests (requires online npm install)
npm test            # run Node test suite (offline; 73 cases)
npm run pack:check  # inspect contents before publishing
npm run smoke       # install and execute packed npm module offline
```

Project structure:

```text
src/dates.ts        # pure deterministic date planning, validation
src/api.ts          # Azure DevOps REST client + Entra/PAT credential resolution
src/core.ts         # preflight + idempotent execution and Team assignment
src/cli.ts          # CLI parser / output
dist/               # compiled and included in distributed npm package
tests/              # unit, mocked REST, CLI integration tests
legacy/powershell/  # validated v0.2.2 implementation and tests/ containing 32 Pester regression tests
```

Links:
- [Classification Nodes — Get](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/classification-nodes/get?view=azure-devops-rest-7.1)
- [Classification Nodes — Create Or Update](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/classification-nodes/create-or-update?view=azure-devops-rest-7.1)
- [Team Iterations — List](https://learn.microsoft.com/en-us/rest/api/azure/devops/work/iterations/list?view=azure-devops-rest-7.1)
- [Team Iterations — Post Team Iteration](https://learn.microsoft.com/en-us/rest/api/azure/devops/work/iterations/post-team-iteration?view=azure-devops-rest-7.1)
- [Azure DevOps with Microsoft Entra ID](https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra?view=azure-devops)
- [Azure DevOps tokens with Azure CLI](https://learn.microsoft.com/en-us/azure/devops/cli/entra-tokens?view=azure-devops)

### OSS license

MIT (provisional copyright line: "Contributors"). Review your actual project ownership, intended public package scope, README and license attribution before publishing. Do not upload production access tokens, private project names or customer data to the public repository.

## v0.4 OSS development checks / OSS公開準備

```powershell
# インターネット接続可能な開発環境で実行
npm install
npm run check
npm run pack:check
npm run smoke
```

GitHub Actions CI: `.github/workflows/ci.yml` (Ubuntu/Windows/macOS; Node 22/24).

**公開前に必ず確認:** npm名とGitHubリポジトリURL、ライセンス、会社のOSS公開ポリシー、`package-lock.json`、Team割り当ての実機検証。CIはまだGitHub上で実行しておらず、npm publishもしていません。

- [Validation status](docs/VALIDATION.md)
- [Publishing checklist](docs/PUBLISHING.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

