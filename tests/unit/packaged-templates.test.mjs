// Quality gate for packaged templates (templates/<id>/): a template ships only if these pass.
// See docs/TEMPLATE_CONTRACT.md. The same checks run for every template folder, so a new template
// is held to the same bar without writing new tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { bundleJs, DIST, loadTemplates, scopeCss } from '../../scripts/build-templates.mjs';
import { loadBundles } from '../support/templates-vm.mjs';
import { readCatalogue } from '../../scripts/template-catalogue.mjs';
import { LAUNCH_TEMPLATE_IDS } from '../../functions/_shared/templates.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const list = loadTemplates();
const html = readFileSync(join(root, 'index.html'), 'utf8');

function renderer() {
  const ctx = { Math, Date, String, Array, Object, JSON, Number, encodeURIComponent, Intl };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  loadBundles(ctx);
  vm.runInContext(readFileSync(join(root, 'rsvp-view.js'), 'utf8'), ctx);
  vm.runInContext(readFileSync(join(root, 'packaged-templates.js'), 'utf8'), ctx);
  return ctx;
}
const sampleOf = id => JSON.parse(readFileSync(join(root, 'templates', id, 'sample.json'), 'utf8'));
const stripped = markup => markup.replace(/<!--[\s\S]*?-->/g, '');

test('the built files are current (npm run build:templates)', () => {
  for (const t of list) assert.equal(readFileSync(join(DIST, `${t.manifest.id}.js`), 'utf8'), bundleJs(t), `${t.manifest.id} bundle is current`);
  assert.deepEqual(readdirSync(DIST).sort(), list.map(t => `${t.manifest.id}.js`).sort(), 'no stale bundle is left behind');
});

test('designs are fetched one at a time: no combined file, no inline copy of every design in the page', () => {
  assert.ok(!existsSync(join(root, 'templates/templates.generated.js')), 'the combined file is gone');
  assert.ok(!html.includes('packaged-templates-css'), 'the page does not inline every design\'s CSS');
  assert.ok(html.includes('/template-loader.js'));
  assert.ok(!html.includes('src="/packaged-templates.js"') && !html.includes('src="/template-widgets.js"'), 'the shared template code is loaded on demand');
  const loader = readFileSync(join(root, 'template-loader.js'), 'utf8');
  for (const file of ['/packaged-templates.js', '/template-widgets.js', '/templates/dist/']) assert.ok(loader.includes(file), `the loader fetches ${file}`);
});

