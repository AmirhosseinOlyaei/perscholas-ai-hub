import { existsSync, readFileSync } from 'node:fs';

const apps = JSON.parse(readFileSync('apps.config.json', 'utf8'));
const required = ['.dist/index.html', '.dist/404.html'];
for (const app of apps) {
  for (const file of app.files) required.push(`.dist/apps/${app.slug}/${file}`);
}
const missing = required.filter((file) => !existsSync(file));
if (missing.length) {
  console.error(`missing: ${missing.join(', ')}`);
  process.exit(1);
}
console.log(`check: ${required.length} files`);
