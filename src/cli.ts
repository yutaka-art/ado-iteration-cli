#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {buildPlan, type Alignment, type PlanInput, type Unit} from './dates.js';
import {AzureDevOpsApi, getAuthorization, validateParentPath} from './api.js';
import {executeIterations} from './core.js';

const {version: VERSION} = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {version: string};

const HELP = `Azure DevOps Iteration Generator CLI ${VERSION} (preview)

Usage:
  ado-iteration plan [options]                  Generate dates without Azure DevOps access
  ado-iteration create --org ORG --project PROJ [options]
                                                Remote preflight and creation
  ado-iteration create --org ORG --project PROJ [options] --what-if
                                                Remote preflight; no writes

Options:
  --org NAME                 Azure DevOps organization (required for create)
  --project NAME             Azure DevOps project (required for create)
  --team NAME                Optionally assign Iterations to the team
  --parent-path PATH         Existing parent path relative to Iterations, e.g. 2027\\Q1
  --start-date YYYY-MM-DD    Exact start (default: today; does not auto-align)
  --from-date YYYY-MM-DD     Legacy reference date; next Monday default for weeks
  --unit day|week|month|year (default: week)
  --every N                  Interval length (default: 2 weeks, else 1)
  --count N                  Number of Iterations (default: 6, max: 100)
  --align none|next-monday|calendar
                             With --start-date, default is none
  --prefix TEXT              Name prefix (default: Sprint)
  --sprint-length-days N     Legacy weekly interval in days; do not combine with unit/every
  --what-if                  Read existing Iterations; never POST (create only)
  --no-az-cli                Disable automatic 'az account get-access-token' fallback
  --format table|json        Output format (default: table)
  --json                     Alias for --format json
  --help                     Show help
  --version                  Show version

Authentication (create only; first available wins):
  AZDO_BEARER_TOKEN -> SYSTEM_ACCESSTOKEN -> AZDO_PAT -> Azure CLI (az login)
`;

type CliOptions = {
  command: 'plan' | 'create';
  org?: string;
  project?: string;
  team?: string;
  parentPath?: string;
  plan: PlanInput;
  whatIf: boolean;
  useAzureCli: boolean;
  format: 'table' | 'json';
};

const valueKeys = new Set([
  'org', 'project', 'team', 'parent-path', 'start-date', 'from-date',
  'unit', 'every', 'count', 'align', 'prefix', 'sprint-length-days', 'format'
]);
const boolKeys = new Set(['what-if', 'json', 'no-az-cli']);
function positiveNumber(value: string, flag: string): number {
  if (!/^[0-9]+$/.test(value)) throw new Error(`${flag} must be a positive integer.`);
  return Number(value);
}
function parseOptions(args: string[]): CliOptions | 'help' | 'version' {
  if (!args.length || args.includes('--help') || args.includes('-h')) return 'help';
  if (args.includes('--version') || args.includes('-v')) return 'version';
  const [rawCommand, ...rest] = args;
  if (rawCommand !== 'plan' && rawCommand !== 'create') throw new Error(`Unknown command '${rawCommand}'. Use plan or create.`);
  const flags = new Map<string, string>();
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i]!;
    if (!token.startsWith('--')) throw new Error(`Unexpected argument '${token}'.`);
    const eq = token.indexOf('=');
    const key = token.slice(2, eq === -1 ? undefined : eq);
    if (!valueKeys.has(key) && !boolKeys.has(key)) throw new Error(`Unknown option --${key}.`);
    if (flags.has(key)) throw new Error(`Option --${key} was specified more than once.`);
    let value: string;
    if (boolKeys.has(key)) {
      if (eq !== -1) throw new Error(`Option --${key} does not accept a value.`);
      value = 'true';
    } else if (eq !== -1) {
      value = token.slice(eq + 1);
    } else {
      value = rest[++i] ?? '';
      if (value.startsWith('--')) throw new Error(`Missing value for --${key}.`);
    }
    if (!value.trim()) throw new Error(`Empty value for --${key}.`);
    flags.set(key, value);
  }
  if (rawCommand === 'plan' && flags.has('what-if')) throw new Error('--what-if is for create; plan is already offline.');
  if (rawCommand === 'plan' && flags.has('team')) throw new Error('--team requires create.');
  if (flags.has('json') && flags.has('format')) throw new Error('Use either --json or --format, not both.');
  const unit = flags.get('unit')?.toLowerCase() as Unit | undefined;
  const rawAlign = flags.get('align')?.toLowerCase().replace(/_/g, '-');
  const align = (rawAlign === 'nextmonday' ? 'next-monday' : rawAlign) as Alignment | undefined;
  const format = (flags.get('format') ?? (flags.has('json') ? 'json' : 'table')) as 'table' | 'json';
  if (format !== 'table' && format !== 'json') throw new Error('--format must be table or json.');
  const plan: PlanInput = {
    ...(flags.has('start-date') ? {startDate: flags.get('start-date')} : {}),
    ...(flags.has('from-date') ? {fromDate: flags.get('from-date')} : {}),
    ...(flags.has('unit') ? {unit} : {}),
    ...(flags.has('every') ? {every: positiveNumber(flags.get('every')!, '--every')} : {}),
    ...(flags.has('count') ? {count: positiveNumber(flags.get('count')!, '--count')} : {}),
    ...(flags.has('align') ? {align} : {}),
    ...(flags.has('prefix') ? {prefix: flags.get('prefix')} : {}),
    ...(flags.has('sprint-length-days') ? {sprintLengthDays: positiveNumber(flags.get('sprint-length-days')!, '--sprint-length-days')} : {})
  };
  return {
    command: rawCommand,
    org: flags.get('org'), project: flags.get('project'),
    team: flags.get('team'), parentPath: flags.get('parent-path'), plan,
    whatIf: flags.has('what-if'), useAzureCli: !flags.has('no-az-cli'), format
  };
}
function printResults(items: Array<{name: string; startDate: string; finishDate: string; status?: string; teamStatus?: string}>, format: 'table' | 'json'): void {
  if (format === 'json') {console.log(JSON.stringify(items, null, 2)); return;}
  const keys = ['name', 'startDate', 'finishDate'];
  if (items.length && items[0]!.status !== undefined) keys.push('status', 'teamStatus');
  const widths = keys.map(key => Math.max(key.length, ...items.map(item => String(item[key as keyof typeof item] ?? '').length)));
  console.log(keys.map((key, i) => key.padEnd(widths[i]!)).join('  '));
  console.log(widths.map(width => '-'.repeat(width)).join('  '));
  for (const item of items) console.log(keys.map((key, i) => String(item[key as keyof typeof item] ?? '').padEnd(widths[i]!)).join('  '));
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  if (options === 'help') {console.log(HELP); return;}
  if (options === 'version') {console.log(VERSION); return;}
  // Critical: validate the entire plan before any network access.
  const resolved = buildPlan(options.plan);
  validateParentPath(options.parentPath ?? '');
  if (options.command === 'plan') {
    printResults(resolved.entries, options.format);
    return;
  }
  if (!options.org?.trim() || !options.project?.trim()) throw new Error('create requires --org and --project.');
  const auth = await getAuthorization(process.env, undefined, options.useAzureCli);
  const api = new AzureDevOpsApi(options.org, options.project, auth, options.parentPath, options.team);
  const results = await executeIterations(resolved.entries, api, {team: options.team, whatIf: options.whatIf});
  printResults(results, options.format);
}
main().catch(error => {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
