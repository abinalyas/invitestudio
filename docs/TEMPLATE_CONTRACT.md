# Template contract (draft for review)

Status: **draft, for review. Nothing in the app changes with this document.**

This describes how fully designed website templates (the four reference designs below, and later ones)
become editable in InviteStudio, and how we keep every template looking its best while couples only
change their content.

Scope decisions already made (from the product owner):

- The four reference templates are the launch set, with the fairy tale one last.
- Fewer than 10 templates in total, so manifests stay small and hand-written.
- A template always looks its best: couples change content and photos, never layout (this extends
  `docs/PRODUCT_DECISIONS.md` section 5).
- A missing photo gets a tasteful designed fallback, not an empty hole and not a stock photo of strangers.
- No Malayalam or other non-Latin text in names or venues for now.
- The time zone is fixed to India for now. A time zone choice comes later, and nothing in this contract should
  need to change when it does.

## 1. Principles

1. **Content and design are separate.** Content is what the couple provides. Design is what the template does with it.
   The same content must work in every template.
2. **One content model for all templates.** A template may use less of it. It may not invent fields of its own.
   Anything a template needs that is not in the model is either a new field for everyone, or template copy (section 6).
3. **Templates are curated.** A template decides its own layout, order, colours and fonts. Couples can show or
   hide the optional sections the template offers, and nothing else about the layout.
4. **Never invent facts.** No made-up times, venues or names. When something is unknown the template shows its own
   "to be announced" wording, or the row disappears.
5. **Platform-owned behaviour, template-owned looks.** Countdown, menu, scroll reveals, the RSVP form and the map link
   are built once and styled by each template. A template never ships its own script.
6. **The preview and the published page are the same code path**, as they are today, so they cannot differ.

## 2. The reference templates

| | Fairy tale ("Once Upon Our Forever") | Cinematic | Minimalist | Modern heritage |
|---|---|---|---|---|
| Source | 1 HTML file, inline CSS and JS | HTML, CSS, JS | HTML, CSS, JS | HTML, CSS, JS |
| Imagery | 6 MB of PNG artwork, no photos | 4 photos used in 8 places | 4 photos (hot-linked) | 7 SVGs and a paper texture, no photos |
| Style | Pastel, script type, layered artwork | Dark, film-like, full-bleed photography | Light, editorial, large serif type | Ivory, forest green, botanical stationery |
| Opening | Intro screen ("Enter our fairytale") | None | None | Announcement bar |
| Led by | Art | Photos | Photos | Art |
| Fonts | Cormorant Garamond, DM Sans, Great Vibes | Cormorant Garamond, Manrope | DM Serif Display, Inter | Cormorant Garamond, Libre Baskerville |
| Special behaviour | Petals while scrolling, auto-closing intro | Scroll reveals | Sticky header | Scroll reveals |

## 3. Content model v1

Every field below is what the couple provides, or what is derived from it. "Today" says where it lives now.

| Field | Format | Today | Change needed |
|---|---|---|---|
| Names | One text field, for example `Meera & Abin` | `title` (and `name`) | None to storage. **Derive** `first`, `second` and `connector` by splitting on the first ` & ` or ` and `. A single name (a celebration title) must work in every template. |
| Date | `YYYY-MM-DD` | `event_date` | None. Each template picks how to show it (see section 3.1). |
| Venue | `Venue, Town, Region` text | `location` | **Derive** `venue` (first part) and `place` (the rest). Optional map link: the first event's directions link, else a map search built from the location. |
| Hosts line | One short line | `hosts` | None. Templates show it as "Together with their families" style text. |
| Welcome note | Short text | `message` | None. |
| Story | Paragraphs | `story` | None. |
| Story heading | Short text | `preferences.storyTitle` | None. |
| Events | List of title, date, time, end time, venue, description, dress code, directions link, parking, stays, access, visible | `functions` (in `content`) | None. A template shows the first N it has room for, and the editor says so. |
| Photos | Library of images, each with alt text | `content.gallery.photos` (up to 4, local only for now) | **Photo storage** and more than 4 photos (section 5). |
| Template copy | Section titles, kickers, hero headline, sign-off, closing line | Not stored | **New**: `content.copy`, a map of copy keys to text (section 6). |
| Section visibility | Show or hide per section | `sections` | Registry gains new section ids (section 4). |
| Guest responses | Name, attending, guests, dietary note, message | `preferences.rsvp` (a mode only) | Built: a Reply button (`data-rsvp-open`) that the platform turns into a form; see `docs/RSVP_PLAN.md`.|

### 3.1 Date and time

- Store one date, as today. Events may carry a time of their own.
- The countdown target is the first visible event that has a time, else **00:00 on the date**, in `Asia/Kolkata`.
  A `timezone` value will be added later (default `Asia/Kolkata`). The widget takes a time zone as input from day one,
  so nothing needs to change when it is added.
- Formats a template may ask for: weekday, day, day with zero, month name, month number, year, in upper or normal case.
  Examples seen in the references: `24 AUGUST 2027`, `August 24, 2027`, `24 · 08 · 2027`, `24.08.2027`, a large `24`.
- No template may hard-code a date or a time. (Today each one does, and one counts down to an invented 10:00 AM.)

### 3.2 Names

- The "&" is the template's to style. Templates that put the names on two lines break after the connector.
- Initials for monograms are derived from the names. The references bake `M`, `A` and the date into SVG files
  (`monogram.svg`, `wedding-crest.svg`, `wedding-stamp.svg`, `envelope.svg`). Those become templated SVGs that
  take initials, names and date, so they update when the couple edits.

## 4. Sections

The registry today has `hero`, `welcome`, `story`, `functions`, `gallery`, `rsvp` and custom text sections.
The references need three more.

| Section id | Reads | Required | Empty rule |
|---|---|---|---|
| `hero` | names, date, venue, hosts line, hero headline, cover photo, countdown (optional) | Yes | Cover falls back (section 5.3) |
| `welcome` | welcome note, signature | No | Hide |
| `story` | story heading, story, story photos | No | Hide when there is no story |
| `countdown` **new** | date, time zone | No | Hide when there is no date |
| `functions` | events | No | Hide when there are no events |
| `venue` **new** | venue, place, map link, venue photo | No | Hide when there is no venue |
| `gallery` | photos with captions | No | Hide when there are no photos |
| `rsvp` | RSVP settings | No | A Reply button (online replies), the couple's number, or "Replies are closed"; markup comes from `rsvp_*` values (see `rsvp-view.js`) |
| `closing` **new** | names, date, closing line | Yes | Names only |

Templates may split one section across the page (for example the countdown inside the hero, or a date block in the
details). A template's manifest says which section ids it has and in which order.

## 5. Photos

### 5.1 Slots

A template does not have a "gallery". It has **photo slots**, named places where a photo goes.

| Template | Slots in the reference |
|---|---|
| Cinematic | `cover`, `story`, `banner`, `venue`, and 4 gallery tiles of different shapes (large, tall, small, wide). The 4 photos fill 8 places. |
| Minimalist | `cover`, `story-1`, `story-2`, `banner` |
| Fairy tale | None (art only). 5 art tiles in the gallery. |
| Modern heritage | None. An empty "memories to come" band. |

Each slot in a manifest has: an id, the section it belongs to, an aspect ratio, whether a caption shows, and what to show
when it is empty (section 5.3).

### 5.2 Assignment

- The couple uploads photos once, to a library.
- Photos fill the slots in order, matched by shape (a landscape photo goes to a wide slot, a portrait to a tall one).
  The couple can drag a photo to another slot, and can pick a focal point for the crop.
- **The same photo may fill several slots** (the cinematic reference does this). If there are fewer photos than slots,
  the template's reuse order decides, and slots with a fallback use it.
- Alt text and an optional caption are per photo.
- Limits to decide: library size (the data model today allows 4) and the largest image (today 1 MB, in the browser).
  Real storage, resizing to WebP and a size cap come with the photo storage work.

### 5.3 Fallbacks (the "tasteful fallback" decision)

A slot declares one of these for when it is empty:

| Fallback | What the guest sees | Used for |
|---|---|---|
| `backdrop` | A designed background from the template's palette (gradient, paper texture, soft light), with the couple's monogram or line art on it | The cover of photo-led templates (cinematic, minimalist) |
| `art` | The template's own illustration | Art-led templates, and decoration in photo-led ones |
| `shrink` | Fewer tiles, laid out for the number of photos that exist | Collages |
| `hide` | The slot, or the whole section, is not rendered | Banners, story photos, galleries |

