// Builds the packaged templates (templates/<id>/{manifest.json,template.html,template.css}) into one small
// bundle per design: templates/dist/<id>.js (manifest, markup parts and the design's scoped CSS). A page loads
// only the design it shows, through template-loader.js, so visitors never download the whole library.
// Run `npm run build:templates` after editing a template. tests/unit/packaged-templates.test.mjs fails if a
// bundle is stale. Designer CSS is written as ordinary page CSS; every rule is scoped here under the
// template's root class so it can never leak into the editor.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DIST = join(root, 'templates/dist');

// Splits a stylesheet into top level blocks, honouring nested braces and strings.
function blocks(css) {
  const out = []; let depth = 0, start = 0, quote = '';
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (quote) { if (c === quote && css[i - 1] !== '\\') quote = ''; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) { out.push(css.slice(start, i + 1).trim()); start = i + 1; } }
    else if (c === ';' && depth === 0) { out.push(css.slice(start, i + 1).trim()); start = i + 1; }
  }
  return out.filter(Boolean);
}
function splitSelectors(sel) {
  const parts = []; let depth = 0, cur = '';
  for (const c of sel) {
    if (c === '(' ) depth++; if (c === ')') depth--;
    if (c === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += c;
  }
  parts.push(cur);
  return parts.map(s => s.trim()).filter(Boolean);
}
// @keyframes names are global, so each is prefixed with the template's prefix and every `animation`
// declaration that names one is rewritten to match (two templates can both define `sway`).
export function scopeCss(css, scope, prefix = '', names) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  names = names || [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]);
  const renameAnimations = body => !names.length ? body : body.replace(/(animation(?:-name)?\s*:)([^;}]*)/g, (_, head, value) =>
    head + value.replace(new RegExp(`(^|[\\s,])(${names.join('|')})(?=[\\s,;]|$)`, 'g'), `$1${prefix}$2`));
  return blocks(css).map(block => {
    const open = block.indexOf('{');
    if (open < 0) return block;
    const head = block.slice(0, open).trim(), body = block.slice(open + 1, block.lastIndexOf('}'));
    if (head.startsWith('@font-face')) return block;
    if (head.startsWith('@keyframes')) return `@keyframes ${prefix}${head.replace(/^@keyframes\s+/, '')}{${body.trim().replace(/\s*\n\s*/g, '')}}`;
    if (head.startsWith('@')) return `${head}{${scopeCss(body, scope, prefix, names)}}`;
    const selectors = splitSelectors(head).map(s => {
      if (/^(:root|html|body)$/.test(s)) return `.${scope}`;
      // :root[data-opt-backdrop="blush"] .card: the invitation itself, as the couple set it up (manifest "options").
      const onRoot = /^:root(\[[^\]]+\])+/.exec(s);
      if (onRoot) {
        const rest = s.slice(onRoot[0].length).trim();
        const attrs = onRoot[0].slice(':root'.length);
        return `.${scope}${attrs}${rest ? ' ' + rest.replace(/\.([a-zA-Z_][\w-]*)/g, `.${prefix}$1`) : ''}`;
      }
      return `.${scope} ${s.replace(/^(html|body)\s+/, '').replace(/\.([a-zA-Z_][\w-]*)/g, `.${prefix}$1`)}`;
    });
    return `${selectors.join(',')}{${renameAnimations(body.trim().replace(/\s*\n\s*/g, ''))}}`;
  }).join('\n');
}
// Class names in a designer's markup are prefixed too, so generic names (.button, .eyebrow) can never
// pick up the editor's own styles inside the preview.
export function prefixClasses(html, prefix) {
  return html.replace(/\sclass="([^"]*)"/g, (_, names) => ` class="${names.split(/\s+/).filter(Boolean).map(n => (n.includes('{{') ? n : prefix + n)).join(' ')}"`);
}
export function splitParts(html) {
  const parts = {};
  const re = /<!--part:(\w+)-->/g; let m, last = null, lastIndex = 0;
  while ((m = re.exec(html))) {
    if (last) parts[last] = html.slice(lastIndex, m.index).trim();
    last = m[1]; lastIndex = re.lastIndex;
  }
  if (last) parts[last] = html.slice(lastIndex).trim();
  return parts;
}

export function loadTemplates() {
  const dir = join(root, 'templates');
  return readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory() && existsSync(join(dir, d.name, 'manifest.json'))).map(d => {
    const base = join(dir, d.name);
    const manifest = JSON.parse(readFileSync(join(base, 'manifest.json'), 'utf8'));
    const parts = splitParts(readFileSync(join(base, 'template.html'), 'utf8'));
    // Every template gets the platform's motion language first (templates/_shared/motion.css, so a design can override it), then
    // its own styles, then the sound button (sound.css), touch-target rules (touch.css), line icons (icons.css), designed empty photo tiles (photo.css) the Add to calendar control (calendar.css) and an event's description and notes (details.css).
    const sharedFile = name => readFileSync(join(dir, '_shared', name), 'utf8');
    const shared = ['sound.css', 'touch.css', 'icons.css', 'photo.css', 'calendar.css', 'details.css'].map(sharedFile).join('\n');
    const css = scopeCss(sharedFile('motion.css') + '\n' + readFileSync(join(base, 'template.css'), 'utf8') + '\n' + shared, manifest.root, manifest.prefix);
    for (const name of Object.keys(parts)) parts[name] = prefixClasses(parts[name], manifest.prefix);
    return { manifest, parts, css };
  });
}
// Written at the top of every bundle, so a copy of a design carries the notice.
const NOTICE = '/* © 2026 InviteStudio. All rights reserved. These templates, artwork and code are licensed only for use in an invitation built and hosted on InviteStudio (see /terms). Copying, extracting or re-hosting them is not permitted. */';

// One design as a script. template-loader.js defines InviteTemplates.register before any bundle runs.
export function bundleJs(t) {
  return `// GENERATED by scripts/build-templates.mjs. Do not edit by hand.\n${NOTICE}\nInviteTemplates.register(${JSON.stringify(t.manifest.id)}, ${JSON.stringify({ manifest: t.manifest, parts: t.parts })}, ${JSON.stringify(t.css)});\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const list = loadTemplates();
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
  for (const t of list) writeFileSync(join(DIST, `${t.manifest.id}.js`), bundleJs(t));
  console.log(`packaged templates built: ${list.map(t => t.manifest.id).join(', ')}`);
}
