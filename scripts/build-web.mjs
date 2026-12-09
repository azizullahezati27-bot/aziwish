import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'www');
const allowedExtensions = new Set([
  '.html', '.js', '.css', '.json', '.svg', '.png', '.jpg', '.jpeg',
  '.webp', '.gif', '.ico', '.avif', '.woff', '.woff2', '.ttf'
]);
const excluded = new Set([
  '.git', 'node_modules', 'www', 'android', 'ios', 'scripts',
  'supabase', 'coverage', 'dist', 'package.json', 'package-lock.json'
]);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

async function copyWebFiles(source, destination) {
  const entries = await readdir(source, { withFileTypes: true });
  for (const entry of entries) {
    if (excluded.has(entry.name)) continue;
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      await mkdir(to, { recursive: true });
      await copyWebFiles(from, to);
    } else if (entry.isFile() && allowedExtensions.has(path.extname(entry.name).toLowerCase())) {
      await cp(from, to);
    }
  }
}

await copyWebFiles(root, output);
const index = path.join(output, 'index.html');
try {
  const info = await stat(index);
  if (!info.isFile()) throw new Error('www/index.html is not a file');
} catch {
  throw new Error('Build failed: root index.html was not copied to www/index.html');
}
console.log('AZi Wish web assets copied to www/.');