Rules:

- **Stock photos of other people never appear on a published page.** The references use them (Unsplash photos of
  couples). They may appear in gallery thumbnails and sample previews only.
- **Editor-only hints.** In the editor preview, an empty slot shows a dashed "Add photo" hint. The hint is never published.
- Every photo-led template must have a designed `backdrop` for its cover, reviewed like any other part of the design.
- A template may declare a section as needing a minimum number of photos. With fewer, the section hides instead of
  looking sparse.

## 6. Template copy

Each template has its own voice: "Will you join us?", "Save your place", "Once Upon Our Forever", "A gathering of hearts".
These are **copy keys** with defaults in the manifest. The couple can override any of them in the editor
(stored in `content.copy`), and the editor shows the default as a hint, like the field hints it has today.

Examples of keys: `hero.headline`, `story.kicker`, `story.title`, `story.signoff`, `functions.title`,
`functions.unknownTime`, `venue.title`, `rsvp.title`, `rsvp.intro`, `closing.line`.

Rules:

- Copy defaults must be true for any couple. No names, places or dates inside default copy except through placeholders
  such as `{names}` and `{date}`.
- "Time unknown" and similar wording is a copy key per template (the references use "TIME TO BE ANNOUNCED",
  "COMING SOON", "DETAILS TO FOLLOW" and "TIME TO BE CONFIRMED").
- Copy is text only. The editor limits its length so it cannot break the design.

## 7. Manifest format

One small JSON file per template. This is the shape (the values are for modern heritage and are a sketch).

```json
{
  "id": "modern-heritage",
  "version": 1,
  "name": "Modern Heritage",
  "style": "Botanical",
  "led": "art",
  "tokens": { "background": "#f4eedf", "ink": "#433b32", "accent": "#34493a", "gold": "#a58b62" },
  "fonts": ["Cormorant Garamond", "Libre Baskerville"],
  "sections": [
    { "id": "hero",      "optional": false, "includes": ["countdown"] },
    { "id": "story",     "optional": true },
    { "id": "functions", "optional": true, "variant": "timeline", "max": 3 },
    { "id": "venue",     "optional": true, "variant": "card" },
    { "id": "rsvp",      "optional": true },
    { "id": "gallery",   "optional": true, "variant": "memories-band", "whenEmpty": "art" },
    { "id": "closing",   "optional": false }
  ],
  "slots": [],
  "copy": {
    "hero.headline": "Together with their families",
    "story.title": "Our Story",
    "functions.title": "A Day to Remember",
    "functions.unknownTime": "Coming soon",
    "rsvp.title": "Will you join us?",
    "closing.line": "Back to the beginning"
  },
  "intro": null
}
```

What the manifest controls:

- Which sections exist, their order and whether the couple may hide them.
- How many of a repeating thing it has room for (`max`), and the layout it uses for it (`variant`).
- Its photo slots (empty here), with their fallbacks.
- Its copy keys and defaults.
- Its fixed palette and fonts. There is **no palette or font editor for couples**.
- Whether it has an opening screen (the fairy tale one does).

The editor builds its panels from the manifest: it shows only the sections, photo slots and copy keys that template has.

## 8. Template package

```
templates/<id>/
  manifest.json
  template.html     markup with placeholders and data-* markers
  template.css      all rules scoped under one root class
  sample.json       the demo content (Meera & Abin) used for previews and thumbnails
  assets/           images (WebP), SVGs, self-hosted fonts
```

### 8.1 Markup conventions

- `data-field="names.first"` marks text filled from the content model. `data-copy="rsvp.title"` marks template copy.
  `data-slot="story-1"` marks a photo slot. `data-section="story"` marks a section (the editor already uses
  `data-section` to select a section when the preview is clicked).
- Photos go in as `<img>` with the slot's alt text. If a design needs a CSS background (the cinematic hero does), the
  slot sets a CSS variable instead.
- `data-widget="countdown"`, `"map"`, `"rsvp"` and `"menu"` mark where a platform widget goes.

### 8.2 Rules for template CSS and markup

1. Every rule is scoped under the template's root class. **No `body`, `html`, `:root` or global heading rules.**
   Tokens are CSS variables set on the root.
2. **No `100vh` or fixed positioning.** Inside the editor's device frame, viewport units measure the browser, not the frame.
   Use the root's own height, `sticky`, or container units.
3. **No in-page `#section` links.** Use `data-scroll-to="story"`, which the platform scrolls within the frame.
4. **No scripts, inline or linked.** Behaviour comes from the platform's shared widgets.
5. **No external hosts:** no Google Fonts links, no hot-linked images, no iframes. Fonts are self-hosted (WOFF2).
6. Responsive at 360, 768 and 1280 pixels, with a reduced-motion variant for every animation.
7. Contrast must pass the same checks the app's design tokens use.
8. Every couple-supplied value reaches the page escaped. Links are limited to safe schemes.
9. Weight budget: images in WebP, lazy-loaded below the fold, and a page weight limit per template (to be set from the
   first converted template). The fairy tale reference is 6 MB of PNG today.
10. No leftover placeholders: no `[Reception venue]`, no "replace before publishing" notes, no invented times.

## 9. Platform-owned behaviour