for (const { manifest, parts, css } of list) {
  const id = manifest.id;
  const dir = join(root, 'templates', id);
  const markup = Object.values(parts).join('\n');

  test(`${id}: registered in the catalogue, the server registry and a migration`, () => {
    const entry = readCatalogue().templates.find(t => t.id === id);
    assert.ok(entry && entry.packaged === id, 'catalogue entry with packaged key');
    assert.equal(entry.name, manifest.name);
    assert.ok(LAUNCH_TEMPLATE_IDS.includes(id));
    const sql = readdirSync(join(root, 'supabase/migrations')).map(f => readFileSync(join(root, 'supabase/migrations', f), 'utf8')).join('\n');
    assert.match(sql, new RegExp(`'${id}', '${id}'`));
    for (const suffix of ['.png', '-wide.jpg', '-phone.jpg']) assert.ok(existsSync(join(root, 'assets/templates', id + suffix)), `thumbnail ${suffix} (npm run thumbs:scenes)`);
  });

  test(`${id}: every wording key is used, every used key exists, text fits`, () => {
    const engine = readFileSync(join(root, 'packaged-templates.js'), 'utf8');
    const used = new Set([...markup.matchAll(/copy:(\w+)/g), ...engine.matchAll(/copy\("(\w+)"\)/g)].map(m => m[1]));
    for (const key of [...markup.matchAll(/copy:(\w+)/g)].map(m => m[1])) assert.ok(manifest.copy[key], `${key} is used in the markup but not in the manifest`);
    for (const key of Object.keys(manifest.copy)) assert.ok(used.has(key) || engine.includes(`"${key}"`) || (manifest.captionKeys || []).includes(key), `${key} is in the manifest but never used`);
    for (const [key, def] of Object.entries(manifest.copy)) {
      assert.ok(def.label && def.default && def.max > 0 && def.section, key);
      assert.ok(def.default.length <= def.max, `${key} default is longer than its limit`);
    }
  });

  test(`${id}: no one's real details are baked into the markup, no scripts, no external requests`, () => {
    const text = stripped(markup);
    const sample = sampleOf(id);
    for (const word of String(sample.title).split(/[^A-Za-z]+/).filter(w => w.length > 2)) assert.doesNotMatch(text, new RegExp(word, 'i'), `"${word}" must come from the couple's content`);
    assert.doesNotMatch(text, /\b20\d\d\b/, 'no hard-coded year');
    assert.doesNotMatch(text, /<script|\son[a-z]+=|javascript:/i);
    for (const url of text.match(/(?:src|href)="[^"{]*"/g) || []) assert.doesNotMatch(url, /https?:\/\//, url);
    assert.doesNotMatch(text, /href="#/, 'anchors would change the page address; use data-scroll-to');
  });

  test(`${id}: the template's own wording never names a kind of event (the couple's events decide that)`, () => {
    // "The wedding ceremony" over a Reception misled guests. Only the editor's example content may name events.
    const named = /ceremon|reception|dinner|sangeet|mehndi|haldi|church|temple/i;
    for (const [key, def] of Object.entries(manifest.copy)) assert.doesNotMatch(def.default + ' ' + def.label, named, key);
    assert.doesNotMatch(stripped(markup).replace(/\{\{[^}]*\}\}/g, ''), named, 'markup');
  });

  test(`${id}: each directions link says where it leads, so a screen reader can tell them apart`, () => {
    const { renderPackagedTemplate } = renderer();
    const ev = (title, venue) => ({ title, date: '2027-08-24', time: '6:00 PM', venue, directionsUrl: `https://maps.example/${venue}`, visible: true });
    const out = renderPackagedTemplate({ title: 'A & B', date: '2027-08-24', location: 'Rose Hall, Town', functions: [ev('Mehendi', 'Garden'), ev('Reception', 'Rose Hall')] }, { id, packaged: id });
    const links = [...out.matchAll(/<a\b[^>]*href="https:\/\/maps\.example[^"]*"[^>]*>/g)].map(m => m[0]);
    for (const a of links) assert.match(a, /aria-label="[^"]+: [^"]+"/, a);
    const names = links.map(a => a.match(/aria-label="([^"]*)"/)[1]);
    assert.equal(new Set(names).size, names.length, 'no two directions links share a name: ' + names.join(' | '));
  });

  test(`${id}: the time beside the date does not present one event's time as the day's`, () => {
    const { renderPackagedTemplate } = renderer();
    const t = { id, packaged: id };
    const event = (title, time) => ({ title, date: '2027-08-24', time, venue: 'Hall', visible: true });
    const base = { title: 'A & B', date: '2027-08-24', location: 'Hall, Town' };
    const one = renderPackagedTemplate({ ...base, functions: [event('Reception', '6:00 PM')] }, t);
    const two = renderPackagedTemplate({ ...base, functions: [event('Ceremony', '11:00 AM'), event('Reception', '6:00 PM')] }, t);
    const none = renderPackagedTemplate(base, t);
    if (manifest.copy.time_pending) {
      assert.match(one, /6:00 PM/);
      assert.match(none, /To be announced/);
      if (manifest.copy.time_multi) {
        const row = out => (out.match(/>(?:The Time|TIME)<[\s\S]{0,120}/) || [''])[0];
        assert.doesNotMatch(row(two), /11:00 AM/);
        assert.match(row(two), /See the schedule/);
      }
    }
  });

  test(`${id}: stylesheet is scoped, container based and self contained`, () => {
    for (const rule of css.split('\n')) {
      if (!rule.trim() || rule.startsWith('@font-face')) continue;
      // @supports is allowed (its rules are scoped like any other), so scroll-linked motion can keep a plain layout where it is missing.
      assert.match(rule, /^(\.|@container|@media|@supports|@keyframes )/, rule.slice(0, 60));
    }
    assert.doesNotMatch(css, /\d(vw|vh|svh|dvh)\b/, 'size by the invitation (cqw), not the window');
    assert.doesNotMatch(css, /position:\s*fixed/);
    assert.doesNotMatch(css, /@media\s*\(\s*(max|min)-width/, 'viewport media queries do not match inside the editor frame; use @container');
    // Motion: keyframe names are global, so they carry the template's prefix; every animation has a reduced-motion variant;
    // and anything hidden for a reveal is hidden only once the platform has armed it, so content never depends on a script.
    for (const [, name] of css.matchAll(/@keyframes ([\w-]+)/g)) assert.ok(name.startsWith(manifest.prefix), `keyframes ${name} must start with ${manifest.prefix}`);
    if (/animation\s*:|@keyframes|\[data-reveal/.test(css)) assert.match(css, /@media\(prefers-reduced-motion:reduce\)/, 'animated templates need a reduced-motion variant');
    for (const rule of css.split('\n')) if (/opacity:0[;}]/.test(rule) && /data-reveal/.test(rule)) assert.match(rule, /\[data-reveal-armed\]:not\(\[data-revealed\]\)/, 'reveal hidden state must wait for the widget');
    assert.doesNotMatch(css, /url\(["']?https?:/);
    assert.doesNotMatch(css, /@import/);
    for (const [, url] of css.matchAll(/url\("([^"]+)"\)/g)) assert.ok(existsSync(join(root, url)), `${url} exists`);
    for (const [, url] of markup.matchAll(/src="(\/[^"{]+)"/g)) assert.ok(existsSync(join(root, url)), `${url} exists`);
  });

  test(`${id}: renders a full sample without leftovers, and escapes everything`, () => {
    const { renderPackagedTemplate } = renderer();
    const t = { id, packaged: id };
    const photo = 'data:image/png;base64,iVBORw0KGgo=';
    const out = renderPackagedTemplate({ ...sampleOf(id), photos: Array.from({ length: 7 }, () => ({ data: photo })) }, t);
    assert.doesNotMatch(out, /\{\{|\}\}|<!--/);
    for (const section of manifest.sections) assert.ok(new RegExp(`data-section="${section === 'hero' ? 'hero' : section}"`).test(out), `${section} rendered`);
    for (const target of out.matchAll(/data-scroll-to="(\w+)"/g)) assert.ok(out.includes(`data-tpl-section="${target[1]}"`), `scroll target ${target[1]} exists`);
    const hostile = renderPackagedTemplate({ ...sampleOf(id), title: '<img src=x onerror=alert(1)> & "Q"', story: '<script>alert(1)</script>', hosts: '</p><b>', location: '"><i>x</i>, <u>y</u>', copy: { cta: '<svg onload=1>' } }, t);
    assert.doesNotMatch(hostile, /<img src=x|<script>alert|<b>|<svg onload|<i>x|<u>y/);
  });

  test(`${id}: looks complete with almost nothing entered`, () => {
    const { renderPackagedTemplate } = renderer();
    const out = renderPackagedTemplate({ title: 'Sam' }, { id, packaged: id });
    assert.doesNotMatch(out, /\{\{|<!--|undefined|null|NaN|\[object/);
    assert.match(out, /date to be announced/i);
    for (const hidden of ['story', 'functions', 'gallery']) assert.doesNotMatch(out, new RegExp(`data-section="${hidden}"`), `${hidden} is left out when empty`);
    assert.doesNotMatch(out, /data-countdown/, 'no countdown without a date');
    assert.doesNotMatch(out, /Get directions/, 'no directions without a place');
    assert.match(out, /data-rsvp-open/, 'a Reply button, by default');
    assert.doesNotMatch(out, /not open yet/i);
    assert.doesNotMatch(out, /<form|<input/, 'the form is drawn by the platform, not by the template');
  });

  test(`${id}: the editor preview shows example content in empty sections, the published page does not`, () => {
    const { renderPackagedTemplate } = renderer();
    const t = { id, packaged: id };
    const published = renderPackagedTemplate({ title: 'Sam' }, t);
    const editing = renderPackagedTemplate({ title: 'Sam' }, t, { sample: true });
    for (const section of ['story', 'functions', 'gallery'].filter(s => manifest.sections.includes(s))) {
      assert.doesNotMatch(published, new RegExp(`data-section="${section}"`));
      assert.match(editing, new RegExp(`data-section="${section}"`), `${section} shows example content`);
    }
    assert.doesNotMatch(editing, /\{\{|<!--|undefined|NaN|\[object/);
    assert.doesNotMatch(editing, /<img src=""/, 'example photos are frames, not broken images');
    assert.ok(manifest.example && manifest.example.story && manifest.example.events.length, 'the manifest provides example content');
    assert.doesNotMatch(JSON.stringify(manifest.example), /\b(\d{1,2}:\d\d|20\d\d|AM|PM)\b/, 'example content makes no claims about times or dates');
    const own = renderPackagedTemplate({ title: 'Sam', story: 'Our own story' }, t, { sample: true });
    assert.match(own, /Our own story/);
    assert.doesNotMatch(own, new RegExp(manifest.example.story.slice(0, 30)), "the couple's content replaces the example");
  });

  // The editor preview fills empty sections with the design's example content, but never shows the sample couple
  // (sample.json) once the couple has entered their own names and date.
  test(`${id}: the editor preview shows only the couple's names and date, never the sample's`, () => {
    const { renderPackagedTemplate } = renderer();
    const sample = sampleOf(id);
    const couple = { title: 'Wilma & Oskar', date: '2031-01-21', location: 'Rose Hall, Bath', hosts: 'The Carters' };
    for (const opts of [{ sample: true, editable: true }, { sample: true }, undefined]) {
      const out = stripped(renderPackagedTemplate(couple, { id, packaged: id }, opts));
      assert.match(out, /Wilma/);
      for (const word of String(sample.title).split(/[^A-Za-z]+/).filter(w => w.length > 2)) {
        assert.doesNotMatch(out, new RegExp(`\\b${word}\\b`, 'i'), `the sample name "${word}" is not shown (${JSON.stringify(opts)})`);
      }
      if (sample.date) assert.doesNotMatch(out, new RegExp(`\\b${sample.date.slice(0, 4)}\\b`), `the sample's year is not shown (${JSON.stringify(opts)})`);
      assert.match(out, /2031/);
    }
  });

  // A picture the design draws must be one of its own files. (Lantern Night's wide backdrop was once a mock-up of the
  // whole invitation with the sample names in it; it is now the film's first frame, as the tall one is. Words in a
  // picture cannot be checked here, so a backdrop's still must always be a frame of its film.)
  test(`${id}: every picture and film the design uses is in the repository`, () => {
    const css = readFileSync(join(root, 'templates', id, 'template.css'), 'utf8');
    const used = new Set([...(markup + css).matchAll(/\/templates\/[a-z0-9-]+\/assets\/[^"')\s,]+/g)].map(m => m[0]));
    // A path may name a design option (The Ring's ring-{{opt_metal}}-{{opt_stone}}.webp): every choice must have its file.
    const expand = url => {
      const m = /\{\{opt_(\w+)\}\}/.exec(url);
      if (!m) return [url];
      const choices = ((manifest.options || {})[m[1]] || {}).choices || [];
      assert.ok(choices.length, `${url} names an option the manifest offers`);
      return choices.flatMap(c => expand(url.replace(m[0], c.id)));
    };
    for (const url of [...used].flatMap(expand)) assert.ok(existsSync(join(root, url)), `${url} exists`);
  });

  test(`${id}: sample photographs only ever appear on the template page, and empty tiles there are designed`, () => {
    const { renderPackagedTemplate } = renderer();
    const t = { id, packaged: id };
    const set = ['/assets/samples/test-1.webp', '/assets/samples/test-2.webp', '/assets/samples/test-3.webp', '/assets/samples/test-4.webp'];
    const pkg = renderer().PACKAGED_TEMPLATES[id];
    const withSet = ctx => { ctx.PACKAGED_TEMPLATES[id].manifest.example.photoSet = set; return ctx; };
    const ctx = withSet(renderer());
    const showcase = ctx.renderPackagedTemplate({ title: 'Sam' }, t, { sample: true, showcase: true });
    assert.match(showcase, /\/assets\/samples\/test-\d\.webp/, 'the template page shows the sample set');
    for (const opts of [undefined, { sample: true }, { sample: true, editable: true }, { sample: true, showcase: true, editable: true }]) {
      assert.doesNotMatch(ctx.renderPackagedTemplate({ title: 'Sam' }, t, opts), /\/assets\/samples\//, `no sample photos with ${JSON.stringify(opts)}`);
    }
    const own = ctx.renderPackagedTemplate({ title: 'Sam', photos: [{ data: 'https://example.com/own.webp', alt: 'us' }] }, t, { sample: true, showcase: true });
    assert.doesNotMatch(own, /\/assets\/samples\//, "the couple's own photos replace the sample set");
    assert.ok(pkg, 'template is registered');
    const plain = renderPackagedTemplate({ title: 'Sam & Lee' }, t, { sample: true });
    if (/photo-ph/.test(plain)) {
      assert.match(plain, /data-ph-art/, 'empty tiles outside the editor are designed, not "Your photo" boxes');
      assert.doesNotMatch(stripped(plain), /Your photo/);
      assert.match(renderPackagedTemplate({ title: 'Sam & Lee' }, t, { sample: true, editable: true }), /data-photo-add[^>]*>Your photo/, 'the editor keeps its add-photo hint');
    }
  });

  test(`${id}: the template page shows real sample photographs, all of them on this site, no more than the design shows`, () => {
    const { renderPackagedTemplate } = renderer();
    const out = renderPackagedTemplate({ title: 'Sam & Lee' }, { id, packaged: id }, { sample: true, showcase: true });
    const shown = [...new Set([...out.matchAll(/src="(\/assets\/samples\/[^"]+)"/g)].map(m => m[1]))];
    assert.ok(shown.length >= 1, 'sample photographs fill the photo spots');
    for (const src of [...shown, ...(manifest.example.photoSet || [])]) assert.ok(existsSync(join(root, src)), `${src} exists`);
    const spots = (manifest.photoSlots || (manifest.heroPhoto ? ['hero'] : [])).length;
    assert.ok(shown.length <= Math.max(spots + (manifest.example.photos || 0), 1), `${shown.length} sample photos is more than the design shows`);
    assert.doesNotMatch(stripped(out), /Your photo/);
  });

  test(`${id}: long names, one name, no date and unicode names stay tidy`, () => {
    const { renderPackagedTemplate } = renderer();
    const t = { id, packaged: id };
    const long = renderPackagedTemplate({ title: 'Alexandria-Catherine & Maximilian-Bartholomew', date: '2027-01-21' }, t);
    assert.match(long, /data-long style="--nl:11"/);
    const word = renderPackagedTemplate({ title: 'Wolfeschlegelsteinhausen & Bartholomew' }, t);
    assert.match(word, /style="--nl:24"/, 'the longest word sizes the big names so it fits instead of breaking');
    const one = renderPackagedTemplate({ title: 'Anniversary party' }, t);
    assert.doesNotMatch(one, /<span>&amp;<\/span>/);
    const uni = renderPackagedTemplate({ title: 'ആരതി & Émile' }, t);
    assert.match(uni, /ആ/);
    assert.match(uni, /É/);
    const feb = renderPackagedTemplate({ title: 'A & B', date: '2027-02-31' }, t);
    assert.match(feb, /date to be announced/i, 'an impossible date is treated as no date');
  });

  test(`${id}: wording overrides apply, are trimmed, and fall back when empty`, () => {
    const { renderPackagedTemplate } = renderer();
    const t = { id, packaged: id };
    const base = { ...sampleOf(id) };
    const plain = Object.entries(manifest.copy).filter(([key, def]) => !def.default.includes('*') && !/\bupper:copy:\w*/.test('') && def.max >= 20).map(([key]) => key);
    const [first, second] = plain;
    const changed = renderPackagedTemplate({ ...base, copy: { [first]: '  Our own words  ', [second]: '   ' } }, t);
    assert.match(changed, /our own words/i);
    assert.match(changed, new RegExp(manifest.copy[second].default.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/&/g, '&amp;'), 'i'), 'blank wording keeps the original');
    const title = Object.entries(manifest.copy).find(([, def]) => def.default.includes('*'))[0];
    assert.match(renderPackagedTemplate({ ...base, copy: { [title]: 'Our *Tale*' } }, t), /Our <em>Tale<\/em>/);
  });

  test(`${id}: sections the couple hides are not drawn, and navigation follows`, () => {
    const { renderPackagedTemplate } = renderer();
    const sections = manifest.sections.map(s => ({ id: s, visible: !['story', 'functions', 'welcome'].includes(s) }));
    const out = renderPackagedTemplate(sampleOf(id), { id, packaged: id }).length;
    const hidden = renderPackagedTemplate({ ...sampleOf(id), sections }, { id, packaged: id });
    assert.doesNotMatch(hidden, /data-section="(story|functions|welcome)"/);
    assert.doesNotMatch(hidden, /data-scroll-to="(story|details|schedule|venue|location|invitation)"/);
    assert.ok(hidden.length < out);
  });

  test(`${id}: text colours keep at least 4.5:1 against the backgrounds they sit on`, () => {
    const rgb = hex => hex.replace('#', '').match(/../g).map(h => parseInt(h, 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    const lum = hex => { const [r, g, b] = rgb(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const pairs = manifest.contrast;
    assert.ok(Array.isArray(pairs) && pairs.length >= 8, 'the manifest lists the text and background pairs to check');
    const inCss = new Set([...css.matchAll(/#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/g)].map(m => '#' + (m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]).toLowerCase()));
    for (const [fg, bg, name] of pairs) assert.ok(inCss.has(fg.toLowerCase()) && inCss.has(bg.toLowerCase()), `${name}: colours must be ones the stylesheet uses`);
    for (const [fg, bg, name] of pairs) assert.ok(ratio(fg, bg) >= 4.5, `${name}: ${ratio(fg, bg).toFixed(2)}`);
  });
}

test('scopeCss prefixes every rule and keeps at-rules', () => {
  const out = scopeCss('a.k,b{color:red}@container (max-width:10px){p{x:y}}@font-face{font-family:F}body{margin:0}', 'tpl-x', 'z-');
  assert.equal(out, '.tpl-x a.z-k,.tpl-x b{color:red}\n@container (max-width:10px){.tpl-x p{x:y}}\n@font-face{font-family:F}\n.tpl-x{margin:0}');
});

test('scopeCss gives keyframes the template prefix and rewrites the animations that use them', () => {
  const out = scopeCss('@keyframes sway{from{rotate:0deg}to{rotate:1deg}}.a{animation:sway 4s ease-in-out infinite,fade 1s}@media(prefers-reduced-motion:reduce){.a{animation:none}}', 'tpl-x', 'z-');
  assert.equal(out, '@keyframes z-sway{from{rotate:0deg}to{rotate:1deg}}\n.tpl-x .z-a{animation:z-sway 4s ease-in-out infinite,fade 1s}\n@media(prefers-reduced-motion:reduce){.tpl-x .z-a{animation:none}}');
});

test('countdown, menu and scroll-reveal behaviour is provided by the platform, not the template', () => {
  const widgets = readFileSync(join(root, 'template-widgets.js'), 'utf8');
  for (const marker of ['data-scroll-to', 'data-menu-toggle', 'data-countdown', 'data-reveal', 'data-reveal-armed', 'data-revealed']) assert.ok(widgets.includes(marker), marker);
  assert.match(widgets, /prefers-reduced-motion/, 'reveals are off for reduced motion');
  assert.ok(readFileSync(join(root, 'template-loader.js'), 'utf8').includes('/template-widgets.js'));
});

test('wording is validated and stored by the server, and returned on the public page', async () => {
  const { validateWeddingInput, publicWeddingProjection } = await import('../../functions/_shared/api.js');
  const ok = validateWeddingInput({ title: 'A', templateId: LAUNCH_TEMPLATE_IDS[0], copy: { cta: '  Hello  ', story_lead: '' } }, { create: true });
  assert.deepEqual(ok.content.copy, { cta: 'Hello' });
  assert.throws(() => validateWeddingInput({ title: 'A', templateId: LAUNCH_TEMPLATE_IDS[0], copy: { 'bad key': 'x' } }, { create: true }));
  assert.throws(() => validateWeddingInput({ title: 'A', templateId: LAUNCH_TEMPLATE_IDS[0], copy: ['x'] }, { create: true }));
  assert.throws(() => validateWeddingInput({ title: 'A', templateId: LAUNCH_TEMPLATE_IDS[0], copy: { cta: 5 } }, { create: true }));
  const pub = publicWeddingProjection({ slug: 's', title: 'A', content: { copy: { cta: 'Hi', evil: 3, 'B x': 'y' }, secret: 'no' }, sections: [] });
  assert.deepEqual(pub.content.copy, { cta: 'Hi' });
  assert.equal(pub.content.secret, undefined);
});

// The RSVP section: online replies by default, a contact number, nothing, or closed.
for (const { manifest: t } of list) {
  test(`${t.id}: RSVP section follows the chosen mode`, () => {
    const { renderPackagedTemplate } = renderer();
    const base = { title: 'Asha & Ravi', date: '2027-02-14' };
    const run = (preferences, extra = {}) => stripped(renderPackagedTemplate({ ...base, ...extra, preferences }, { packaged: t.id }));
    const number = { type: 'whatsapp', value: '+91 98765 43210' };

    const online = run({});
    assert.match(online, /<button type="button" class="[a-z]+-rsvp-open" data-rsvp-open/);
    assert.match(online, /data-rsvp-config="[^"]*&quot;mode&quot;:&quot;count&quot;/);
    assert.doesNotMatch(online, /wa\.me|not open yet|Replies are closed/);
    assert.match(run({ rsvp: 'rsvp' }), /&quot;mode&quot;:&quot;rsvp&quot;/);
    assert.match(run({ rsvpMaxParty: 4 }), /&quot;maxParty&quot;:4/);

    // Several events with ids: the form asks which ones. One event: it does not.
    const ev = (id, title) => ({ id, title, visible: true, date: '2027-02-14' });
    assert.match(run({}, { functions: [ev('a', 'First'), ev('b', 'Second')] }), /&quot;events&quot;:\[\{&quot;id&quot;:&quot;a&quot;,&quot;title&quot;:&quot;First&quot;/);
    assert.match(run({}, { functions: [ev('a', 'First')] }), /&quot;events&quot;:\[\]/);

    // Switched off or past the reply-by date: closed, with the number when there is one. No button.
    for (const closedPrefs of [{ rsvpOpen: false }, { rsvpReplyBy: '2020-01-01' }]) {
      const closed = run({ ...closedPrefs, rsvpContact: number });
      assert.match(closed, /Replies are closed\. To reach the couple:/);
      assert.match(closed, /href="https:\/\/wa\.me\/919876543210"/);
      assert.doesNotMatch(closed, /data-rsvp-open/);
      assert.match(run(closedPrefs), /Replies are closed\./);
    }
    assert.match(run({ rsvpReplyBy: '2999-01-01' }), /data-rsvp-open/);

    // Contact details only.
    const whatsapp = run({ rsvp: 'contact', rsvpContact: number });
    assert.match(whatsapp, /href="https:\/\/wa\.me\/919876543210"/);
    assert.match(whatsapp, /To reply, contact the couple:/);
    assert.doesNotMatch(whatsapp, /data-rsvp-open|not open yet/i);
    assert.match(run({ rsvp: 'contact', rsvpContact: { type: 'phone', value: '+44 20 7946 0958' } }), /href="tel:\+442079460958"/);
    for (const bad of [null, { type: 'whatsapp', value: '' }, { type: 'whatsapp', value: '12' }, { type: 'email', value: 'a@b.co' }]) {
      assert.doesNotMatch(run({ rsvp: 'contact', rsvpContact: bad }), /wa\.me|tel:|data-rsvp-open/i);
    }
    assert.doesNotMatch(run({ rsvp: 'contact', rsvpContact: { type: 'whatsapp', value: '"><script>1234567' } }), /<script/i);

    // No response form: nothing about replies.
    assert.doesNotMatch(run({ rsvp: 'none', rsvpContact: number }), /data-rsvp-open|wa\.me|Replies are closed/);
  });
}

test('the editor preview marks names and the closing note as click-to-edit; the published page does not', () => {
  const ctx = renderer();
  const project = { ...sampleOf('minimalist'), title: 'Ava & Ben', message: 'Please join us' };
  const t = { packaged: 'minimalist' };
  const editor = ctx.renderPackagedTemplate(project, t, { sample: false, editable: true });
  assert.match(editor, /<span data-edit="title" data-raw="Ava &amp; Ben">Ava &amp; Ben<\/span>/);
  assert.match(editor, /<span data-edit="message" data-raw="Please join us">Please join us<\/span>/);
  const published = ctx.renderPackagedTemplate(project, t, { sample: false });
  assert.equal(published.includes('data-edit'), false);
  assert.match(published, /Ava &amp; Ben/);
});

test('text typed into a click-to-edit field is escaped, so it cannot inject markup', () => {
  const ctx = renderer();
  const project = { ...sampleOf('minimalist'), title: '<img src=x onerror=alert(1)>', message: '' };
  const editor = ctx.renderPackagedTemplate(project, { packaged: 'minimalist' }, { sample: false, editable: true });
  assert.equal(editor.includes('<img src=x'), false);
  assert.match(editor, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('the hosts line is click-to-edit; an uppercased line keeps its typed text for editing', () => {
  const ctx = renderer();
  const project = { ...sampleOf('minimalist'), title: 'Ava & Ben', hosts: 'Mr and Mrs Shah' };
  const editor = ctx.renderPackagedTemplate(project, { packaged: 'minimalist' }, { sample: false, editable: true });
  // Shown in capitals, but the field keeps the value as the couple typed it.
  assert.match(editor, /<span data-edit="hosts" data-raw="Mr and Mrs Shah">MR AND MRS SHAH<\/span>/);
  const published = ctx.renderPackagedTemplate(project, { packaged: 'minimalist' }, { sample: false });
  assert.equal(published.includes('data-edit'), false);
  assert.match(published, /MR AND MRS SHAH/);
});

test('headings and eyebrows are click-to-edit as wording, keeping their typed text (including *emphasis*)', () => {
  const ctx = renderer();
  const project = { ...sampleOf('minimalist'), title: 'Ava & Ben', copy: { invitation_title: 'Join *us* today' } };
  const t = { packaged: 'minimalist' };
  const editor = ctx.renderPackagedTemplate(project, t, { sample: false, editable: true });
  assert.match(editor, /<span data-edit="copy:invitation_title" data-raw="Join \*us\* today">Join <em>us<\/em> today<\/span>/);
  assert.match(editor, /<span data-edit="copy:eyebrow" data-raw="[^"]+">[^<]+<\/span>/);
  const published = ctx.renderPackagedTemplate(project, t, { sample: false });
  assert.equal(published.includes('data-edit'), false);
  assert.match(published, /Join <em>us<\/em> today/);
});

test('location, events, date and story are click-to-edit in the editor only, and keep their saved values', () => {
  const ctx = renderer();
  const project = {
    ...sampleOf('minimalist'), title: 'Ava & Ben', date: '2027-06-19', location: 'The Garden Estate, Kent',
    story: 'We met in March.\n\nWe married in June.',
    functions: [{ id: 'ev-1', title: 'Mehndi', date: '2027-06-18', time: '16:00', venue: 'Rose Hall', visible: true }]
  };
  const t = { packaged: 'minimalist' };
  const editor = ctx.renderPackagedTemplate(project, t, { sample: false, editable: true });
  assert.match(editor, /<span data-edit="date" data-raw="2027-06-19"[^>]*>JUNE 19, 2027<\/span>|<span data-edit="date" data-raw="2027-06-19"[^>]*>[^<]*<\/span>/);
  assert.match(editor, /<span data-edit="location:venue" data-raw="The Garden Estate" data-other="Kent">The Garden Estate<\/span>/);
  assert.match(editor, /<span data-edit="location:place" data-raw="Kent" data-other="The Garden Estate">Kent<\/span>/);
  assert.match(editor, /<span data-edit="event:title" data-raw="Mehndi" data-id="ev-1">Mehndi<\/span>/);
  assert.match(editor, /<span data-edit="event:venue" data-raw="Rose Hall" data-id="ev-1">Rose Hall<\/span>/);
  assert.match(editor, /<span data-edit="storyCopy" data-multiline="1" data-raw="We met in March\.\n\nWe married in June\.">/);
  const published = ctx.renderPackagedTemplate(project, t, { sample: false });
  assert.equal(published.includes('data-edit'), false);
  assert.equal(published.includes('data-multiline'), false);
  assert.match(published, /Rose Hall/);
  assert.match(published, /We met in March\./);
});

test('the hero names are click-to-edit as two halves that save together', () => {
  const ctx = renderer();
  const project = { ...sampleOf('minimalist'), title: 'Ava & Ben' };
  const editor = ctx.renderPackagedTemplate(project, { packaged: 'minimalist' }, { sample: false, editable: true });
  assert.match(editor, /<span data-edit="names:first" data-raw="Ava" data-other="Ben">Ava<\/span>/);
  assert.match(editor, /<span data-edit="names:second" data-raw="Ben" data-other="Ava">Ben<\/span>/);
  const published = ctx.renderPackagedTemplate(project, { packaged: 'minimalist' }, { sample: false });
  assert.equal(published.includes('data-edit'), false);
});

for (const entry of list) {
  const id = entry.id || entry.manifest?.id;
  test(`${id}: the editor preview marks its text for click-to-edit and the published page has none`, () => {
    const ctx = renderer();
    const project = {
      ...sampleOf(id), title: 'Ava & Ben', date: '2027-06-19', location: 'The Garden Estate, Kent', message: 'Please join us',
      hosts: 'Mr and Mrs Shah', story: 'We met in March.',
      functions: [{ id: 'ev-1', title: 'Mehndi', date: '2027-06-18', time: '16:00', venue: 'Rose Hall', visible: true }]
    };
    const t = { packaged: id };
    const editor = ctx.renderPackagedTemplate(project, t, { sample: false, editable: true });
    const kinds = new Set([...editor.matchAll(/data-edit="([^"]+)"/g)].map(m => m[1].split(':')[0] === 'copy' ? 'copy' : m[1]));
    for (const wanted of ['names:first', 'date', 'storyCopy', 'copy', 'event:title', 'event:venue', 'message']) {
      assert.ok(kinds.has(wanted), `${id} should mark ${wanted}; found ${[...kinds].join(', ')}`);
    }
    assert.ok(kinds.has('location:venue') || kinds.has('location'), `${id} should mark the location`);
    // Nothing clickable (buttons, links) and no attribute may carry an edit span.
    assert.equal(/<(button|a)\b[^>]*>[^<]*<span data-edit/.test(editor), false, `${id}: a button or link contains an edit span`);
    assert.equal(/="[^"]*<span data-edit/.test(editor), false, `${id}: an attribute contains an edit span`);
    assert.equal((editor.match(/data-add-event/g) || []).length, 1, `${id} should offer one "+ Add an event" button`);
    const published = ctx.renderPackagedTemplate(project, t, { sample: false });
    assert.equal(published.includes('data-edit'), false);
    assert.equal(published.includes('data-multiline'), false);
    assert.equal(published.includes('data-add-event'), false);
    assert.match(published, /Rose Hall/);
  });

  test(`${id}: the example events shown before the couple adds their own are not editable, and still offer "+ Add an event"`, () => {
    const ctx = renderer();
    const project = { ...sampleOf(id), title: 'Ava & Ben', functions: [] };
    const editor = ctx.renderPackagedTemplate(project, { packaged: id }, { sample: true, editable: true });
    assert.equal(editor.includes('data-edit="event:'), false, `${id}: an example event is editable`);
    // They still show their wording: an empty title would leave blank rows in the editor preview.
    const exampleTitles = ((entry.manifest || {}).example || {}).events?.map(e => e.title) || [];
    assert.ok(exampleTitles.length > 0, `${id}: no example events found to check`);
    for (const title of exampleTitles) assert.ok(editor.includes(title.replace(/&/g, '&amp;')), `${id}: the example event "${title}" is missing from the editor preview`);
    assert.equal((editor.match(/data-add-event/g) || []).length, 1, `${id} should offer "+ Add an event" beside the example events`);
  });
}

test('Velvet Reveal: the video opening is drawn only when asked for, waits for a click on the template page, and never in the editor', () => {
  const { renderPackagedTemplate } = renderer();
  const t = { id: 'velvet-reveal', packaged: 'velvet-reveal' };
  const project = { ...sampleOf('velvet-reveal') };
  const plain = renderPackagedTemplate(project, t);
  assert.doesNotMatch(plain, /data-intro\b/, 'no opening unless the page asks for one');
  assert.doesNotMatch(plain, /data-intro-replay/);
  const play = renderPackagedTemplate(project, t, { intro: 'play' });
  assert.match(play, /data-intro data-intro-manual/);
  assert.match(play, /data-intro-open/);
  assert.match(play, /data-src-wide="\/templates\/velvet-reveal\/assets\/opening-wide\.mp4"/);
  assert.match(play, /data-src-tall="\/templates\/velvet-reveal\/assets\/opening-tall\.mp4"/);
  assert.doesNotMatch(play, /<video[^>]*\ssrc=/, 'only the video that fits the screen is downloaded, chosen by the platform');
  assert.doesNotMatch(play, /data-wait|data-intro-start/);
  assert.match(play, /data-intro-replay/, 'the closing offers to replay it');
  const wait = renderPackagedTemplate(project, t, { intro: 'wait' });
  assert.match(wait, /data-wait/);
  assert.match(wait, /data-intro-start/);
  const editor = renderPackagedTemplate(project, t, { intro: 'play', editable: true });
  assert.doesNotMatch(editor, /data-intro\b/, 'the editor preview never plays the opening');
  assert.match(editor, /data-scratched/, 'the editor shows the date, not the foil');
  assert.match(play, /data-scratch(?!ed)/);
  assert.doesNotMatch(play, /data-scratched/);
});

test('the scratch foil and the video opening are platform behaviour: the widget draws the canvas and plays the video', () => {
  const widgets = readFileSync(join(root, 'template-widgets.js'), 'utf8');
  assert.match(widgets, /data-scratch-canvas/);
  assert.match(widgets, /data-intro-open/);
  assert.match(widgets, /video\.play/);
  assert.doesNotMatch(readFileSync(join(root, 'templates/velvet-reveal/template.html'), 'utf8'), /<canvas|<script/);
});

for (const { manifest } of loadTemplates()) {
  test(`${manifest.id}: has background music that exists, and the sound button is drawn only where guests (or the template page) hear it`, () => {
    const { renderPackagedTemplate } = renderer();
    assert.ok(manifest.music && /^\/assets\/music\/[\w-]+\.mp3$/.test(manifest.music.src), 'the manifest names its track');
    assert.ok(existsSync(join(root, manifest.music.src)), `${manifest.music.src} exists`);
    assert.ok(manifest.music.volume > 0 && manifest.music.volume <= 0.6, 'a gentle volume');
    const t = { id: manifest.id, packaged: manifest.id };
    const project = { ...sampleOf(manifest.id) };
    const guests = renderPackagedTemplate(project, t, { sound: true });
    assert.match(guests, /<button type="button" data-sound-toggle data-sound="off" aria-pressed="false" aria-label="Turn the music on"/);
    assert.ok(guests.includes(`data-sound-src="${manifest.music.src}"`));
    assert.equal((guests.match(/data-sound-toggle/g) || []).length, 1);
    assert.doesNotMatch(renderPackagedTemplate(project, t), /data-sound/, 'thumbnails and plain renders have no button');
    assert.doesNotMatch(renderPackagedTemplate(project, t, { sound: true, editable: true }), /data-sound/, 'the editor preview is silent');
    assert.doesNotMatch(guests, /<audio|autoplay/, 'the page never plays sound by itself; the widget waits for a touch');
  });
}

test('the music players are platform behaviour: the sound button is styled for every template, and the widget starts the track only after a touch', () => {
  const widgets = readFileSync(join(root, 'template-widgets.js'), 'utf8');
  assert.match(widgets, /"pointerdown", "pointerup", "touchend", "click", "keydown"/);
  assert.match(widgets, /invitestudio-sound/);
  const css = readFileSync(join(root, 'templates/_shared/sound.css'), 'utf8');
  for (const { manifest, css: scoped } of loadTemplates()) assert.ok(scoped.includes(`.${manifest.root} [data-sound-toggle]`), `${manifest.id} carries the button styles`);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /position:\s*fixed|\d(vw|vh)\b/);
});

// Photos: a couple who uploads one picture must see it, in the editor and on the published page, whatever the design.
// (A design that needs two gallery pictures used to show nothing for one, and Velvet Reveal had no place for photos at all.)
const WEDDING = 'aaaaaaaa-0000-4000-8000-000000000000';
const photo = n => ({ id: `0000000${n}-0000-4000-8000-000000000000`, alt: '', data: `/media/w/${WEDDING}/0000000${n}-0000-4000-8000-000000000000-full.webp`, thumb: `/media/w/${WEDDING}/0000000${n}-0000-4000-8000-000000000000-thumb.webp` });
for (const { manifest } of list) {
  const id = manifest.id;
  const base = () => ({ ...sampleOf(id), title: 'Ava & Ben', date: '2027-06-19', location: 'Hall, Kochi' });

  test(`${id}: one uploaded photo shows in the editor preview and on the published page`, () => {
    const ctx = renderer();
    const t = { packaged: id };
    const project = { ...base(), photos: [photo(1)] };
    const editor = ctx.renderPackagedTemplate(project, t, { sample: true, editable: true });
    const published = ctx.renderPackagedTemplate(project, t, {});
    const needle = '00000001-0000-4000-8000-000000000000';
    assert.ok(editor.includes(needle), `${id}: the editor preview does not show the photo`);
    assert.ok(published.includes(needle), `${id}: the published page does not show the photo`);
  });

  test(`${id}: after the first photo, the editor still offers a place to add the next one`, () => {
    const ctx = renderer();
    const editor = ctx.renderPackagedTemplate({ ...base(), photos: [photo(1)] }, { packaged: id }, { sample: true, editable: true });
    assert.ok(/data-photo-add/.test(editor), `${id}: no upload tile is left after the first photo`);
  });

  test(`${id}: a photo is never lost because the story or the events were left empty (the published page leaves those sections out)`, () => {
    const ctx = renderer();
    const bare = { title: 'Ava & Ben', story: '', functions: [], photos: [photo(1), photo(2)] };
    const published = ctx.renderPackagedTemplate(bare, { packaged: id }, {});
    for (const p of bare.photos) assert.ok(published.includes(p.id), `${id}: photo ${p.id.slice(0, 8)} is missing when no story or events are written`);
  });

  test(`${id}: the published page has no upload tiles, and every photo the couple added shows`, () => {
    const ctx = renderer();
    const photos = [photo(1), photo(2), photo(3), photo(4)];
    const published = ctx.renderPackagedTemplate({ ...base(), photos }, { packaged: id }, {});
    assert.equal(/data-photo-add/.test(published), false);
    for (const p of photos) assert.ok(published.includes(p.id), `${id}: photo ${p.id.slice(0, 8)} is missing from the published page`);
  });
}

test('the template page sample is marked, so its sound always starts on the first tap; a guest\'s own invitation is not', () => {
  const ctx = renderer();
  const t = { packaged: 'velvet-reveal' };
  const project = { ...sampleOf('velvet-reveal'), title: 'Ava & Ben' };
  const demo = ctx.renderPackagedTemplate(project, t, { sample: true, sound: true });
  const guest = ctx.renderPackagedTemplate(project, t, { sound: true });
  assert.match(demo, /data-sound-toggle data-sound-demo /);
  assert.ok(guest.includes('data-sound-toggle') && !guest.includes('data-sound-demo'));
});

test('the sound choice is kept for the visit only (session storage) everywhere, so music is on by default on every new visit', () => {
  const widgets = readFileSync(join(root, 'template-widgets.js'), 'utf8');
  assert.match(widgets, /function soundStore\(\) \{ try \{ return window\.sessionStorage; \}/);
  assert.doesNotMatch(widgets, /localStorage\.setItem\(SOUND_KEY/, 'an "off" is never kept for good');
  assert.match(widgets, /soundAudio\.preload = "auto"/, 'the track is fetched before the first touch');
});

test('the two names are told apart by a sign or by "and", "weds", "wed", "marries" or a lower-case x', () => {
  const ctx = renderer();
  const halves = title => {
    const out = ctx.renderPackagedTemplate({ ...sampleOf('minimalist'), title }, { packaged: 'minimalist' }, { sample: false, editable: true });
    const m = /data-edit="names:first" data-raw="([^"]*)" data-other="([^"]*)"/.exec(out);
    return m ? [m[1], m[2]] : null;
  };
  for (const title of ['Anna & Ben', 'Anna&Ben', 'Anna + Ben', 'Anna × Ben', 'Anna and Ben', 'ANNA AND BEN', 'Anna weds Ben', 'Anna Weds Ben', 'Anna wed Ben', 'Anna weds to Ben', 'Anna marries Ben', 'Anna x Ben']) {
    assert.deepEqual(halves(title), [title.toUpperCase() === title ? 'ANNA' : 'Anna', title.toUpperCase() === title ? 'BEN' : 'Ben'], title);
  }
  // Longer names keep their words; more than two names keep the rest together.
  assert.deepEqual(halves('Mary Jane Watson weds Peter Parker'), ['Mary Jane Watson', 'Peter Parker']);
  assert.deepEqual(halves('Anna & Ben & Cleo'), ['Anna', 'Ben &amp; Cleo']);
  // Words that only contain the separators, a capital X (an initial) and a single name are not split.
  assert.deepEqual(halves('Brandon Edwards'), ['Brandon Edwards', '']);
  assert.deepEqual(halves('Malcolm X'), ['Malcolm X', '']);
  assert.deepEqual(halves('Malcolm X Little'), ['Malcolm X Little', '']);
  assert.deepEqual(halves('Wedmore Sandy'), ['Wedmore Sandy', '']);
});

test('a photo goes where it was added: the gallery stays the gallery, and a cover photo fills the cover', () => {
  const ctx = renderer();
  const pic = n => `https://example.com/photo-${n}.webp`;
  const render = (id, photos, extra = {}) => ctx.renderPackagedTemplate({ ...sampleOf(id), ...extra, photos }, { packaged: id }, { sample: false });
  const at = (out, n) => out.indexOf(pic(n));
  // Minimalist has one large picture, the cover (hero), drawn before the gallery.
  const gallerySection = out => out.indexOf('photo-grid');
  const onlyGallery = render('minimalist', [{ data: pic(1), slot: 'gallery' }, { data: pic(2), slot: 'gallery' }]);
  assert.ok(at(onlyGallery, 1) > gallerySection(onlyGallery), 'a gallery photo is not the cover');
  assert.ok(at(onlyGallery, 2) > gallerySection(onlyGallery));
  const withCover = render('minimalist', [{ data: pic(1), slot: 'gallery' }, { data: pic(2), slot: 'hero' }]);
  assert.ok(at(withCover, 2) > -1 && at(withCover, 2) < gallerySection(withCover), 'the cover photo fills the cover');
  assert.ok(at(withCover, 1) > gallerySection(withCover), 'the gallery photo stays in the gallery');
  assert.equal(withCover.split(pic(2)).length - 1, 1, 'the cover photo is not repeated in the gallery');
  // A second photo for the same spot goes to the gallery.
  const twoCovers = render('minimalist', [{ data: pic(1), slot: 'hero' }, { data: pic(2), slot: 'hero' }]);
  assert.ok(at(twoCovers, 1) < gallerySection(twoCovers));
  assert.ok(at(twoCovers, 2) > gallerySection(twoCovers));
  // Photos with no place (added before places existed) keep the old rule: the first fills the cover, the rest go to the gallery.
  const legacy = render('minimalist', [{ data: pic(1) }, { data: pic(2) }]);
  assert.ok(at(legacy, 1) < gallerySection(legacy));
  assert.ok(at(legacy, 2) > gallerySection(legacy));
  // A photo for a spot the design does not have goes to the gallery as well (Modern Heritage has no cover picture).
  const noSpot = render('modern-heritage', [{ data: pic(1), slot: 'hero' }]);
  assert.ok(at(noSpot, 1) > -1);
  // Mixed: a legacy photo fills a spot that is still empty, and does not take a spot that was filled on purpose.
  const mixed = render('minimalist', [{ data: pic(1) }, { data: pic(2), slot: 'hero' }]);
  assert.ok(at(mixed, 2) < gallerySection(mixed));
  assert.ok(at(mixed, 1) > gallerySection(mixed));
});

test('in the editor an empty cover, story or venue picture offers its own add button, and a filled one does not', () => {
  const ctx = renderer();
  const editor = (id, photos) => ctx.renderPackagedTemplate({ ...sampleOf(id), photos }, { packaged: id }, { sample: false, editable: true });
  const spots = out => [...out.matchAll(/<button type="button" data-photo-add="(hero|story|venue)"/g)].map(m => m[1]);
  assert.deepEqual(spots(editor('minimalist', [])), ['hero']);
  assert.deepEqual(spots(editor('minimalist', [{ data: 'https://example.com/c.webp', slot: 'hero' }])), []);
  assert.deepEqual(spots(editor('minimalist', [{ data: 'https://example.com/g.webp', slot: 'gallery' }])), ['hero'], 'a gallery photo does not use up the cover');
  assert.deepEqual(spots(editor('cinematic', [])).sort(), ['hero', 'story', 'venue']);
  // The published page never has an add button.
  const published = ctx.renderPackagedTemplate({ ...sampleOf('minimalist'), photos: [] }, { packaged: 'minimalist' }, { sample: false });
  assert.equal(published.includes('data-photo-add'), false);
});

// Everything a couple fills in about an event or the hosts must reach the page, in every design, in the editor preview and on the published page.
for (const { manifest: t } of list) {
  test(`${t.id}: every detail of an event is shown (time range, description, dress code, notes), and the hosts line`, () => {
    const { renderPackagedTemplate } = renderer();
    const event = { id: 'e1', title: 'Sangeet Night', visible: true, date: '2027-03-14', time: '18:30', endTime: '22:30', venue: 'Puthencruz Hall',
      description: 'Bring your dancing shoes.\nSnacks from 6.', dressCode: 'Pastel colours', parking: 'Use the north gate', accommodation: 'Rooms at the Grand', accessibility: 'Step-free entrance',
      directionsUrl: 'https://maps.google.com/?q=Puthencruz' };
    const project = { title: 'Asha & Ravi', date: '2027-03-14', location: 'Kochi', hosts: 'With our families', functions: [event] };
    for (const opts of [undefined, { sample: true, editable: true }]) {
      const out = stripped(renderPackagedTemplate(project, { packaged: t.id }, opts));
      const where = `${t.id} ${opts ? 'editor' : 'published'}`;
      assert.match(out, /6:30 PM\s*(–|&ndash;)\s*10:30 PM/, `${where}: start and end time`);
      assert.match(out, /Bring your dancing shoes\.<br>Snacks from 6\./, `${where}: description, line breaks kept`);
      for (const text of ['Pastel colours', 'Use the north gate', 'Rooms at the Grand', 'Step-free entrance', 'Puthencruz Hall', 'q=Puthencruz']) assert.ok(out.includes(text), `${where}: ${text}`);
      for (const label of ['Dress code', 'Parking', 'Travel and stays', 'Access']) assert.ok(out.includes(`<b>${label}</b>`), `${where}: label ${label}`);
      assert.ok(out.toUpperCase().includes('WITH OUR FAMILIES'), `${where}: the hosts line (some designs print it in capitals)`);
    }
  });
  test(`${t.id}: an event with no description or notes draws no empty details block, and typed text is escaped`, () => {
    const { renderPackagedTemplate } = renderer();
    const plain = stripped(renderPackagedTemplate({ title: 'Asha & Ravi', date: '2027-03-14', functions: [{ id: 'e1', title: 'Ceremony', visible: true, date: '2027-03-14' }] }, { packaged: t.id }));
    assert.ok(!plain.includes('data-details'), `${t.id}: no empty block`);
    const risky = stripped(renderPackagedTemplate({ title: 'Asha & Ravi', date: '2027-03-14', functions: [{ id: 'e1', title: 'Ceremony', visible: true, date: '2027-03-14', description: '<img src=x onerror=alert(1)>', dressCode: '"><script>1</script>' }] }, { packaged: t.id }));
    assert.ok(!/<img src=x|<script>1/.test(risky), `${t.id}: markup typed into details is escaped`);
    assert.ok(risky.includes('&lt;img src=x'), `${t.id}: ...and shown as text`);
  });
  test(`${t.id}: the design puts {{details}} once in each event, just before the calendar button`, () => {
    const source = readFileSync(join(root, 'templates', t.id, 'template.html'), 'utf8');
    assert.equal(source.split('{{details}}').length - 1, 1, 'one {{details}}');
    assert.ok(source.includes('{{details}}{{calendar}}') || /\{\{details\}\}\s*\{\{calendar\}\}/.test(source), '{{details}} comes right before {{calendar}}');
  });
}

test('design options: the couple\'s choice is used, anything the template does not offer falls back to its default', () => {
  const { renderPackagedTemplate } = renderer();
  const t = { id: 'the-ring', packaged: 'the-ring' };
  const base = { ...sampleOf('the-ring') };
  const chosen = renderPackagedTemplate({ ...base, design: { metal: 'rose', stone: 'none', backdrop: 'blush' } }, t);
  assert.match(chosen, /data-opt-metal="rose" data-opt-stone="none" data-opt-backdrop="blush"/);
  assert.match(chosen, /ring-rose-none\.webp/);
  assert.match(chosen, /data-metal="rose"/);
  const odd = renderPackagedTemplate({ ...base, design: { metal: 'titanium', backdrop: '"><script>' } }, t);
  assert.match(odd, /data-opt-metal="gold" data-opt-stone="diamond" data-opt-backdrop="velvet"/);
  assert.doesNotMatch(odd, /<script>/);
  // The engraving inside the band is the couple's names and date.
  assert.match(renderPackagedTemplate({ ...base, title: 'Asha & Ravi', date: '2027-02-14' }, t), /data-engrave="Asha &amp; Ravi · 14 · FEB · 2027"/);
});

test('loops know each item\'s place and the list\'s length, and {{count:list}} counts a list', () => {
  const { renderPackagedTemplate } = renderer();
  const t = { id: 'the-ring', packaged: 'the-ring' };
  const project = { ...sampleOf('the-ring'), functions: [
    { id: 'e1', title: 'Mehndi', date: '2027-02-13', visible: true },
    { id: 'e2', title: 'Wedding', date: '2027-02-14', visible: true },
    { id: 'e3', title: 'Party', date: '2027-02-14', visible: true }
  ] };
  const html = renderPackagedTemplate(project, t, { sample: true });
  // Each event gets its own scroll timeline, and the list beside the ring follows it.
  for (const n of ['01', '02', '03']) assert.equal(html.split(`--rg-ev${n}`).length - 1, 3, `event ${n}: its card, its place in the list and its timeline`);
  assert.match(html, /03 \/ 03/);
  assert.match(html, /style="--n:\d+"/);
  assert.match(html, /style="--i:0"/);
});
