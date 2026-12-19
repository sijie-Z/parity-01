import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

const root = process.cwd();
const dist = resolve(root, 'dist');

function fail(message) {
  console.error(`make-standalone: ${message}`);
  process.exit(1);
}

let html = readFileSync(resolve(dist, 'index.html'), 'utf8');

// The source entry redirects file:// visits to play.html; the standalone copy must not redirect at all.
html = html.replace(/\s*<script id="file-redirect">[\s\S]*?<\/script>/, '');

const cssTagPattern = /<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/;
const jsTagPattern = /<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/;
const cssMatch = html.match(cssTagPattern);
const jsMatch = html.match(jsTagPattern);

if (!cssMatch || !jsMatch) {
  fail('could not find the built CSS and JS asset tags in dist/index.html');
}

const css = readFileSync(resolve(dist, cssMatch[1]), 'utf8');
if (/<\/style/i.test(css)) fail('CSS contains a closing style tag and cannot be inlined safely');

const js = readFileSync(resolve(dist, jsMatch[1]), 'utf8').replace(/<\/script/gi, '<\\/script');
if (/<\/script/i.test(js)) fail('JS contains a closing script tag and cannot be inlined safely');

let faviconDataUri = null;
const faviconPath = resolve(dist, 'favicon.svg');
if (existsSync(faviconPath)) {
  faviconDataUri = `data:image/svg+xml;base64,${readFileSync(faviconPath).toString('base64')}`;
}

html = html.replace(cssMatch[0], () => `<style>\n${css}\n</style>`);
html = html.replace(jsMatch[0], () => `<script type="module">\n${js}\n</script>`);
if (faviconDataUri) {
  const iconPattern = /<link rel="icon"[^>]*>/;
  if (!iconPattern.test(html)) fail('favicon link tag not found');
  html = html.replace(iconPattern, () => `<link rel="icon" type="image/svg+xml" href="${faviconDataUri}" />`);
}
html = html.replace('</head>', '    <meta name="standalone-build" content="true" />\n  </head>');

const leftovers = html.match(/(?:src|href)="\.\/(?:assets\/|favicon\.svg)/g);
if (leftovers) fail(`standalone output still references external local assets: ${leftovers.join(', ')}`);

writeFileSync(resolve(dist, 'play.html'), html, 'utf8');
writeFileSync(resolve(dist, 'index.html'), html, 'utf8');
writeFileSync(resolve(root, 'play.html'), html, 'utf8');

const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.warn(`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (${sizeKb} KB)`);
