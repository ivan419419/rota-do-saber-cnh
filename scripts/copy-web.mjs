import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
let getSupabaseConfig;
try {
  getSupabaseConfig = require(resolve('../../shared/supabase-config.cjs')).getSupabaseConfig;
} catch {
  getSupabaseConfig = (env = {}) => {
    const url = String(env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
    const publishableKey = String(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim();
    if (!url || !publishableKey) return null;
    if (url !== 'https://dpnjwqivamycwkzivycw.supabase.co') throw new Error('WRONG_SUPABASE_PROJECT');
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) throw new Error('PUBLIC_SUPABASE_KEY_REQUIRED');
    return { url, publishableKey };
  };
}
const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = resolve(scriptDir, '../..');
const siteDir = resolve(projectRoot, 'site');
const outputDir = resolve(projectRoot, 'play-store/dist');
const envFile = resolve(projectRoot, 'play-store/.env.local');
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

let fileEnv = {};
try {
  fileEnv = parseEnvFile(await readFile(envFile, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

// Variáveis do shell prevalecem sobre play-store/.env.local.
const config = getSupabaseConfig({ ...fileEnv, ...process.env });
if (!config) {
  throw new Error(
    'Supabase sem configuração. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY em play-store/.env.local ou no ambiente.'
  );
}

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
await writeFile(
  resolve(outputDir, 'supabase-config.json'),
  `${JSON.stringify(config, null, 2)}\n`,
  'utf8'
);
console.log(`Copied ${webFiles.length + 1} web files and generated local Supabase config in ${outputDir}`);
