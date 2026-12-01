import {spawnSync} from 'node:child_process';
import {mkdtempSync, readdirSync, rmSync, mkdirSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runNpm} from './run-npm.mjs';

const work = mkdtempSync(join(tmpdir(), 'ado-iteration-smoke-'));
function npm(args, cwd = work) {
  const result = runNpm(args, {cwd});
  if (result.status !== 0) throw new Error(`npm ${args.join(' ')} failed: ${result.stderr}`);
  return result;
}
try {
  mkdirSync(join(work, 'install'));
  npm(['pack', process.cwd(), '--pack-destination', work, '--ignore-scripts', '--silent']);
  const tgz = readdirSync(work).find(f => f.endsWith('.tgz'));
  if (!tgz) throw new Error('npm pack did not produce an archive');
  npm(['install', '--prefix', join(work, 'install'), join(work, tgz), '--offline', '--ignore-scripts', '--no-audit', '--no-fund']);
  const {name, version} = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const cli = join(work, 'install', 'node_modules', ...name.split('/'), 'dist', 'cli.js');
  const versionResult = spawnSync(process.execPath, [cli, '--version'], {encoding: 'utf8'});
  if (versionResult.error) throw versionResult.error;
  if (versionResult.status !== 0 || versionResult.stdout.trim() !== version) throw new Error(`Installed CLI version does not match package.json: ${versionResult.stdout.trim()} (expected ${version})`);
  const result = spawnSync(process.execPath, [cli, 'plan', '--start-date', '2027-01-04', '--unit', 'week', '--every', '2', '--count', '2', '--json'], {encoding: 'utf8'});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Installed CLI error: ${result.stderr}`);
  const entries = JSON.parse(result.stdout);
  if (entries.length !== 2 || entries[1].startDate !== '2027-01-18') throw new Error('Unexpected installed CLI output');
  console.log('Packed npm module installed and executed successfully (offline).');
} finally {
  rmSync(work, {recursive: true, force: true});
}
