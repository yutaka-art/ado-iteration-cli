import test from 'node:test';
import assert from 'node:assert/strict';
import {buildNpmInvocation} from '../scripts/run-npm.mjs';

test('npm subprocess uses node binary without shell, preserving spaces in Windows paths', () => {
  const npmExecPath = 'C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js';
  const folder = 'C:\\Work Folder\\project';
  const call = buildNpmInvocation(['pack', folder, '--json'], {npmExecPath, cwd: folder});
  assert.equal(call.command, process.execPath);
  assert.deepEqual(call.args, [npmExecPath, 'pack', folder, '--json']);
  assert.equal(call.options.shell, false);
  assert.equal(call.options.cwd, folder);
});

test('npm subprocess refuses a missing npm_execpath', () => {
  assert.throws(() => buildNpmInvocation(['pack'], {npmExecPath: ''}), /npm_execpath/);
});

test('npm subprocess refuses a command shim in place of the npm JavaScript entry point', () => {
  assert.throws(() => buildNpmInvocation(['pack'], {npmExecPath: 'C:\\nodejs\\npm.cmd'}), /npm_execpath/);
});

test('npm subprocess requires string arguments', () => {
  assert.throws(() => buildNpmInvocation(['pack', 123], {npmExecPath: 'npm-cli.js'}), /array of strings/);
});