| Widget | Behaviour |
|---|---|
| `countdown` | From the date and time rule in section 3.1. Shows "Today is the day" afterwards. Hidden with no date. |
| `menu` | Header navigation generated from the sections that are shown. Mobile menu toggle. |
| `reveal` | Scroll reveals, off for reduced motion. One motion language for every template (`templates/_shared/motion.css`): `data-reveal` (rise), `fade`, `scale`, `soft` (blur-in, for headings and names), `left`/`right`, `draw` (rules), `curtain` (pictures). Stagger a group with `--rd` in .08 to .12s steps. Mark looping decoration `data-ambient` so reduced motion stops it. On the template page (`showcase`) the opening plays in full; in the editor what is already on screen stays still. |
| `icon` | `{{icon:name}}` draws the platform's line icons (arrows, chevron, menu, pin, clock, calendar, asterisk, sparkle, sparkle-line, heart, blossom, moon, dot). Never Unicode arrows or stars: they differ per phone and some become colour emoji. |
| `calendar` | `{{calendar}}` draws one "Add to calendar" button under an event; it adds the event to the guest's calendar in the way their device supports (see section 15.13). **Every design puts it once, at the end of each event inside `<!--each events-->`.** It draws nothing for an event with no date. |
| `details` | `{{details}}` draws what the couple wrote about an event: its description, then labelled lines for dress code, parking, travel and access. **Every design that lists events puts it once, in each event, just before `{{calendar}}`** (a test checks this). It takes the design's own font and colour (`templates/_shared/details.css`), draws nothing when the couple wrote nothing, and escapes the text. |
| `sample photos` | The template page (`showcase`) fills photo spots with sample photographs (`example.photoSet`, else the shared set in `packaged-templates.js`). Never in the editor, the setup steps or a published page. Empty tiles outside the editor are designed cards with the couple's initials (`templates/_shared/photo.css`). |
| `map` | A "Get directions" link by default. An embedded map is **not allowed by the site's security policy today** (frames are blocked). Options: keep link-only, or add click-to-load embedding with a policy change. Decision needed. |
| `rsvp` | One form for all templates, styled by the template. Fields follow the product decision: name, attending, number of guests (limit set by the couple), dietary note, message. Not open until the RSVP phase. |
| `book` | `data-book` turns a book's leaves like pages (Bookshelf); see the header of `template-widgets.js`. |
| `shelf` | `data-shelf` is a one-screen carousel of `data-shelf-item`s that moves sideways (buttons, dots, wheel, arrow keys, swipe, a tap on a side item) and opens the chosen item's `data-book` (Bookshelf): it stands closed in 3D first, `[data-shelf-read]` or a tap opens and closes its cover, and the book closes before it goes back to the shelf; see the header of `template-widgets.js`. |
| `ring3d` | `data-ring3d` draws a real 3D ring (The Ring) with three.js, loaded only on pages that use it (`vendor/ring3d.js`, built by `npm run build:ring3d` from `scripts/ring3d/`). `data-metal`, `data-stone` and `data-engrave` (the couple's names and date, engraved inside the band) set it up; each section's `data-ring-pose` (`rx ry rz x y s spin link`) says how the ring sits there and the widget blends between them as the guest scrolls. `link:1` brings in the second ring. A poster picture inside the element is shown until the first frame draws (`data-ring-ready`), and stays for reduced motion, no WebGL and inside `data-still` (the editor). |
| `intro` | Only templates that declare one. It maps onto the existing intro settings (enable, skip) so the couple can turn it off. |

## 10. The four templates mapped to the contract

### 10.1 Modern heritage (pilot)

- Sections: `hero` (with `countdown`), `story`, `details`, `functions` (timeline of 3), `venue` (card), `rsvp`, `gallery`, `closing`.
  The "details" band (date, ceremony, time) is a layout of `venue` and `functions` data, not a new section.
- Photo slots: none. The gallery is an art-led "memories to come" band that hides until photos exist.
- Conversion work:
  - Template the four SVGs that contain the couple's initials, names and date.
  - The church line art is specific to this venue. Make it optional decoration, or replace it with a neutral illustration.
  - Replace the announcement bar and other fixed sentences with copy keys.
  - Replace the `mailto:` RSVP with the shared widget.
  - Drop the Google Fonts link (self-host).
  - Drop the hard-coded date and venue everywhere, including the metadata at the top.
- Needs no photo storage, which is why it goes first.

### 10.2 Minimalist

- Sections: `hero` (cover photo), `countdown`, `welcome` ("Two lives. One beautiful promise."), `story` (2 photos), date block, `gallery` (one banner), `functions` (list of 2), `venue` (map and link), `rsvp`, `closing`.
- Photo slots: `cover`, `story-1`, `story-2`, `banner`.
- Fallbacks: `cover` uses a `backdrop` with the monogram. `story-1` and `story-2` hide the photo column and set the text full width. `banner` hides.
- Conversion work: remove the Unsplash hot-links, replace the map iframe, replace the RSVP form, self-host the fonts, replace the 10:00 AM countdown time.
- Needs photo storage.

### 10.3 Cinematic

- Sections: `hero` (cover photo), `welcome` (the opening note), `story`, a wide photo banner, `gallery` (4 captioned tiles), `countdown` (with large date), `functions` (3 rows), `venue` (photo, map link), `closing` with RSVP link.
- Photo slots: `cover`, `story`, `banner`, `venue`, and the 4 gallery tiles, which reuse photos.
- Fallbacks: `cover` and `banner` use a dark `backdrop`. The gallery uses `shrink` and hides under 2 photos. `venue` photo hides.
- Conversion work: the hero and date images are CSS backgrounds (use slot variables), remove the "Venue image is a temporary visual reference" note, the map iframe, the `mailto:` RSVP, the Google Fonts link.
- Needs photo storage.

### 10.4 Fairy tale (last)

- Sections: intro screen, `hero` (headline, names, countdown), `story`, `functions` (2 event cards), `gallery` (5 tiles), `rsvp`, `closing`.
- The hero headline "Once Upon Our Forever" is template copy (`hero.headline`), and the names sit below it.
- Photo slots: the 5 gallery tiles, hidden until there are photos. The artwork around them stays.
- Conversion work: convert about 6 MB of PNG artwork to WebP, move the inline CSS and JS out, map the intro screen to the intro settings, keep the petals as a platform `reveal` variant (off for reduced motion), remove `[Reception venue]` (an unknown reception row must disappear), fix the hero's stray inline style, drop Google Fonts (self-host Great Vibes too).
- Art assets include "soft edge remnants" per its own README, so each crop needs a visual check.

## 11. Platform changes this implies (no implementation here)

- **Content model:** parse names, venue and map link as derived values; add `content.copy`; add the `countdown`, `venue` and `closing` section ids.
- **Photos:** real storage, resizing, a library with slot assignment, and photos on the public page (today the public page leaves photos out).
- **Editor:** panels generated from the manifest; a Photos panel by slot; copy overrides with default hints; click a photo in the preview to replace it.
- **Renderer:** a template loader that produces the same output for the editor preview and the public page. The existing scene template renderer is the model (it takes a project and a template and returns scoped markup).
- **Catalogue:** each template still needs its catalogue entry, a row in `public.templates` (a migration), an entry in the server allow-list, a thumbnail and a phone cover, as for the four scene templates.
- **Security policy:** unchanged unless we choose click-to-load map embeds. Google Fonts are allowed today but should be self-hosted anyway.
- **Not needed:** database changes for the first templates. `content` is a free-form JSON column.

## 12. Quality gate

Run automatically for every template, in CI, on its `sample.json` and on edge cases:

1. Full content, names only, and maximum content (long names and venue, 12 events, long story).
2. No photos, one photo and a full set.
3. Widths 360, 768 and 1280.
4. No requests to any host except our own.
5. No global CSS leaks (the editor and public page are unchanged by the template being loaded).
6. Contrast, weight budget and reduced motion.
7. Screenshot comparisons against the approved design, reviewed by a person when they change.

## 13. Order of work

1. **This document** reviewed, with the open points below decided.
2. **Pilot: modern heritage.** Registry additions, derived names and venue, the countdown and RSVP-not-open widgets, the manifest, a minimal manifest-driven editor, and the quality gate.
3. **Photo storage and slots**, in parallel with 2.
4. **Minimalist**, then **cinematic**.
5. **Fairy tale.**
6. Later: time zone choice, and couple-visible layout variants if ever wanted.

### 15.13 Add to calendar (platform, every packaged template)

Guests can add each event to their own calendar with one button.

- **A design writes one token**, `{{calendar}}`, at the end of each event inside `<!--each events-->` (inside the text block when the event is a row with a dot or number, as in Minimalist). `tests/unit/calendar.test.mjs` fails a design that leaves it out or repeats it.
- **The platform draws it** (`packaged-templates.js`, `calendarFor` and `calendarHtml`): a single link, "Add to calendar". Its `href` is a small `.ics` file for that event (a `data:` link with a `download` name, so it needs no server and works in the editor preview too), which desktop calendars (Apple Calendar on a Mac, Outlook, Windows Calendar) open. A downloaded file alone does not reach a phone's calendar, so the link also carries:
  - `data-cal-google`: Google Calendar's "add event" page for the same event. On **Android**, `template-widgets.js` opens it in a new tab (the Calendar app or the browser), because the Google Calendar app cannot open a downloaded file.
  - `data-cal-apple` (live invitations only, `/s/<slug>`): `/api/public-weddings/<slug>/calendar/<event>.ics`, the same entry served by the site as `text/calendar` with `Content-Disposition: inline` (`functions/api/public-weddings/[slug]/calendar/[event].js`). On an **iPhone or iPad** the widget opens it, and the system shows "Add to Calendar". `<event>` is the event's id, or `event-<n>` (its place among the visible events) when it has none (`calendarKey`). Only published, public invitations and their visible, dated events are served.
  - Anywhere else, or without the script, the link downloads the file as before.
  There is still **no menu of calendars**: one button, and the device decides. The link's accessible name says which event ("Add to calendar: Wedding ceremony").
- **Styles are shared** (`templates/_shared/calendar.css`, added to every design by `scripts/build-templates.mjs`). Attribute selectors only, every colour is the design's own text colour (so light and dark designs both work), and the button is at least 44px tall. A design can place it with one rule, as Cinematic does for its grid (`.timeline-row [data-cal]{grid-column:2/-1}`).
- **What goes in the entry.** Title "Event title – the couple's names"; place = the event's venue, else the wedding's place; notes = the event description, dress code, directions link and (on a live invitation only) the invitation's address. Descriptions are cut at 600 characters.
- **Times.** An event needs a real date; with no date there is no button. No time = an all-day event. No end time, or one that is not after the start = two hours. Times are *floating* (the clock time the couple typed, shown in the guest's own calendar), because events carry no time zone yet. A guest in another time zone sees the same clock time, not the converted one: adding a time zone to events is the fix.
- **Safe by construction.** Everything the couple types is escaped for HTML and for the file (commas, semicolons, new lines, 75-byte line folding); a directions link that is not http(s) is left out. The same event keeps the same id in the file, so adding it twice updates the entry.
- **Known limit.** The file is a `data:` link. It downloads in current Chrome, Safari and Firefox, but some in-app browsers (for example inside a chat app) can be unreliable with downloads. If that shows up on real phones, serve the file from a real web address instead.
- **Not yet**: the retired trial designs and the older built-in designs in `index.html` do not show it.

## 14. Open points

- **Map:** link only, or click-to-load embed (needs a security policy change)?
- **Church illustration:** keep as optional decoration, or replace it with a neutral one?
- **Library size and image limits:** how many photos, how large?
- **Copy limits:** how long may each copy key be?
- **Names with "&" inside a single name** (for example a business or a family): do we need a manual "second name" field?
- **Reception row:** should a template list a reception only when the couple adds one, or does a template always offer a reception slot?

## 15. Pilot findings (Modern Heritage, implemented)

The first template is built to this contract; what changed against the plan:

- **Package**: `templates/modern-heritage/{manifest.json,template.html,template.css,sample.json,assets/}`. `npm run build:templates` writes one bundle per design, `templates/dist/<id>.js` (manifest, markup parts and the scoped CSS). A page loads only the designs it shows, through `template-loader.js` (`InviteTemplates.need(t)`), which also fetches the renderer `packaged-templates.js` and the shared behaviour `template-widgets.js` (countdown, menu, scroll-to). The loader adds the design's CSS to the page (fonts must live there) and the editor's shadow roots get it from `InviteTemplates.cssFor(t)`.
- **The designer writes ordinary page CSS and markup.** The build scopes every selector under `.tpl-mh` and prefixes every class (`.button` becomes `.mh-button`). The prefix matters: the editor copies the app's own styles into the preview, and generic names such as `.eyebrow` or `.hero-copy` were picking up their rules.
- **Container queries, not media queries**: `@container` and `cqw` replace the reference's `@media` and `vw`, so the phone frame in the editor lays out like a real phone. `position: fixed` and `100vh` are not used. The root uses `overflow: clip` so the sticky header still works.
- **Baked-in text in artwork is templated**: the monogram, crest and stamp SVGs are inline and take initials, the numeric date and the names. The church line art is replaced by the stamp (a church only fits one couple).
- **Sections**: the venue card is part of `welcome` (with the details band). `story`, `functions` and `gallery` are left out when empty; so are the countdown (no date) and the directions button (no place). Menu links follow what is shown.
- **RSVP**: the reference's mail form is replaced by a "not open yet" note until responses exist.
- **Wording**: `content.copy` is stored, validated (key pattern, 300 characters, 60 keys) and returned on the public page. Each manifest copy key carries a `section`, and the editor shows a "Wording" panel per section. Empty wording means the template's own text.
- **Not in the pilot**: scroll-reveal animations, photo slots (gallery shows the couple's photos in a plain grid), time zones (the countdown counts to local midnight of the date), map embeds (link only).
- **Colours**: the reference's gold and muted text failed 4.5:1 on ivory, so text colours were darkened; the quality gate (`tests/unit/packaged-templates.test.mjs`) checks every text/background pair, scoping, markup safety, escaping, the minimal-content and long-name cases, and that the built files are current.

### 15.1 Second template: Minimalist (implemented)

Built with the same pipeline and no changes to the contract, which showed the photo rules work:

- **Photo-led, but never photo-dependent.** The reference's cover photo, two story photos and gallery banner are stock photos of other people, which never ship. The cover uses the `backdrop` fallback (a tonal panel with the couple's initials and date); if the couple has a photo it becomes the cover and the rest go to the gallery. Story photos are dropped (`hide`) and the story is set as text. The gallery appears only when there are photos beyond the cover.
- **Map embed** replaced by a typographic place panel plus the directions link (the CSP blocks map frames).
- **Per-template data moved into the manifest**: `heroPhoto`, `contrast` (text/background pairs the quality gate checks, which must be colours the stylesheet uses) and `thumbnail` (how to crop the picture shown in the gallery).
- **Wording** is the same mechanism (`content.copy`); the section tags that carried numbers ("01 — Our story") lost them because sections can be hidden.

### 15.2 Third template: Cinematic (implemented)

- **Photo slots are now in the engine**: a manifest lists `photoSlots` (here `hero`, `story`, `venue`); the couple's first photos fill them in order. `galleryReuse` lets the gallery show every photo (the reference reuses its photos), and `galleryMin` hides the gallery under that many (here 2). Gallery captions are wording keys listed in `captionKeys`.
- **Fallbacks**: the cover and closing scene use a designed dark backdrop (a warm glow with the couple's initials, large and faint); the story photo is dropped (the story is centred text); the venue photo becomes the same backdrop panel; the banner is a typographic scene.
- **Removed**: the map iframe, the `mailto:` RSVP (a "not open yet" note instead), the "temporary visual reference" note, the numbered scene labels, and the slow-zoom and fade-in animations (they restart on every keystroke in the editor preview).
- **Gotcha found**: class prefixing must not see conditional markers inside `class="..."`, so conditional state uses a data attribute (`data-photo`), not a class.

### 15.3 Wording must not name a kind of event

Found in use: a Reception was added to a Minimalist invitation and the details card still said "The wedding ceremony". The details card shows the wedding's date and place, which belong to no particular event, so the template's own wording must not name one (ceremony, reception, dinner and so on); only the couple's own events do. The quality gate now fails any template whose wording or markup names a kind of event (the editor's example content is exempt, since it never publishes). The time beside the date follows the same rule: one event shows its time, several events point to the schedule, and a single event's time is never shown as the day's.

### 15.4 Fourth template: Fairy Tale (implemented)

The last reference, and the one with the most platform-owned parts removed. What the conversion did:

- **Art**: only the four pieces the finished design actually shows (sky, castle, terrace, mist) are kept, converted from PNG to WebP (about 100 KB in all, from a 2.7 MB asset sheet). The reference's own correction CSS hid the rest (the arch, flower corners, icons, story and gallery photo crops), so they were left out rather than shipped unused. The art is low resolution; it is scaled as the reference scaled it.
- **The title is wording, not markup**: "Once Upon" / "Our Forever" are two wording keys, used in the header and the cover, so a couple can change them.
- **Removed**: the "Enter our fairytale" intro screen (the platform's intro settings own openings; the cover already carries the title), the falling petals on scroll (restart and cost on every keystroke in the editor), the RSVP form (a "not open yet" note instead), the `[Reception venue]` placeholder card, and the gallery's decorative placeholder tiles with their made-up captions as content: the gallery now appears only with the couple's photos, and its captions are editable wording.
- **Events are cards, from the couple's own events** (name, date, time, venue, directions link): any number, none invented. The reference's two cards named a ceremony and a reception; the template names neither.
- **Engine**: events now carry `date_text`, `time_text` and `map` for templates that show them.

### 15.5 Fifth template: Blue Hydrangea (implemented, later removed as a trial design)

Modelled on a pale-blue, botanical wedding site that opens with a video wax-seal screen. What the build did:

- **No video, no opening screen.** The reference's "tap to open" video intro is left out; the cover is the first thing guests see, and the platform's intro settings own openings (as for Fairy Tale).
- **Original artwork, drawn as SVG.** The hydrangea and orchid garlands, the countdown frame and the footer garland are generated vector art (about 100 KB in all, no photos or watercolour files from the reference). Class names, copy and layout are this repository's own.
- **Sections**: cover (names stacked around an ampersand, date stacked as day, month and year, between two garlands), a countdown in a scalloped frame, welcome with a venue card, story (arch-shaped photo when there is one), events as a timeline, gallery and RSVP. Dress code and add-to-calendar from the reference are not in the content model, so they are not drawn.
- **Fonts** are the self-hosted Cormorant Garamond, Pinyon Script and Montserrat; the reference's Typekit fonts are not used.
- **Motion** (the reference is animated, so this one is too). The platform gained the `reveal` widget from section 9: mark an element `data-reveal` (or `data-reveal="fade"` / `"scale"`, with a `--rd` delay) and `template-widgets.js` fades it in once as it scrolls into view. The template hides it only under `[data-reveal-armed]:not([data-revealed])`, so without the script, or with reduced motion, everything is simply visible. In the editor preview (`data-preview`) what is on screen or already scrolled past is never re-hidden, so typing does not replay the animation. Blue Hydrangea uses it for a staged cover entrance (about 2 seconds), scroll reveals on every section, and ambient loops: swaying garlands, a drifting sky, drifting petals, a bobbing "Discover" cue, a breathing countdown frame, and a slowly scrolling gallery strip that pauses on hover.
- **Keyframes are allowed in templates now.** `scopeCss` gives every `@keyframes` the template's prefix and rewrites the `animation` declarations that use it, so two templates can both define `sway`. The gate requires that a template with any animation also has a `prefers-reduced-motion` rule. Loops use the individual `rotate`, `translate` and `scale` properties so they never fight the reveal's `transform`.

### 15.6 Sixth template: Bloom Reveal (implemented)

Converted from a React and Vite prototype (a watercolour wedding invitation with a framer-motion intro). What the conversion did:

- **Artwork**: the two watercolour borders (landscape and portrait) are the design. They are converted from JPEG to WebP (about 240 KB in all, from 1.2 MB) and chosen by container width, so only one loads. The story picture falls back to a crop of the same art when the couple has no photo (the `art` fallback), and the closing section reuses it, faded.
- **The bloom reveal is now the cover**: the prototype's full-screen intro (an SVG mask animated by framer-motion, about 9 seconds, then removed) became the cover itself. The border art is revealed by four soft elliptical masks that grow from the corners (`mask-size` keyframes, no scripts, no `@property`), staggered over about 6 seconds, while the names stage in with the reveal widget. The platform's intro settings still own openings, so there is no separate screen to skip. In the editor preview (`data-still`, set only for the editable render) the animation is off, so it does not replay on every keystroke.
- **Removed**: the persistent fixed floral frame (fixed positioning is not allowed, and its images were not in the prototype), the "Replay the invitation" button (it needs a script), the RSVP form (the platform draws the Reply button), and the numbered "ceremony" and "reception" cards with their fixed venues: events come from the couple's own events and none is named by the template (section 15.3). The photo placeholder tiles and their made-up captions are gone; the gallery appears with the couple's photos.
- **Wording**: 35 wording keys, all editable. Section heads, script lines, the invitation line, "time to be confirmed" and the closing lines carry the prototype's voice without naming a person, place or kind of event.
- **Fonts** are the self-hosted Cormorant Garamond, Italianno and DM Sans (already in `assets/scene-fonts`), not Google Fonts.
- **Registered** like the others: catalogue and offered list in `index.html`, the server allow-list, a migration (`202611110001_bloom_reveal_template.sql`, to be applied in Supabase before the frontend is deployed), the Figma gallery, thumbnails, and click-to-edit markers from the start.

### 15.7 Seventh template: Velvet Reveal (implemented)

Converted from a React and Vite prototype (emerald velvet, champagne gold) whose heart is a full-screen video opening. What the conversion did:

- **Video openings are platform behaviour now.** A template declares `"intro": {"manual": true, "buttonAt": 3.5}` and draws an `intro` part holding a `<video>` with `data-src-wide` and `data-src-tall` (no `src`) plus a `[data-intro-open]` button. `template-widgets.js` picks the one that fits the frame (portrait or landscape, so only one file is downloaded), plays it muted, shows the button once the video reaches `data-intro-at` seconds, or after a short wait if the video cannot play (autoplay refused, failed, slow), and lifts the opening when the button is pressed. The template styles the reveal under `[data-opening]` (a light bloom and fade of about 1.2 s); the platform then marks `data-done`. Under reduced motion the opening is skipped. The closing offers "Replay the opening".
- **Skipping any opening.** While an opening plays, a tap anywhere on it, or Escape, takes the guest to the invitation, as its own button would: a timed opening fades out (as with Skip); one with an "open" button plays its reveal (`[data-opening]`). An opening still waiting for "Click to start" (the template page's phone) waits for that button. Templates need nothing for this.
- **The template page** starts the opening by itself once the phone is on screen (a "Click to start" button stays as the fallback). Nothing needs a click, and the music still waits for the first real tap.
- **The scratch card is a platform widget** (`data-scratch`): the platform draws the gold foil on a canvas over `[data-scratch-card]`, clears it as the guest scratches, dissolves the rest at half scratched with a small petal burst, and sets `data-scratched`. A "Reveal the date" button (`[data-scratch-reveal]`, shown only once the foil is armed) does the same for keyboard and screen reader users, and without canvas support the date is simply shown. The countdown, inside the same `data-scratch` element, appears after the reveal. The editor preview marks the card `data-scratched` so the date can be clicked and edited.
- **Artwork**: the prototype's procedural placeholder videos (landscape and portrait) and poster are included, re-encoded (H.264, no audio, about 1.5 MB for both). They are placeholders: the final video replaces `opening-wide.mp4`, `opening-tall.mp4` and `poster.jpg` in `templates/velvet-reveal/assets/` with no code change.
- **Removed or changed**: the Google Fonts request (the self-hosted Cormorant Garamond and DM Sans are used), the letter-by-letter names and parallax (scripts), the three colour themes, the fixed navigation pill (the platform header is used), the hard-coded "wedding" and RSVP form copy (the platform draws the Reply button), and the editor and server of the prototype.
- **Wording**: 22 keys, all editable. No gallery or photo slots: the design has none, and the gate now only requires the sections a manifest lists.

### 15.8 Eighth template: Under the Same Moon (implemented)

Converted from a React and Vite prototype (a moonlit wedding invitation with a short video opening and a scratch-to-reveal date). What the conversion did:

- **Timed video opening.** The `intro` part holds a `<video>` with `data-src-tall` (one file; the film is a portrait walk through a moonlit garden, 720×1280, 6 s, about 1 MB) and no `data-intro-manual`. It is shown cropped to fill a portrait frame, and whole with its sides faded into the night on a wide one (a container query at 700 px). Its first frame is the poster, so nothing jumps when it starts, and its last 0.9 s fade to the template's night colour, so the platform's lift reveals the cover as a fade through the dark rather than a cut. The platform now plays the video of any opening that has one, and a timed opening ends when its video ends, after `data-intro-ms` (the manifest's `intro.duration`, 6.5 s here, just over the film), or on **Skip**. The film is muted, so browsers allow it to autoplay; if it cannot play, the poster (the film's first frame) stays until the timer lifts it. On the template page the phone starts it by itself once it is on screen.
- **Scratch card**: the same platform widget as Velvet Reveal (`data-scratch`). Here the glowing "fireflies" that rise on reveal are the widget's burst particles, styled by the template (`[data-scratch-burst] i`).
- **Artwork**: nine pieces (moonlit landscape, turning-moon cut-out, clouds, paper, orbit pattern, lanterns, corner ornament, floral divider, lunar phases) re-encoded as WebP (about 330 KB in all, from 9 MB) plus the six-second film (about 1 MB) and its poster. The hero's own moon is part of the landscape picture, so the prototype's separate rotating moon was dropped there; it stays, faint, in the story section.
- **Sections**: cover, invitation with the date foil, story over a lantern night with fireflies, events (with a corner ornament on each card), a countdown band (inside the events part, drawn only when there is a date), gallery, reply and closing. 37 wording keys, all editable; click-to-edit and "+ Add an event" from the start.
- **Removed**: the gallery lightbox and the RSVP form (scripts; the platform draws the Reply button), the hard-coded venues, times and names, and the Google Fonts request (self-hosted Cormorant Garamond and DM Sans replace Italiana and Manrope).

### 15.9 Ninth template: Golden Butterfly (implemented)

Converted from a single-file static prototype (black and gold, an opening film of golden butterflies, floating butterfly artwork). What the conversion did:

- **Opening**: a timed film opening like Under the Same Moon's (section 15.8): the `intro` part holds a muted `<video data-src-wide>` and a Skip button, the manifest's `intro.duration` (7.5 s) is the film's length, and the platform lifts it when the film ends, on Skip, or after that time. The prototype's "ending" black fade became the platform's fade-out. Its autoplay-retry and "tap to enter" fallbacks are gone: a muted film is allowed to autoplay, and if it cannot play the timer lifts the opening.
- **Cover**: gold bokeh, drifting dust, four corner ornaments (one WebP, mirrored in CSS) and three butterflies that float; the cover's animations are held while the opening is up.
- **Sections**: the celebration (statement and a live countdown), a note from the couple with the flying butterfly, the venues on ivory paper (one card for each of the couple's own events; the prototype's two venue drawings were specific to its venues and are replaced by a small butterfly), gallery, reply and closing. 31 wording keys, all editable; click-to-edit and "+ Add an event" from the start.
- **Removed**: the gallery lightbox, the sound button, the demo RSVP form (the platform draws the Reply button), the hard-coded venues, times and names, and the Google Fonts request.
- **Artwork**: five small SVGs (butterflies, dust, divider), five WebP backgrounds and ornaments, and the film re-encoded (about 0.9 MB, from 1.9 MB).

### 15.10 Tenth template: Cherry Blossom (implemented)

Converted from a multi-file static prototype (a watercolour cherry blossom invitation with an opening film, falling petals and a tap-to-reveal date with chimes). What the conversion did:

- **Opening**: a timed film opening as in section 15.8 (one landscape file, 6.5 s, Skip, poster behind it). The film is shown whole (`object-fit: contain`) on the poster's own pale colour, as in the prototype; its "play" and "enter" fallbacks are gone, because a muted film may autoplay and the timer lifts the opening if it cannot play.
- **Tap to reveal the date** is a platform widget (`data-tap="3"`): a button of three blossoms, a hint that counts down ("Just 2 more taps…", wording the template supplies as `data-tap-label-*` attributes), and the date revealed after the last tap. Each tap plays a small chime synthesised in the browser (created on the first tap, so browsers allow it; if sound is unavailable the reveal is unchanged). Without the script the date is simply shown, and in the editor preview (`data-tap-done`) it is shown and editable.
- **Falling petals and branches**: petals are small WebP images (eight shapes) animated with keyframes (no script); the hero's animations are held while the opening is up, and are off in the editor.
- **Sections**: cover, story (with the picnic-under-the-blossom painting), the day (a card for each of the couple's own events, no venue named by the template), a countdown, gallery, a short "details" accordion (native `<details>`, three questions with editable, generic answers) and the reply. 43 wording keys, all editable; click-to-edit and "+ Add an event" from the start.
- **Removed**: "Add to calendar" (it built a file in script, and used the prototype's own times), the gallery lightbox, the RSVP form (the platform draws the Reply button), the hard-coded venues and times, the Google Fonts request (the self-hosted Cormorant Garamond, DM Sans and Italianno are used) and the venue watercolours (specific to the prototype's venues).
- **Artwork**: about 1.1 MB in all (the story painting alone was 5.4 MB as a PNG, now 230 KB), plus the film (about 0.45 MB).

### 15.11 Background music (platform, every packaged template)

Every packaged template can play a gentle background track, with a round on/off button at the bottom corner of the invitation.

- **A template declares its track** in its manifest: `"music": { "src": "/assets/music/<name>.mp3", "volume": 0.35 }`. The five tracks (about 1.2 to 1.8 MB each, re-encoded to 80 kbps) live in `assets/music/`; templates share them. The template writes no markup or script for it.
- **The platform draws the button.** `packaged-templates.js` adds `[data-sound-bar]` with a `[data-sound-toggle]` button after the closing, only when the page asks for sound (`opts.sound`: guests' pages, the full preview and the template page's phone) and never in the editor preview or the thumbnails. `templates/_shared/sound.css` styles it for every template (attribute selectors, a dark round button with a white icon, so it reads on any design); the build appends that file to each template's stylesheet. The bar is `position: sticky` and zero height at the end of the invitation, so it stays at the bottom corner of whatever scrolls (the page, or the phone) without `position: fixed`.
- **The widget plays it** (`template-widgets.js`). **Music is on by default.** Browsers refuse sound before the guest has touched the page, so the track is downloaded as soon as the button appears (`preload="auto"`, so it can start at once) and starts on the first tap, key press or click anywhere on the invitation (a tap on the opening's own button or "Click to start" counts; a script's click does not) and fades in. Until then the button shows "on" ("Play the music"); pressing it starts the track. If the browser refuses, the next touch tries again. The button turns it off and on; turning it off is remembered **for this visit only** (`invitestudio-sound` in session storage), so a new visit, or another invitation opened later, starts with music again. An "off" that earlier versions kept in local storage is cleared. The track loops, pauses while the tab is hidden, and stops when the page is left. `/assets/music/*` is cached by browsers for a day (`_headers`).
- **Tracks and templates**: Minimalist, Bloom Reveal and Cherry Blossom use "romantic piano"; Velvet Reveal and Under the Same Moon use "romantic"; Fairy Tale and Blue Hydrangea use "garden ceremony glow"; Modern Heritage uses "wedding music 1"; Cinematic and Golden Butterfly use "wedding music 2". Changing a template's track is a one-line manifest edit.
- **Not yet**: the four scene templates (Savanna Sunset, Palmera Beach, Curtain Call, Lunaria Moon) are drawn by a different renderer and have no music button; the couple cannot yet choose a track or turn the music off for their invitation (guests can). The tracks were supplied by the project owner (file names credit Alex Morgan, AndriiG and AtlasAudio); confirm their licence terms cover this use before launch.

### 15.12 Eleventh template: Lantern Night (implemented)

Converted from a single-file static page (a night of a thousand lanterns: an opening film that keeps playing behind the
whole invitation, rising lanterns, a date to scratch from a dark foil pill). What the conversion did:

- **Opening**: a timed film opening as in section 15.8 (7.5 s, Enter, the welcome line over it), with a wide and a tall
  file so a phone downloads only the portrait one. The 9 MB source film became about 1 MB per file (no sound track; the
  platform's music plays instead).
- **The film behind the page** is a new platform behaviour, `data-film`: a `<video>` with `data-src-wide` /
  `data-src-tall`. The platform picks the file when the opening lifts (the same film, so it is not fetched twice at once),
  plays it muted and looping, pauses it while the tab is hidden, and never plays it under reduced motion (the poster stays).
  The template leaves it out of the editor. It is pinned to the visible frame with `position:sticky` and the new
  `--frame-h` value the platform sets on every invitation (the editor's phone frame, else the window; measured again when
  an opening lifts, because the frame does not scroll while one is up). Templates still may not use viewport units.
- **Stills behind the film** (`poster-tall.webp`, `poster-wide.webp`) are each the first frame of their film, so nothing
  jumps when it starts and nothing shows in the editor (which never plays the film) but the night sky. They must never
  carry words: the wide still was once a mock-up of the whole sample invitation ("Meera & Abin", its date and lines), which
  showed faintly behind the couple's own names in the editor and on wide screens. The `<picture>` chooses the still by the
  window's orientation, not the frame's, so the editor's phone frame on a desktop shows the wide one.
- **The date**: the platform scratch widget with a new `data-scratch-foil="night"` style (dark bronze, a sheen, gold
  speckles, a gold edge that follows the pill's rounded corners, small spaced capitals). The parts of the date rise in once
  revealed.
- **Sections**: cover (rising lanterns drawn in CSS, a soft dark halo behind the words), the couple's note, story (a photo
  spot and a glass card), the celebration (a card per event) and a countdown, gallery, reply (the platform's Reply button
  as a gold pill), closing. Glass panels over the film throughout; type and colours measured from the supplied page.
- **Removed**: the page's own RSVP form (the platform's Reply), the "Enable sound" button (the platform's music button),
  the Google Fonts request (Cormorant Garamond, Lora and DM Sans are self-hosted, OFL), hard-coded names, venues and times.

### 15.14 Twelfth template: Boarding Pass (implemented)

An original design (no supplied prototype): the invitation is each guest's own boarding pass, and scrolling is the flight.

- **No opening screen.** The cover is a paper ticket in a sleeve over a dusk sky above the clouds. As the guest scrolls, the ticket slides up out of the sleeve and the sleeve drops away.
- **Scroll-linked motion with no script.** One dusk sky stays behind the whole page (a sticky backdrop that dims and pans with the scroll). The cover's ticket slides out of its sleeve; the story's stubs slide through a pinned frame; events land as stamps; the departures board rows flip in; the gallery's photos drift up through a plane window between clouds; and a flight bar at the bottom (sticky, zero height, like the sound bar) flies a plane from "you" to the place. All of it is CSS scroll timelines inside `@supports (animation-timeline: view())`, so the gate now allows a scoped `@supports` block. Pinned sections get their length from hidden spacers drawn once per story paragraph or photo, so any number works. Without scroll timelines, with reduced motion, or in the editor (`data-still`), the same content is a plain layout: a row of stubs to swipe and a row of porthole photos.
- **Sections**: cover (names, "from you, to the place", date, the time beside the date, a seat stub with a check-in button that scrolls to the reply), a passenger-manifest note with a split-flap countdown and a gate card (venue, place, directions, a drawn map), the story as a stack of used stubs (one per paragraph, `position: sticky`, so they pile up as you scroll; the first holds the story photo), events as passport stamps (`{{details}}` and `{{calendar}}` in each), the gallery as a plane window with a looping cloud film (`data-film`, never in the editor) and the photos in a row of portholes, the reply on a boarding stub, and the closing.
- **Artwork**: the sky, the window still and the cloud film (about 170 KB in all) and four sample photographs for the template page (`/assets/samples/boarding-pass-*.webp`), all generated for this design; no stock photos of people. The film is a 6-second loop whose first and last frames match.
- **Fonts**: Instrument Serif, Space Grotesk and JetBrains Mono, self-hosted from Fontsource (OFL) in `assets/scene-fonts`.
- **Wording**: 42 keys, all editable; none names a kind of event. Music: "romantic piano".
- **Registered** like the others: catalogue and offered list in `index.html`, the server allow-list, pricing (Signature), the SEO list, the Figma gallery (id 24), admin names, the share card (its own artwork), thumbnails, and a migration (`202612050001_boarding_pass_template.sql`, to be applied in Supabase before the frontend is deployed). It is not in the home page's openings strip, which plays each design's recorded opening; this design has none to record.

### 15.15 Thirteenth template: Bookshelf (implemented)

An original editorial design on one screen, with no page scrolling: a shelf of face-out hardcovers that slides sideways, one book for each part of the invitation. Open brings the chosen book forward and turns its pages.

- **The screen** (`data-shelf` on a stage opened in the header part and closed in the footer part, so the section parts in between are the books): the couple's initials and a small-caps line at the top left; an edition line with the year and the chosen book's palette at the top right (the music button sits beside it); the books standing on a wooden shelf (a back rail, the board and its front edge) in the middle; and a band at the bottom with the number ("03 / 07"), the chosen book's title and one line about it, the chevrons and an outlined Open pill, and a dash for each book with the controls hint. The books stand upright with a slight lean, a page block and a back board; the chosen one is a little larger and faces the guest, its neighbours turn a few degrees. **The room takes the colour of the chosen book**: each item has a `data-tone` (terra, sky, navy, coral, mustard, ink) that the widget copies to the shelf, and each tone sets the room, its text colours and the band; the palette line comes from the item's `data-palette`. Each cover is an illustrated cloth cover (`assets/cover-<book>.webp`, an `<img decoding="sync">` so it never blanks while the book flies back to the shelf), with "initials / number" at the head and the title in foil at the foot. Every book ends on an end page ("The end", Next book `[data-shelf-go="next"]` and Back to shelf).
- **Reading** (wide screens): Open lifts the book off the shelf, sets it at the left turned slightly away, opens it as a two-page spread, and shows a details panel on the right (`aside.info` inside each item): the volume line, the title, one line about it, the date and place (for an event: date, time and venue), page arrows with "2 / 5", the turning hint, Close and a × button. The shelf and the bottom band step away. On phones the open book fills the space above the band, which stays.
- **Books**: the invitation (names, hosts, hero line, date, place and directions, then a countdown page when there is a date), the letter (welcome message), the story (a frontispiece photo spot, `photoSlots: ["story"]`, then one page per paragraph; in the editor the story is one page, so it stays editable as one block), one book per event (with `{{details}}{{calendar}}`), the pictures (one plate per photo) and the reply (a library card with a date stamp, the platform's Reply button, the closing line and a colophon). In the editor an empty slot after the events holds the "+ Add an event" button. A hidden section leaves no book.
- **Behaviour is platform code** in `template-widgets.js` (no template script). `data-shelf` sets `--o`, `--abs`, `--side` and `data-active` on each item (the template's CSS places them), fills `[data-shelf-title]`, `[data-shelf-desc]` and `[data-shelf-count]` from the item's `data-title`/`data-desc`, builds the dashes in `[data-shelf-dots]`, and moves on the buttons, the wheel, the arrow keys, a swipe or a tap on a side book. Open (or a tap on the chosen cover) sets `data-reading` on the shelf and `data-opened` on the item: the other books drop away and the chosen one flies off the shelf and stands **closed** in 3D (a page block on the fore-edge and a back board; `data-book-state="closed"` on the shelf) beside a panel with its details. A tap on the book, `[data-shelf-read]` (Open book / Close book) or next swings the cover open into a spread (`data-book-state="open"`); while reading, a page (and the cover) can be **taken by the hand**: a sideways drag lifts it about the spine with its free edge under the pointer, the corner it was taken by leading and the paper shading as it lifts (`data-dragging` with `--drag-a`, `--lift` and `--grab` on the leaf); let go past halfway or with a flick and it turns, otherwise it falls back. The arrows and the keys turn pages too. Close book or turning back past the first page shuts the cover; turning back once more, the panel's × (`[data-shelf-open]`) or Escape first shuts the cover, then puts the book back on the shelf. `data-book` turns the leaves with a 3D transform about the spine (a two-page spread on wide screens, single pages on phones) with a soft paper rustle. The editor keeps the chosen book and its page while it redraws. Without the script the books are a row that scrolls sideways with every page shown.
- **Sizes**: the stage is the visible frame's height (`--frame-h`, at least 560px); the page size is worked out from it so an open book always fits between the top line and the bar, and long pages scroll inside the page.
- **Offered**: in `offeredTemplateIds`, the server registry, a migration (`202612040001_bookshelf_template.sql`), the home-page gallery (gallery id 25), the Signature pricing tier, the SEO pages, the admin names and a share card (`assets/share-cards/bookshelf.webp`). Try it at `/design-check?design=bookshelf`.

### The Snow Globe (CSS only)

No platform widget: one pinned globe whose scenes (`globe-<scene>-day|dusk|shake.webp`, and `globe-cafe.webp` for the story, cut out so any background shows) cross-fade on each section's named scroll timeline (`timeline-scope` on the root, `view-timeline-name` per section). Options: `scene` (garden, beach, chapel), `drift` (petals, snow, leaves, gold, drawn in CSS inside the glass) and `backdrop`. The couple's initials and date are on the base. In the editor (`data-still`), under reduced motion or without scroll timelines, each section shows its own globe in a plain column.

### Loop places and counts

Inside `<!--each list-->`, `{{loop_i}}` is the item's place from 0, `{{loop_no}}` from "01", `{{loop_n}}` the list's length and `{{loop_total}}` the same as "03". `{{count:list}}` gives a list's length anywhere. The Ring uses them to place photos round an orbit (`--i`, `--n`) and to give each event and chapter its own scroll timeline (`--rg-ev01`), so the list beside the ring lights the event in view.

### Design options (The Ring, first user)

A manifest may declare `options`: a few named choices the couple picks in the editor's **Design** panel, such as metal, stone and backdrop. Each has a `key`, a `label`, a `default` and `choices` (`value`, `label`, optional `swatch`). The choice is saved as `design` on the project (`content.design` in the cloud, checked by the server: lower-case keys and values, at most 12). The renderer gives the template `{{opt_<key>}}` and puts `data-opt-<key>="value"` on the root, so the CSS can write `:root[data-opt-backdrop="ivory"] …` (the build scopes it to the template's root). A missing or unknown value falls back to the default. Every choice must still pass the contrast pairs, so declare pairs for each backdrop.

## Click-to-edit markers (editor preview only)

In the editor preview the couple can click text to edit it in place. A template opts a piece of text in with an `edit:` marker; the published page renders the same text with no extra markup.

| Marker | Edits |
|---|---|
| `{{edit:names}}` | the couple's names as one title (use it where the full names appear) |
| `{{edit:a}}` / `{{edit:b}}` | the first and second name; saved together as "A & B" |
| `{{edit:closing_note}}` | the welcome message |
| `{{edit:hosts_line}}` | the hosts line |
| `{{edit:venue}}` / `{{edit:place}}` | the two halves of "Venue, Place"; saved together |
| `{{edit:place_or_venue}}` | the whole location, for a design that shows one combined line |
| `{{edit:date_long}}` | the date (opens a date picker) |
| `{{edit:copy:key}}` | one wording key from the manifest |
| `{{edit:event_title}}` / `{{edit:event_venue}}` | an event's title and venue, inside `<!--each events-->` |

Modifiers go first: `{{upper:edit:copy:key}}`, `{{em:edit:copy:key}}`. The editor edits the value as typed, not the uppercased or emphasised text.

Wrap the story paragraphs once, so they are edited as one block:
`<!--if editable--><span data-edit="storyCopy" data-multiline="1" data-raw="{{story_raw}}"><!--/if--><!--each story_paras-->…<!--/each--><!--if editable--></span><!--/if-->`

Rules: never put a marker inside an attribute, an SVG `<text>`, a `<button>` or an `<a>` (clicking those navigates), and leave navigation, buttons and small labels unmarked. `tests/unit/packaged-templates.test.mjs` checks every template for these.

### Add-event button and photo placeholders (editor preview only)

- After the events list, add `<!--if editable--><div data-add-wrap><button type="button" data-add-event aria-expanded="false">+ Add an event</button></div><!--/if-->`. It offers the quick-add choices and a custom event, and a new custom event opens ready to rename. Use `data-` attributes, not classes: the build prefixes class names.
- On the gallery's "Your photo" placeholder, add `<!--if editable--> data-photo-add<!--/if-->` inside the tag. In the editor it becomes "+ Add photos" and opens the file picker; the notice names where the photos went (the design's large pictures fill first, then the gallery).
- The design's example events (shown before the couple adds their own) have no id, so they are not editable; `{{edit:event_title}}` and `{{edit:event_venue}}` still show their wording.

### Scene templates (Savanna Sunset, Palmera Beach, Curtain Call, Lunaria) — removed

_These four trial designs and their renderer (`scene-templates.js`) were removed; this section is kept as history._

They build their markup in `scene-templates.js` rather than from `template.html`, and have no wording keys, so only the couple's own details are editable (names, pre-title, hosts, welcome message, date, venue and place or the whole location, story and its title, event titles). In the editor preview `renderSceneTemplate(project, template, { editable: true })` adds the same `data-edit` / `data-raw` attributes through the `ea()` helper, shows the schedule and gallery sections even when empty (with "+ Add an event" and photo placeholders), and opens Curtain Call's curtains so the cover can be edited. With no options the output is unchanged. `tests/unit/scene-templates.test.mjs` checks that every scene template marks the same fields and that the published page has none.

### Event controls and notices

Pointing at (or focusing) an event title shows a small bar over it to move the event up or down, or remove it; removing shows an "Undo" notice that puts it back in the same place with all its details. The tip and these notices share one pill at the bottom of the preview, pinned above the tab bar on phones.

### The Love Letter (implemented): typewriter widget

A vintage typewriter stays pinned at the bottom of the screen while one long sheet of paper feeds up behind its roller.
Every text block on the letter is typed out as it passes the roller.

- **`data-typewriter`** (on the template root, handled in `template-widgets.js`): the blocks to type are the `[data-type]`
  elements inside it. The typing line is the element marked `[data-typewriter-line]` (the machine picture), at the
  fraction of its height given by `data-typewriter-at` (0.19 for the roller). A block is typed letter by letter once its
  line reaches the roller; scrolling fast types faster, scrolling back never un-types. Screen readers get the whole text
  at once (`aria-label`), and the hidden letters keep their space so nothing jumps.
- **Sounds**: `data-typewriter-sounds="<folder>/"` holds `key.mp3` (a short key click, played at slightly varied pitch)
  and `bell.mp3` (the carriage bell, rung when a block finishes). They play only while the guest's music is on, and the
  couple can turn them off with the "Key sounds" option (`data-typewriter-keys="off"`).
- **Not typed**: under `data-still` (the editor and thumbnails) and with reduced motion, all text is shown at once and the
  machine is hidden.
- **Music**: `assets/music/love-letter.mp3`, a 90-second vintage piano track made for this design.
- **Press the key to begin** (`[data-typewriter-begin]`, a hidden button in the template): browsers play no sound before a
  tap, and scrolling is not a tap, so on guests' pages the widget shows the button and keeps the paper blank until the
  first tap or key press anywhere. That tap also starts the music, and typing begins a moment later so the first clicks
  are heard. A guest who scrolls on without tapping still gets the whole letter, typed in silence. Editor and
  thumbnails never show the button.

### The Music Box (implemented)

One wooden music box is pinned for the whole invitation (the Snow Globe's pinned-object pattern, `--mb-*` timelines).

- **Layers, not one picture**: the open box is drawn empty (`box-open-<wood>.webp`), and the figures are a separate
  cut-out (`figs-<figures>.webp`) standing on its brass turntable, so they can turn (a CSS flat turn, `spin`) and be
  reflected, smaller and fainter, in the lid's mirror. The closed box (`box-closed-<wood>.webp`, with the initials on its
  plate) lies over it and fades as the cover scrolls away, so the lid seems to open; at the footer it closes again.
- **Options**: `wood` (walnut, ivory) and `figures` (couple, swans), giving four combinations from six pictures.
  `still-<wood>-<figures>.webp` are flat pictures of the open box for the editor and older browsers.
- **Sound**: its own 60-second music-box waltz (`assets/music/music-box.mp3`). The cover's "Wind the key" button carries
  **`data-chime`**, a new platform marker (`template-widgets.js`): a tap on it also plays a short sound
  (`wind.mp3`, a key being wound) when the page has music and the guest has not turned it off. That same tap is the
  touch that lets the music start.
- **Opening film** (`data-play-video`, a platform marker): the cover's "Wind the key" button plays
  `intro-<wood>.mp4` (6 s, muted, about 300 KB) over the closed box: the key turns and the lid lifts. It ends on the empty
  open box, the figures rise onto their stand as it fades, and only then does the page scroll on. The same tap starts the
  music and the wind-up chime. It plays once a visit, never in the editor, and is skipped under reduced motion or on a
  slow or data-saving connection (the scroll-driven opening still works without it).

### Written in the Stars (implemented)

One night sky is pinned for the whole invitation (`--ws-*` timelines); the couple's initials are a constellation in it.

- **`data-constellation`**, a new platform marker (`template-widgets.js`), on an empty `<svg>`: it draws the given initials
  (A to Z, two at most, joined by a brighter star) from a small built-in stroke font on a 4 x 6 grid, each point nudged a
  little so the letters read as stars rather than type. It adds `[data-c="line"]` paths (`pathLength=1`) and
  `[data-c="star"]` / `"glow"` / `"and"` shapes, each with `--t`, the second at which it should appear, so the template
  draws it line by line in CSS. It styles by attribute, not class, because the build prefixes only the template's own
  class names. Initials outside A to Z are left out (with none left the sky simply has no constellation).
- **Gate**: the drawing is paused while "Tap to open" covers the invitation (`:root[data-gate]`), so it is seen from the start.
- **Scroll**: leaving the cover lifts the constellation to the top of the sky, smaller and fainter; the date sits inside
  a heart of stars whose line joins as it scrolls in; the story's line of stars grows; at the footer the constellation
  comes back down over the names.
- **Options**: `sky` (midnight, dusk, aurora, dawn) recolours one sky picture with a CSS filter (`sky.webp` for phones,
  `sky-wide.webp` from 700px wide); `star` (gold, silver, rose) sets `--star`; `lines` (lines, stars) hides the joining lines.
- **Sound**: its own 75-second piano and strings theme (`assets/music/written-in-stars.mp3`).
- **Later**: a star for each guest who replies (their name beside it) needs the replies on the guest's page, so it is not
  in this first version.

### Opening films on The Ring and The Snow Globe

All three films (The Music Box, The Ring, The Snow Globe) are `<video data-video data-video-onload>`: a silent film needs
no tap, so it plays by itself as soon as the cover is in view, once a visit. Scrolling while it plays ends it early (it
fades and the scroll animation takes over). The cover's cue keeps `data-play-video`, so where a browser refuses to start
it by itself (low-power mode) the tap plays it; a tap during the film stops it and scrolls on. The invitation carries
`data-video-waiting` until the film starts (at most 4 s), `data-video-playing` while it plays and `data-video-done` after.

- **The Snow Globe**: `intro-<scene>.mp4` plays inside the glass only (masked to the same ellipse as the drift), over the
  globe picture. Snow and gold whirl and settle; the film ends on the scene's day picture, so it simply fades away.
- **The Ring**: `intro-<backdrop>.mp4`, a velvet ring box opening with light rising from the empty slit, centred where the
  ring sits. The ring hides while it plays and rises out of the glow as the film fades. Two films are made (a green box
  in the dark and a blush box on ivory); `velvet`/`midnight` carry the dark one and `blush`/`ivory` the light one.

## Tap to open (music from the first moment)

Browsers start sound only after a tap, click or key press; scrolling is not one. Guests who only scrolled heard the music
halfway down, at their first tap. So on a guest's page with music the platform (`template-widgets.js`) opens every
invitation behind a light veil with a "Tap to open" button. That tap starts the music, and only then do the opening
screen (`data-intro`), the opening film (`data-video-onload`) and scrolling begin. It is not shown when the guest turned
the music off, under reduced motion, in the editor, on the template page's phone (its opening waits for its own play
button), or where a design already opens with its own button (`data-intro-manual`, `data-typewriter-begin`). A template can
opt out with `data-no-gate` on the invitation.

The track is also fetched whole as soon as the page opens (iPhones ignore `preload` for sound and used to fetch it only on
the first tap), so the music starts at once.
