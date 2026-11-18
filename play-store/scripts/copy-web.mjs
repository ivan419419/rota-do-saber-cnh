import { copyFile, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = resolve(scriptDir, '../..');
const outputDir = resolve(scriptDir, '../dist');
const webFiles = ['index.html', 'questions.json', 'privacidade.html'];

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
for (const file of webFiles) {
  await copyFile(resolve(repoRoot, file), resolve(outputDir, file));
}
console.log(`Copied ${webFiles.length} web files to ${outputDir}`);
