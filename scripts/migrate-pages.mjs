import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const sourceRoot = path.join(root, 'site-src', 'pages');

const pages = [
  ['index.html', 'index.html', '<!-- ══ HERO'],
  ['about.html', 'about.html', '<!-- HERO -->'],
  ['products.html', 'products.html', '<!-- PAGE HEADER -->'],
  ['manufacturing.html', 'manufacturing.html', '<!-- HERO -->'],
  ['contact.html', 'contact.html', '<!-- PAGE HERO -->'],
  ['oem-private-label-luggage-manufacturing.html', 'oem-private-label-luggage-manufacturing.html', '<main>'],
  ['corporate-gifting-bulk-programs.html', 'corporate-gifting-bulk-programs.html', '<main>'],
];

const productFiles = (await fs.readdir(path.join(root, 'products')))
  .filter((file) => file.endsWith('.html'))
  .sort()
  .map((file) => [`products/${file}`, `products/${file}`, '<!-- BREADCRUMB -->']);
pages.push(...productFiles);

function readBetween(text, start, end) {
  const startAt = text.indexOf(start);
  const endAt = text.indexOf(end, startAt + start.length);
  if (startAt < 0 || endAt < 0) throw new Error(`Could not extract ${start} ... ${end}`);
  return text.slice(startAt, endAt);
}

async function extractPage(source, output, bodyStart) {
  const relative = output.includes('/') ? '../' : '';
  const text = await fs.readFile(path.join(root, source), 'utf8');
  const title = text.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '';
  const description = text.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] || '';
  const canonical = text.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i)?.[1] || '';
  const ogType = text.match(/<meta\s+property="og:type"\s+content="([^"]*)"/i)?.[1] || 'website';
  const image = text.match(/<meta\s+property="og:image"\s+content="([^"]*)"/i)?.[1] || `${relative}assets/images/hero-bags.jpg`;
  const stylesheet = text.match(/<link\s+rel="stylesheet"\s+href="(?:\.\.\/)?assets\/css\/store\.css">/i);
  const stylesheetAt = stylesheet ? text.indexOf(stylesheet[0]) + stylesheet[0].length : -1;
  const headEnd = text.indexOf('</head>', stylesheetAt);
  const headExtra = stylesheetAt >= 0 && headEnd >= 0
    ? text.slice(stylesheetAt, headEnd).trim()
    : '';
  const bodyAt = text.indexOf(bodyStart);
  if (bodyAt < 0) throw new Error(`Missing body marker ${bodyStart} in ${source}`);
  const footerAt = text.indexOf('<footer', bodyAt);
  if (footerAt < 0) throw new Error(`Missing footer in ${source}`);
  const footerEnd = text.indexOf('</footer>', footerAt);
  if (footerEnd < 0) throw new Error(`Missing footer closing tag in ${source}`);
  const body = text.slice(bodyAt, footerAt).trim();
  const tail = text.slice(footerEnd + '</footer>'.length, text.indexOf('</body>', footerEnd)).replace(/<script\s+src="(?:\.\.\/)?assets\/js\/enhance\.js"><\/script>/gi, '').trim();
  const key = output.replaceAll('/', '__').replace(/\.html$/, '');
  const bodyFile = `${key}.body.html`;
  const headFile = `${key}.head.html`;
  const tailFile = `${key}.tail.html`;
  await fs.mkdir(path.join(sourceRoot, path.dirname(output)), { recursive: true });
  await fs.writeFile(path.join(sourceRoot, bodyFile), `${body}\n`, 'utf8');
  await fs.writeFile(path.join(sourceRoot, headFile), `${headExtra}\n`, 'utf8');
  await fs.writeFile(path.join(sourceRoot, tailFile), `${tail}\n`, 'utf8');
  await fs.writeFile(path.join(sourceRoot, `${key}.json`), JSON.stringify({
    source,
    output,
    title,
    description,
    canonical,
    ogType,
    image,
    root: relative,
    bodyFile,
    headFile,
    tailFile,
  }, null, 2) + '\n', 'utf8');
}

for (const [source, output, marker] of pages) await extractPage(source, output, marker);
console.log(`Migrated ${pages.length} pages into site-src/pages.`);
