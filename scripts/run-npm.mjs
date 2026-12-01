import {spawnSync} from 'node:child_process';

/**
 * Invoke npm's JavaScript entry point with Node instead of a Windows npm.cmd
 * shim. Avoids shell:true + args (DEP0190) and preserves each argument safely.
 *
 * npm sets npm_execpath for scripts executed through `npm run`.
 */
export function buildNpmInvocation(args, {npmExecPath = process.env.npm_execpath, cwd} = {}) {
  if (!Array.isArray(args) || args.some(arg => typeof arg !== 'string')) {
    throw new TypeError('npm arguments must be an array of strings');
  }
  if (!npmExecPath || !/\.[cm]?js$/i.test(npmExecPath)) {
    throw new Error('npm_execpath is not a JavaScript entry point. Run this script with npm run.');
  }
  return {
    command: process.execPath,
    args: [npmExecPath, ...args],
    options: {cwd, encoding: 'utf8', windowsHide: true, shell: false}
  };
}

export function runNpm(args, options = {}) {
  const invocation = buildNpmInvocation(args, options);
  const child = spawnSync(invocation.command, invocation.args, invocation.options);
  if (child.error) throw child.error;
  return child;
}
