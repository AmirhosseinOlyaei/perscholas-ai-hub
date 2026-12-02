import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const out = '.dist';
const apps = JSON.parse(await readFile('apps.config.json', 'utf8'));
if (!Array.isArray(apps) || apps.length === 0) throw new Error('apps.config.json must contain apps');

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const app of apps) {
  const dir = path.join(out, 'apps', app.slug);
  await mkdir(dir, { recursive: true });
  for (const file of app.files) {
    const url = `https://raw.githubusercontent.com/${app.repo}/${app.ref}/${file}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    await writeFile(path.join(dir, file), Buffer.from(await res.arrayBuffer()));
  }
}

const first = apps[0];
const shell = (title, body, head = '') => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
${head}
  <style>body{font-family:system-ui,sans-serif;margin:3rem;line-height:1.5}a{color:inherit}</style>
</head>
<body>
${body}
</body>
</html>
`;

await writeFile(path.join(out, 'index.html'), shell('Per Scholas AI Hub', `  <p>Opening <a href="/apps/${first.slug}/">${first.title}</a>...</p>`, `  <meta http-equiv="refresh" content="0; url=/apps/${first.slug}/">`));
await writeFile(path.join(out, '404.html'), shell('Not found', `  <h1>Page not found</h1>
  <p><a href="/apps/${first.slug}/">Open ${first.title}</a></p>`));
console.log(`built ${apps.length} app(s) into ${out}`);
