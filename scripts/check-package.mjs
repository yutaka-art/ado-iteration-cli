import {runNpm} from './run-npm.mjs';

const child = runNpm(['pack', '--dry-run', '--json', '--ignore-scripts']);
if (child.status !== 0) throw new Error(`npm pack failed: ${child.stderr}`);
const [pack] = JSON.parse(child.stdout);
const filePaths = new Set(pack.files.map(item => item.path));
for (const needed of ['dist/cli.js', 'dist/api.js', 'dist/core.js', 'dist/dates.js', 'README.md', 'LICENSE']) {
  if (!filePaths.has(needed)) throw new Error(`Missing npm artifact file: ${needed}`);
}
for (const file of filePaths) {
  if (file.startsWith('tests/') || file.startsWith('src/') || file.startsWith('.github/') || file.includes('.env')) {
    throw new Error(`Unexpected file in npm artifact: ${file}`);
  }
}
console.log(`Package inspected successfully: ${pack.name}@${pack.version}; ${filePaths.size} files`);
