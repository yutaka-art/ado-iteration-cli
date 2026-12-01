import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const cli = fileURLToPath(new URL('../dist/cli.js',import.meta.url));
const {version: expectedVersion} = JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
function run(args){return spawnSync(process.execPath,[cli,...args],{encoding:'utf8',env:{...process.env,AZDO_BEARER_TOKEN:'',AZDO_PAT:'',SYSTEM_ACCESSTOKEN:''}});}
test('CLI offline plan prints six scheduled two-week periods in table',()=>{
  const result=run(['plan','--start-date','2027-01-04','--count','6']);
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/Sprint 2027-03-15/);
  assert.match(result.stdout,/2027-03-28/);
});
test('CLI plan JSON returns machine readable array',()=>{
  const result=run(['plan','--start-date','2027-01-04','--count','2','--json']);
  assert.equal(result.status,0,result.stderr);
  const entries=JSON.parse(result.stdout);
  assert.equal(entries.length,2);
  assert.equal(entries[1].startDate,'2027-01-18');
});
test('CLI plan does not require --org or credentials',()=>{
  const result=run(['plan','--start-date','2027-01-04','--count','1']);
  assert.equal(result.status,0,result.stderr);
});
test('CLI rejects unknown options',()=>{
  const result=run(['plan','--start-date','2027-01-04','--bad']);
  assert.equal(result.status,1);
  assert.match(result.stderr,/Unknown option/);
});
test('CLI create requires org and project even in --what-if',()=>{
  const result=run(['create','--start-date','2027-01-04','--what-if']);
  assert.equal(result.status,1);
  assert.match(result.stderr,/requires --org and --project/);
});
test('CLI create --no-az-cli denies missing auth before network',()=>{
  const result=run(['create','--org','example-org','--project','example-project','--start-date','2027-01-04','--no-az-cli']);
  assert.equal(result.status,1);
  assert.match(result.stderr,/Authentication is missing/);
});
test('CLI --help documents dry-run behavior',()=>{
  const result=run(['--help']);
  assert.equal(result.status,0);
  assert.match(result.stdout,/--what-if/);
});
test('CLI invalid calendar date rejects before any Azure CLI call',()=>{
  const result=run(['create','--org','example-org','--project','example-project','--start-date','2027-02-29']);
  assert.equal(result.status,1);
  assert.match(result.stderr,/Invalid calendar date/);
});

test('CLI prints current preview version',()=>{
  const result=run(['--version']);
  assert.equal(result.status,0,result.stderr);
  assert.equal(result.stdout.trim(), expectedVersion);
});

test('CLI help shows the package version',()=>{
  const result=run(['--help']);
  assert.equal(result.status,0,result.stderr);
  assert.ok(result.stdout.includes(`Azure DevOps Iteration Generator CLI ${expectedVersion} (preview)`));
});
