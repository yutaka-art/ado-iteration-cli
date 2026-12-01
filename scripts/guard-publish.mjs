import {readFileSync} from 'node:fs';
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
if (pkg.name.includes('your-scope') || !pkg.repository?.url) {
  console.error('Publication blocked: set real npm package scope/name and repository.url first.');
  process.exit(1);
}
if (process.env.ADO_ITERATION_PUBLISH_APPROVED !== 'yes') {
  console.error('Publication blocked: set ADO_ITERATION_PUBLISH_APPROVED=yes after reviewing the release checklist.');
  process.exit(1);
}
