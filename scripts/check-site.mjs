import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.cwd();
const dist = path.join(root, 'dist');
const errors = [];

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else files.push(full);
  }
  return files;
}

try { await fs.access(dist); } catch { throw new Error('dist/ does not exist. Run npm run build first.'); }
const files = await walk(dist);
const htmlFiles = files.filter((file) => file.endsWith('.html'));
if (!htmlFiles.length) errors.push('No generated HTML files found.');

for (const file of htmlFiles) {
  const text = await fs.readFile(file, 'utf8');
  const relative = path.relative(dist, file).replaceAll('\\', '/');
  if (/\{\{[^}]+\}\}/.test(text)) errors.push(`${relative}: unresolved template token`);
  if (!/^<!doctype html>/i.test(text.trim())) errors.push(`${relative}: missing doctype`);
  if (!/<title>[\s\S]*<\/title>/i.test(text)) errors.push(`${relative}: missing title`);
  if (relative !== 'contact_card.html' && /name=["']robots["'][^>]*noindex/i.test(text)) errors.push(`${relative}: contains noindex`);
  const links = [...text.matchAll(/(?:href|src)=["']([^"']+)["']/gi)].map((match) => match[1]);
  for (const link of links) {
    if (/^(?:https?:|mailto:|tel:|javascript:|data:|#)/i.test(link)) continue;
    const target = decodeURIComponent(link.split('#')[0].split('?')[0]);
    if (!target) continue;
    const resolved = path.resolve(path.dirname(file), target);
    if (!resolved.startsWith(path.resolve(dist)) || !(await fs.stat(resolved).catch(() => null))) {
      errors.push(`${relative}: missing local target ${link}`);
    }
  }
}

const sitemap = path.join(dist, 'sitemap.xml');
const sitemapText = await fs.readFile(sitemap, 'utf8').catch(() => '');
if (!sitemapText) errors.push('dist/sitemap.xml is missing.');
for (const [, url] of sitemapText.matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)) {
  const target = path.join(dist, url === '/' ? 'index.html' : url.replace(/^\//, ''));
  if (!(await fs.stat(target).catch(() => null))) errors.push(`sitemap target missing: ${url}`);
}

if (errors.length) {
  console.error(errors.map((error) => `ERROR: ${error}`).join('\n'));
  process.exit(1);
}
console.log(`Site check passed: ${htmlFiles.length} HTML files, local links and sitemap targets valid.`);
