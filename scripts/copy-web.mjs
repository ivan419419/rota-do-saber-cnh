import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const siteDir = resolve(scriptDir, '../site');
const outputDir = resolve(scriptDir, '../play-store/dist');
const webFiles = [
  'auth.js',
  'questions.json',
  'privacidade.html',
  'manifest.json',
  'icons/icon-512.png',
];

function parseEnvFile(contents) {
  const env = {};
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1].startsWith('#')) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    env[match[1]] = value;
  }
  return env;
}

// Variáveis do shell prevalecem sobre play-store/.env.local.
const sourceHtml = await readFile(resolve(siteDir, 'index.html'), 'utf8');
if (!/<\/head>/i.test(sourceHtml)) throw new Error('Não foi possível preparar o ponto de entrada Capacitor.');
const appHtml = sourceHtml.replace(
  /<\/head>/i,
  '  <script>window.__ROTA_NATIVE_APP__ = true;</script>\n</head>'
);

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
await writeFile(resolve(outputDir, 'index.html'), appHtml, 'utf8');
for (const file of webFiles) {
  const destination = resolve(outputDir, file);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(resolve(siteDir, file), destination);
}
console.log(`Copied ${webFiles.length} web files in ${outputDir}`);
