import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const sourceRoot = path.join(root, 'site-src');
const pagesRoot = path.join(sourceRoot, 'pages');
const outRoot = path.join(root, 'dist');
const headerTemplate = await fs.readFile(path.join(sourceRoot, 'components', 'header.html'), 'utf8');
const footerTemplate = await fs.readFile(path.join(sourceRoot, 'components', 'footer.html'), 'utf8');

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

function replaceTokens(text, values) {
  return text.replace(/\{\{([a-zA-Z][\w]*)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Unknown template token: ${key}`);
    return values[key];
  });
}

await fs.rm(outRoot, { recursive: true, force: true });
await fs.mkdir(outRoot, { recursive: true });
let metadataFiles = (await walk(pagesRoot)).filter((file) => file.endsWith('.json'));
if (!metadataFiles.length) {
  await import('./migrate-pages.mjs');
  metadataFiles = (await walk(pagesRoot)).filter((file) => file.endsWith('.json'));
}
const generated = new Set();

for (const metadataFile of metadataFiles) {
  const meta = JSON.parse(await fs.readFile(metadataFile, 'utf8'));
  const pageDir = path.dirname(metadataFile);
  const body = await fs.readFile(path.join(pageDir, meta.bodyFile), 'utf8');
  const headExtra = await fs.readFile(path.join(pageDir, meta.headFile), 'utf8');
  const tail = await fs.readFile(path.join(pageDir, meta.tailFile), 'utf8');
  const values = {
    title: meta.title,
    description: meta.description,
    canonical: meta.canonical,
    ogType: meta.ogType || 'website',
    image: meta.image || `${meta.root}assets/images/hero-bags.jpg`,
    root: meta.root,
    headExtra,
  };
  const html = replaceTokens(headerTemplate, values) + body + replaceTokens(footerTemplate, values) + tail + '\n</body>\n</html>\n';
  const outputFile = path.join(outRoot, meta.output);
  await fs.mkdir(path.dirname(outputFile), { recursive: true });
  await fs.writeFile(outputFile, html, 'utf8');
  generated.add(meta.output.replaceAll('\\', '/'));
}

async function copyIfExists(relative) {
  const from = path.join(root, relative);
  try { await fs.access(from); } catch { return; }
  const to = path.join(outRoot, relative);
  await fs.mkdir(path.dirname(to), { recursive: true });
  await fs.cp(from, to, { recursive: true });
}

await copyIfExists('assets');
await copyIfExists('admin');
await copyIfExists('robots.txt');
await copyIfExists('sitemap.xml');

for (const entry of await fs.readdir(root, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.html') && !generated.has(entry.name)) {
    await fs.copyFile(path.join(root, entry.name), path.join(outRoot, entry.name));
  }
}
for (const file of await fs.readdir(path.join(root, 'products'))) {
  const relative = `products/${file}`;
  if (file.endsWith('.html') && !generated.has(relative)) await copyIfExists(relative);
}

console.log(`Built ${generated.size} templated pages in dist/`);
