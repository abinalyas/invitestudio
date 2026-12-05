# Bloom Reveal motion prototype

Serve the repository with `python3 -m http.server 4173` and visit `/prototypes/bloom-reveal/`.

Tap **Tap to bloom**, explore the schedule and photo gallery, submit a demo reply, and replay the opening. Music starts only through the music button. Demo replies are not stored or sent. Sample names, dates and venues are illustrative.

The prototype uses generated peony artwork, independent SVG petal layers animated with GSAP, a bounded Canvas petal burst and a selectively loaded Three.js light field. Reduced motion bypasses the animated opening and omits particle/WebGL effects. The SVG option is used rather than Rive, so a separate Rive runtime is unnecessary.

This isolated prototype is not registered as a production template. Connecting the existing wedding data, RSVP API and editor lifecycle is the next integration step after visual review. No changes to existing customer invitations are required to view it.

Vendored runtime versions: GSAP 3.15.1 and Three.js 0.187.0. Three.js license is in `vendor/LICENSE`. GSAP licensing information is in its distribution header and https://gsap.com/standard-license/.

Run the focused browser check with the repository's Playwright dependency installed:

```sh
node prototypes/bloom-reveal/smoke.cjs
```

Set `CHROMIUM_PATH` if Chromium is not at `/usr/bin/chromium`. The local server must already be running on port 4173.
