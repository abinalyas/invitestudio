/* © 2026 InviteStudio. All rights reserved. These templates, artwork and code are licensed only for use in an invitation built and hosted on InviteStudio (see /terms). Copying, extracting or re-hosting them is not permitted. */
/* Shared behaviour for packaged templates (see packaged-templates.js). Templates carry only markers:
 *   data-scroll-to="name"   scroll to the section marked data-tpl-section="name" inside the same invitation
 *   data-video="name"       an opening film (<video muted playsinline>). With data-video-onload it plays by itself while the
 *                           cover is in view; scrolling ends it early. The invitation carries data-video-playing while it
 *                           plays and data-video-done after. Once a visit; not in the editor, under reduced motion or on a
 *                           slow connection.
 *   data-play-video="name"  on a button: plays that film on a tap if it has not played (its data-scroll-to then waits for the
 *                           end); while it plays, the tap stops it and scrolls at once.
 *   (Tap to open)           on a guest's page with music, the platform opens the invitation behind a light veil and a
 *                           "Tap to open" button: browsers start sound only after a tap, and scrolling is not one. That tap starts
 *                           the music, and the opening, the opening film and scrolling wait for it. Not when the guest turned
 *                           music off, under reduced motion, in the editor, or where the design opens with its own button
 *                           (data-intro-manual, data-typewriter-begin). data-no-gate on the invitation opts out.
 *   data-chime="url"        on a button: also plays that short sound (a key being wound, a bell) when tapped, if the page has
 *                           the music button and the guest has not turned music off. The tap is a real touch, so it may sound.
 *   data-menu-toggle        open or close the template's menu (the .main-nav next to it)
 *   data-constellation="AB" on an <svg>: draws those initials (A to Z; two at most, joined by a brighter star) as a
 *                           constellation (Written in the Stars): [data-c="line"] paths (pathLength 1), [data-c="star"] / "glow" circles, each
 *                           with --t, the second at which it should appear, for the template's own drawing animation. Letters it
 *                           has no shape for are left out; with none left the svg stays empty.
 *   data-countdown="YYYY-MM-DD" with [data-cd="days|hours|minutes|seconds"] children
 *   data-reveal             fade (and rise, or scale) in once, when scrolled into view. The template styles the hidden
 *                           state under [data-reveal-armed]:not([data-revealed]) only, so without this script (or with
 *                           reduced motion) everything simply stays visible. A --rd custom property sets the delay.
 *   data-intro              an opening screen (a template declares one in its manifest). It is the first thing in the
 *                           invitation; the platform sizes it to what the guest sees (the scrolling frame, else the window),
 *                           holds the page still while it plays, and lifts it after data-intro-ms. data-intro-skip ends it, and so
 *                           does a tap anywhere on it or Escape (an opening with an "open" button plays its reveal instead),
 *                           data-intro-replay (anywhere in the invitation) plays it again, and it is skipped under reduced
 *                           motion or once seen this session. With data-wait (the template page's phone) it waits for a click on
 *                           data-intro-start, and an "intro-done" event is sent when it lifts.
 *                           A timed opening may hold a video too (below): it ends when the video does, or after data-intro-ms.
 *                           With data-intro-manual (an opening with a video and an "open" button) there is no timer:
 *                           the video in it (data-src-wide / data-src-tall, only the one that fits the frame is
 *                           downloaded) plays muted, the button [data-intro-open] appears at data-intro-at seconds (or
 *                           after a short wait if the video cannot play), and clicking it lifts the opening.
 *   data-film               a looping background film (a <video> with data-src-wide / data-src-tall and a poster). The platform
 *                           downloads only the file that fits the frame, plays it muted and looping once the opening has
 *                           lifted (the opening may be showing the same film), pauses it while the tab is hidden, and never
 *                           plays it under reduced motion (the poster stays). The template leaves it out of the editor.
 *   --frame-h               set on every invitation ([data-packaged-template]): the height of what the guest sees (the
 *                           editor's scrolling frame, else the window), kept current on resize. A template can pin a backdrop
 *                           (a film, a sky) to the visible frame with position:sticky and height:var(--frame-h).
 *   data-sound-toggle       the round music on/off button the platform adds to a template that has music (manifest "music"). Music is
 *                           on by default: the track starts downloading as soon as the button appears, and the first tap, key press or
 *                           click on the page starts it (browsers allow no sound before that). The button shows "on" until the guest
 *                           turns it off; turning it off is remembered for this visit only. The track stops when the page is redrawn
 *                           without a button (leaving the page) and pauses while the tab is hidden.
 *   data-tap="3"            tap a button [data-tap-button] that many times to reveal what follows (the date). Each tap plays a small
 *                           chime made in the browser (only once the guest has tapped). data-tap-armed shows the tapping state
 *                           (data-tapped counts), data-tap-done the revealed one; the hint [data-tap-hint] counts down with the
 *                           template's data-tap-label-more ("{n}" is replaced), -one and -done wording. data-tap-done in the
 *                           markup (the editor) skips the tapping, and without this script the date is simply shown.
 *   data-scratch            a gold foil to scratch away (a canvas the platform draws over [data-scratch-card]); at half
 *                           scratched, or on [data-scratch-reveal], it dissolves and data-scratched is set. Until then
 *                           data-scratch-armed is set, so a template can show a button and hide what follows. Without
 *                           canvas support the date is simply shown. data-scratched in the markup skips the foil.
 *                           data-scratch-foil="night" paints a dark bronze foil instead of the bright gold one.
 *   data-book="name"        a book whose leaves ([data-book-leaf], the first is the cover) turn like pages. The platform stacks the
 *                           leaves, sets data-page (the leaf on top, 0 = closed) and data-open on the book, data-turned on every
 *                           leaf before it, data-moving on a leaf while it turns, and --z (its stacking order). [data-book-next],
 *                           [data-book-prev] and [data-book-close] turn it (a leaf marked data-book-next opens on a tap, unless the
 *                           tap is on text being edited); a sideways swipe and the arrow keys do too. [data-book-count] shows
 *                           "2 / 5". Leaves that are not on top are inert, so only the open page can be read or focused. The sound
 *                           of a page turning (the cover thuds open and shut) plays on a turn (not when the guest turned the
 *                           music off, nor under reduced motion).
 *                           The page a book is open at is kept while the editor redraws the invitation. Without this script
 *                           every leaf simply shows, one after another.
 *   data-book-pull="name"   on a data-scroll-to link: scrolls to the book and opens it.
 *   data-shelf              a shelf of books seen face out, one at a time, that moves sideways instead of the page scrolling
 *                           (Bookshelf). Its [data-shelf-item]s get --o (place from the chosen one: -2, -1, 0, 1 ...), --abs and
 *                           --side (-1, 0, 1), and data-active on the chosen one; the shelf gets data-active (its index).
 *                           [data-shelf-prev] / [data-shelf-next], a sideways swipe, the wheel and the arrow keys move it; a tap on
 *                           another book chooses it, a tap on the chosen one (or [data-shelf-open]) brings it forward and opens it
 *                           (data-reading on the shelf, data-opened on the book's item), still closed: data-book-state="closed".
 *                           A tap on the book, [data-shelf-read] or the next control opens its cover (data-book-state="open");
 *                           the same controls turn its pages, and [data-shelf-read] closes the cover again. Turning back past the
 *                           cover, Escape or [data-shelf-open] put it back on the shelf (an open book closes first). [data-shelf-title] / [data-shelf-desc] show the chosen item's
 *                           data-title / data-desc, [data-shelf-count] "03 / 07" (while reading, the page: "2 / 5"), and
 *                           [data-shelf-dots] gets one button per book. The chosen item's data-tone is copied to the shelf
 *                           (data-tone, for a room that changes colour with the book) and its data-palette to [data-shelf-palette].
 *                           A data-scroll-to whose target is a shelf item chooses it. [data-shelf-go="n"] chooses book n (an open book
 *                           goes back first); [data-shelf-go="next"] the one after the chosen book and opens it, and is disabled on the last
 *                           book (or when what follows is not a book, such as the editor's "Add an event").
 *                           The choice is kept while the editor redraws. Without this script the books simply show in a row.
 *   data-ring3d             a 3D ring (The Ring) drawn by /vendor/ring3d.js, loaded only when an invitation has one. Its data-metal
 *                           (gold, rose, platinum), data-stone (diamond, none) and data-engrave (the words engraved inside the
 *                           band) come from the couple. Sections marked data-ring-pose="rx:-1 y:.3 s:1.2 spin:.2 link:1" say where
 *                           the ring should be while they are in view; between two, the ring moves smoothly from one pose to the
 *                           next as the guest scrolls (spin:0 brings it back to face the guest). The canvas goes inside the
 *                           element; once it has drawn, data-ring-ready is set, so the template can hide the still picture
 *                           ([data-ring-poster]) it shows until then. Not in the editor (data-still), under reduced motion, or
 *                           where WebGL is missing: the still picture stays.
 *   data-typewriter         an invitation typed as the guest scrolls (The Love Letter): each [data-type] block is typed as it
 *                           rises past the line where the paper leaves the machine ([data-typewriter-line] at data-typewriter-at
 *                           of its height). Untyped letters keep their place, a caret ([data-tw-caret]) follows the typing and the
 *                           invitation gets data-typing. With the music on, keys click and a finished block rings the bell
 *                           (key.mp3 and bell.mp3 in data-typewriter-sounds; data-typewriter-keys="off" for silence). In the
 *                           editor (data-still) and under reduced motion the text is simply all there.
 * Clicks are handled once on the document (composedPath reaches inside the editor's shadow root), so
 * scrolling stays inside the editor's device frame and never changes the page address.
 * hydratePackagedTemplates(node) is called after markup is drawn into a shadow root.
 */
(function () {
  "use strict";
  var roots = new Set();
  var reduce = function () { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; };

  function pad(n) { return String(n).padStart(2, "0"); }
  // The ceremony day counts from midnight in the viewer's own time zone (time zones come later, see the contract).
  function targetOf(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : NaN;
  }
  function tick() {
    roots.forEach(function (node) {
      if (!node.isConnected) { roots.delete(node); return; }
      var target = targetOf(node.getAttribute("data-countdown")), left = target - Date.now();
      var parts = isNaN(target) ? null : left <= 0 ? [0, 0, 0, 0] : [Math.floor(left / 864e5), Math.floor(left % 864e5 / 36e5), Math.floor(left % 36e5 / 6e4), Math.floor(left % 6e4 / 1e3)];
      ["days", "hours", "minutes", "seconds"].forEach(function (k, i) {
        var el = node.querySelector('[data-cd="' + k + '"]');
        // Only write when the text changes: the page-level observer below reacts to DOM changes, and writing the
        // same text again would trigger it again, forever.
        var next = parts ? pad(parts[i]) : "—";
        if (el && el.textContent !== next) el.textContent = next;
      });
    });
  }
  /* ---------- scroll reveals ---------- */
  var revealer = null;
  function revealObserver() {
    if (!revealer) revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.setAttribute("data-revealed", "");
        revealer.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    return revealer;
  }
  // The box the guest actually sees the element in: the nearest scrolling ancestor (the editor's device frame), else the window.
  function scroller(el) {
    for (var n = el.parentNode || el.host; n; n = n.parentNode || n.host) {
      if (n.nodeType === 1 && n.scrollHeight > n.clientHeight + 1) {
        var oy = window.getComputedStyle(n).overflowY;
        if (oy === "auto" || oy === "scroll") return n;
      }
    }
    return null;
  }
  function viewBox(el) {
    var n = scroller(el);
    return n ? n.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
  }

  /* ---------- videos the phone would not start ---------- */
  // Some phones refuse to start even a silent video until the guest touches the page (an iPhone in Low Power Mode, data-saver
  // modes, some in-app browsers): the poster stayed and the opening never played. Such a video is started again on the guest's
  // next touch, which every browser allows.
  var blockedVideos = new Set();
  function playVideo(video, onBlocked) {
    var attempt;
    try { attempt = video.play(); } catch (e) { attempt = null; }
    if (attempt && attempt.catch) attempt.catch(function (err) {
      if (err && err.name === "AbortError") return; // paused or given a new file on purpose
      blockedVideos.add(video);
      if (onBlocked) onBlocked();
    });
  }
  function retryVideos(e) {
    if (!blockedVideos.size || e.isTrusted === false) return;
    if (e.type === "pointerdown" && e.pointerType && e.pointerType !== "mouse") return;
    blockedVideos.forEach(function (video) {
      blockedVideos.delete(video);
      if (video.isConnected && video.paused && !video.ended && !document.hidden) playVideo(video);
    });
  }
  ["pointerdown", "pointerup", "touchend", "click", "keydown"].forEach(function (name) { document.addEventListener(name, retryVideos, { capture: true, passive: true }); });

  /* ---------- opening screen ---------- */
  var introState = new WeakMap(), introHtml = new WeakMap(), introLive = new Set();
  function introKey(el) {
    var root = el.closest("[data-packaged-template]");
    return "introSeen:" + window.location.pathname + ":" + (root ? root.getAttribute("data-packaged-template") : "");
  }
  function seen(key) { try { return window.sessionStorage.getItem(key) === "1"; } catch (e) { return false; } }
  function remember(key) { try { window.sessionStorage.setItem(key, "1"); } catch (e) { /* played again next time */ } }
  function forget(key) { try { window.sessionStorage.removeItem(key); } catch (e) { /* nothing to forget */ } }
  function sizeIntro(el, frame) { el.style.setProperty("--intro-h", (frame ? frame.clientHeight : window.innerHeight) + "px"); }
  /* ---------- "Tap to open" (the first tap starts the music) ---------- */
  // Browsers let a page start sound only after a tap, and scrolling is not one, so guests who only scroll heard the music
  // halfway down, at their first tap. On a guest's page with music (a sound button), the invitation now opens with a light
  // veil and "Tap to open": that tap starts the music, and only then do the opening, the opening film and scrolling begin.
  // Not when the guest turned the music off, under reduced motion, in the editor, nor where the design opens with its own
  // button (data-intro-manual, data-typewriter-begin) or opts out (data-no-gate on the invitation).
  var gateWait = new WeakMap();
  function gateWanted(root) {
    if (!root || root.hasAttribute("data-gate-open") || root.hasAttribute("data-no-gate")) return false;
    if (root.hasAttribute("data-gate")) return true;
    if (soundOn || soundOff() || reduce()) return false;
    if (!root.querySelector("[data-sound-toggle]") || root.closest("[data-still]")) return false;
    if (root.querySelector("[data-intro-manual],[data-intro][data-wait],[data-typewriter-begin]")) return false;
    setupGate(root);
    return root.hasAttribute("data-gate");
  }
  // Runs `fn` once the gate has been tapped (at once if there is none).
  function gateLater(root, fn) {
    if (!root || !root.hasAttribute("data-gate")) { fn(); return; }
    var list = gateWait.get(root) || [];
    list.push(fn); gateWait.set(root, list);
  }
  function setupGate(root) {
    if (root.hasAttribute("data-gate") || root.hasAttribute("data-gate-open")) return;
    var frame = scroller(root), box = frame || document.documentElement, before = box.style.overflow;
    var gate = document.createElement("div");
    gate.setAttribute("data-gate-veil", "");
    gate.setAttribute("role", "button");
    gate.setAttribute("tabindex", "0");
    gate.setAttribute("aria-label", "Tap to open the invitation with music");
    // It covers the invitation's first screen only (never the app around a preview): the frame it scrolls in, else the window.
    var h = Math.min(frame ? frame.clientHeight : window.innerHeight, root.offsetHeight || 9999);
    try { if (getComputedStyle(root).position === "static") root.style.position = "relative"; } catch (e) { /* positioned by its template */ }
    gate.style.cssText = "position:absolute;top:" + (frame ? Math.max(0, frame.scrollTop - root.offsetTop) : 0) + "px;height:" + h + "px;" +
      "left:0;right:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;padding-bottom:max(5vh,34px);cursor:pointer;" +
      // The whole first screen is softly dimmed and blurred, so the button reads as a cover over the invitation and never as a
      // second button on top of the design's own words (it sat over the names, the date and the designs' own buttons).
      "background:linear-gradient(to bottom,rgba(0,0,0,.14),rgba(0,0,0,.5));-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);" +
      "-webkit-tap-highlight-color:transparent";
    var pill = document.createElement("span");
    pill.style.cssText = "display:inline-flex;align-items:center;gap:10px;min-height:52px;padding:0 26px;border-radius:999px;" +
      "background:rgba(255,255,255,.9);color:#1c1714;font:600 15px/1 system-ui,-apple-system,'Segoe UI',sans-serif;letter-spacing:.04em;" +
      "box-shadow:0 10px 30px rgba(0,0,0,.28)";
    pill.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="17" cy="16" r="3"></circle></svg><span>Tap to open</span>';
    gate.appendChild(pill);
    try { pill.animate([{ transform: "scale(1)" }, { transform: "scale(1.05)" }, { transform: "scale(1)" }], { duration: 1800, iterations: Infinity, easing: "ease-in-out" }); } catch (e) { /* still */ }
    root.insertBefore(gate, root.firstChild);
    root.setAttribute("data-gate", "");
    box.style.overflow = "hidden";
    // Until it is opened, the invitation behind the cover is inert: keys and screen readers meet the cover first, not the links
    // and buttons it hides.
    var behind = [];
    Array.prototype.forEach.call(root.children, function (el) {
      if (el !== gate && !el.hasAttribute("inert")) { el.setAttribute("inert", ""); behind.push(el); }
    });
    var opened = false;
    function open() {
      if (opened) return;
      opened = true;
      // The music starts from this same tap (the page-wide listener hears it first); this only makes sure it was tried.
      if (!soundOn && !soundOff()) soundPlay();
      root.removeAttribute("data-gate");
      root.setAttribute("data-gate-open", "");
      behind.forEach(function (el) { el.removeAttribute("inert"); });
      box.style.overflow = before;
      try { gate.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: "ease-out" }); } catch (e) { /* removed at once */ }
      window.setTimeout(function () { if (gate.parentNode) gate.parentNode.removeChild(gate); }, 340);
      (gateWait.get(root) || []).forEach(function (fn) { try { fn(); } catch (e) { /* one opening failing does not stop the rest */ } });
      gateWait.delete(root);
    }
    gate.addEventListener("click", open);
    gate.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    try { gate.focus({ preventScroll: true }); } catch (e) { /* not focusable here */ }
  }
  function setupIntro(el) {
    // Kept clean (not waiting, not started) so it can be played again.
    var clean = el.cloneNode(true); clean.removeAttribute("data-wait");
    introHtml.set(el, clean.outerHTML);
    el.setAttribute("data-intro-ready", "");
    var wait = el.hasAttribute("data-wait"), key = introKey(el);
    if (reduce() || (!wait && seen(key))) { el.setAttribute("data-done", ""); return; }
    var frame = scroller(el), box = frame || document.documentElement, before = box.style.overflow;
    sizeIntro(el, frame);
    box.style.overflow = "hidden"; // the page stays still behind the opening
    introLive.add(el);
    introState.set(el, { key: key, demo: wait, frame: frame, timer: 0, timers: [], video: null, started: false, finished: false, unlock: function () { box.style.overflow = before; } });
    if (wait) return;
    var root = el.closest("[data-packaged-template]");
    if (gateWanted(root)) { gateLater(root, function () { startIntro(el); }); return; }
    startIntro(el);
  }
  // The opening's muted video, if it has one: only the file that fits the frame (portrait or landscape) is fetched.
  // `onTime` hears the playback position; `onFail` hears that the video cannot play (an error; autoplay refused is not one).
  function startVideo(el, st, onTime, onFail) {
    var video = el.querySelector("video[data-src-wide],video[data-src-tall]");
    if (!video) return null;
    var w = st.frame ? st.frame.clientWidth : window.innerWidth, h = st.frame ? st.frame.clientHeight : window.innerHeight;
    var wide = video.getAttribute("data-src-wide"), tall = video.getAttribute("data-src-tall");
    var src = h > w ? (tall || wide) : (wide || tall);
    if (!src) return null;
    st.video = video;
    video.muted = true; video.defaultMuted = true; video.playsInline = true;
    video.setAttribute("muted", ""); video.setAttribute("playsinline", "");
    video.addEventListener("playing", function () { st.blocked = false; el.setAttribute("data-playing", ""); });
    if (onTime) video.addEventListener("timeupdate", function () { onTime(video.currentTime); });
    video.addEventListener("error", function () { if (onFail) onFail(); });
    video.src = src;
    // Refused (the phone wants a touch first): the poster stays, and the guest's first tap plays the film (see skipIntro).
    playVideo(video, function () { if (!st.finished) st.blocked = true; });
    return video;
  }
  // An opening that ends when the guest presses its button: the button appears once the video has had time to play.
  function playOpening(el, st) {
    var showButton = function () { el.setAttribute("data-button", ""); };
    var at = parseFloat(el.getAttribute("data-intro-at")) || 3.5;
    // The button never depends on the video alone.
    st.timers.push(window.setTimeout(showButton, at * 1000 + 500));
    startVideo(el, st, function (t) { if (t >= at) showButton(); }, showButton);
  }
  function startIntro(el) {
    var st = introState.get(el);
    if (!st || st.finished || st.started) return;
    st.started = true;
    el.removeAttribute("data-wait");
    // While the opening plays, what it covers is inert: Tab and screen readers meet the opening (and its skip), not the
    // links hidden behind it.
    st.behind = [];
    var host = el.closest("[data-packaged-template]");
    if (host) Array.prototype.forEach.call(host.children, function (child) {
      if (child !== el && !child.contains(el) && !child.hasAttribute("inert") && !child.hasAttribute("data-gate-veil")) { child.setAttribute("inert", ""); st.behind.push(child); }
    });
    if (el.hasAttribute("data-intro-manual")) { playOpening(el, st); return; }
    // A timed opening ends after data-intro-ms, or sooner when its video ends (or cannot play).
    var finish = function () { finishIntro(el); };
    st.timer = window.setTimeout(finish, parseInt(el.getAttribute("data-intro-ms"), 10) || 9400);
    var video = startVideo(el, st, null, finish);
    if (video) video.addEventListener("ended", finish);
  }
  function finishIntro(el, quick) {
    var st = introState.get(el);
    if (!st || st.finished) return;
    st.finished = true;
    introLive.delete(el);
    window.clearTimeout(st.timer);
    st.timers.forEach(function (t) { window.clearTimeout(t); });
    if (st.video) { blockedVideos.delete(st.video); try { st.video.pause(); } catch (e) { /* already stopped */ } }
    if (!st.demo) remember(st.key);
    (st.behind || []).forEach(function (child) { child.removeAttribute("inert"); });
    st.unlock();
    el.removeAttribute("data-wait");
    var done = function () {
      el.setAttribute("data-done", "");
      el.dispatchEvent(new CustomEvent("intro-done", { bubbles: true, composed: true }));
    };
    if (quick) { done(); return; }
    el.setAttribute("data-leaving", "");
    window.setTimeout(done, 900);
  }
  // A tap on a playing opening, or Escape: the guest wants the invitation now. Returns whether it did anything.
  function skipIntro(el, now) {
    var st = introState.get(el);
    if (!st || !st.started || st.finished) return false;
    // The phone refused to start the film before a touch: this first tap plays it (retryVideos has just started it again)
    // instead of skipping an opening the guest has not seen. A timed opening gets its full time from now.
    if (st.blocked && st.video && !now) {
      st.blocked = false;
      if (st.video.paused) playVideo(st.video);
      if (!el.hasAttribute("data-intro-manual")) {
        window.clearTimeout(st.timer);
        st.timer = window.setTimeout(function () { finishIntro(el); }, parseInt(el.getAttribute("data-intro-ms"), 10) || 9400);
      }
      return true;
    }
    if (el.hasAttribute("data-intro-manual")) openIntro(el); else finishIntro(el);
    return true;
  }
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    introLive.forEach(function (el) { if (!el.isConnected) introLive.delete(el); else skipIntro(el, true); });
  });
  // The guest presses the opening's button: the template plays its own reveal (data-opening), then the page is theirs.
  function openIntro(el) {
    var st = introState.get(el);
    if (!st || st.finished || el.hasAttribute("data-opening")) return;
    el.setAttribute("data-opening", "");
    window.setTimeout(function () { finishIntro(el, true); }, reduce() ? 250 : 1200);
  }

  /* ---------- background music ---------- */
  // One track plays at a time, from the first button on the page (several can exist while the page redraws). Music is on by default.
  // Browsers do not let a page start sound before the guest has touched it, so the track is downloaded as soon as the button
  // appears and starts on the first tap, key press or click anywhere on the page (a tap on the opening's own button counts).
  // Turning it off is remembered for this visit only, so the next visit starts with music again.
  var SOUND_KEY = "invitestudio-sound", soundButtons = new Set(), soundAudio = null, soundWanted = false, soundTimer = 0, soundResume = false;
  // soundOn is what the guest asked for (the button shows it at once); soundTurn grows with every on/off, so a slow play() or a fade
  // started by an earlier tap never overrides a later one.
  var soundOn = false, soundTurn = 0;
  // The choice is kept in sessionStorage: an "off" chosen on one invitation (or on an earlier visit) must not silence every
  // invitation on this site for ever. An "off" that older versions kept in localStorage is cleared once.
  function soundStore() { try { return window.sessionStorage; } catch (e) { return null; } }
  try { if (window.localStorage && window.localStorage.getItem(SOUND_KEY)) window.localStorage.removeItem(SOUND_KEY); } catch (e) { /* storage blocked */ }
  function soundOff() { try { var store = soundStore(); return Boolean(store) && store.getItem(SOUND_KEY) === "off"; } catch (e) { return false; } }
  function soundSave(on) { try { var store = soundStore(); if (store) store.setItem(SOUND_KEY, on ? "on" : "off"); } catch (e) { /* asked again next time */ } }
  // Before the first touch the music is "on, waiting": the button shows on (music is the default), and pressing it starts the track.
  function soundPending() { return !soundOn && !soundWanted && !soundOff(); }
  function soundPaint() {
    var on = soundOn, pending = !on && soundButtons.size && soundPending();
    soundButtons.forEach(function (b) {
      b.setAttribute("data-sound", on || pending ? "on" : "off");
      b.setAttribute("aria-pressed", String(on || Boolean(pending)));
      b.setAttribute("aria-label", on ? "Turn the music off" : pending ? "Play the music" : "Turn the music on");
    });
  }
  // The track is fetched as soon as there is a button, so it can start at once on the first touch instead of downloading then.
  function soundPrepare() {
    var first = null;
    soundButtons.forEach(function (b) { if (!first && b.isConnected) first = b; });
    if (!first) return;
    var src = first.getAttribute("data-sound-src");
    if (!src) return;
    if (!soundAudio) {
      soundAudio = new Audio(); soundAudio.loop = true; soundAudio.preload = "auto";
      // Paused by the browser itself (another app took the sound, headphones unplugged): the button follows.
      soundAudio.addEventListener("pause", function () { if (!document.hidden && soundOn && !soundAudio.ended && soundAudio.readyState > 0) { soundOn = false; soundTurn++; } soundPaint(); });
      soundAudio.addEventListener("playing", soundPaint);
    }
    if (soundAudio.getAttribute("data-src") !== src) {
      soundAudio.setAttribute("data-src", src); soundAudio.src = src;
      try { soundAudio.load(); } catch (e) { /* fetched on play instead */ }
      // iPhones ignore preload for sound and only fetch the track on the first tap, so the music came seconds late on mobile
      // data. The whole track is fetched now instead, and the player switches to it while it is still silent.
      try {
        fetch(src).then(function (r) { return r.ok ? r.blob() : null; }).then(function (blob) {
          if (!blob || !soundAudio || soundAudio.getAttribute("data-src") !== src || soundOn || !soundAudio.paused) return;
          var local = URL.createObjectURL(blob), player = soundAudio;
          // If the browser will not play the downloaded copy (a security policy that blocks blob: addresses did this on every
          // design), the player goes straight back to the file on the server instead of staying silent.
          player.addEventListener("error", function back() {
            player.removeEventListener("error", back);
            if (player.src !== local) return;
            try { URL.revokeObjectURL(local); } catch (e) { /* already gone */ }
            player.src = src;
            try { player.load(); } catch (e) { /* fetched on play instead */ }
          });
          player.src = local;
          try { player.load(); } catch (e) { /* plays from the file on the first tap */ }
        }).catch(function () { /* plays from the network instead */ });
      } catch (e) { /* no fetch: plays from the network */ }
    }
  }
  function soundSync() {
    soundButtons.forEach(function (b) { if (!b.isConnected) soundButtons.delete(b); });
    if (!soundButtons.size) { soundWanted = false; soundOn = false; soundTurn++; if (soundAudio) { try { soundAudio.pause(); } catch (e) { /* stopped already */ } window.clearInterval(soundTimer); } }
    else soundPrepare();
    soundPaint();
  }
  // A fade always ends, and `done` always runs once: when the volume arrives, when the device does not let a page change it
  // (iPhones and iPads always read 1; some phone browsers throw), or after a second at most. A fade that never finished left
  // the music playing after the guest turned it off.
  function soundFade(to, done) {
    window.clearInterval(soundTimer);
    var a = soundAudio;
    if (!a) return;
    var started = Date.now(), over = false;
    var finish = function () { if (over) return; over = true; window.clearInterval(soundTimer); try { a.volume = to; } catch (e) { /* fixed volume */ } if (done) done(); };
    soundTimer = window.setInterval(function () {
      var v, step = 0.04;
      try {
        v = a.volume;
        if (Math.abs(v - to) <= step || Date.now() - started > 1000) { finish(); return; }
        a.volume = v < to ? v + step : v - step;
        if (a.volume === v) finish();
      } catch (e) { finish(); }
    }, 60);
  }
  function soundPlay() {
    var first = null;
    soundButtons.forEach(function (b) { if (!first && b.isConnected) first = b; });
    if (!first) return;
    var vol = Math.min(1, Math.max(0.05, parseFloat(first.getAttribute("data-sound-volume")) || 0.35));
    soundPrepare();
    if (!soundAudio) return;
    var turn = ++soundTurn;
    soundOn = true; soundPaint();
    // Still playing (it was fading out after an "off"): fade back up.
    if (!soundAudio.paused) { soundWanted = true; soundFade(vol); return; }
    window.clearInterval(soundTimer);
    try { soundAudio.volume = 0; } catch (e) { /* fixed volume */ }
    var attempt;
    try { attempt = soundAudio.play(); } catch (e) { attempt = Promise.reject(e); }
    // If the browser refuses (it wants a different kind of touch), the next gesture tries again.
    var started = function () {
      if (turn !== soundTurn) { if (!soundOn) { try { soundAudio.pause(); } catch (e) { /* stopped already */ } } return; }
      soundWanted = true; soundPaint(); soundFade(vol);
    };
    var refused = function () { if (turn !== soundTurn) return; soundWanted = false; soundOn = false; soundPaint(); };
    if (attempt && attempt.then) attempt.then(started, refused); else started();
  }
  function soundStop() {
    var turn = ++soundTurn;
    soundOn = false; soundPaint();
    if (!soundAudio) return;
    soundFade(0, function () { if (turn !== soundTurn) return; try { soundAudio.pause(); } catch (e) { /* stopped already */ } soundPaint(); });
  }
  // The first touch of the page starts the music, unless the guest turned it off before.
  function soundGesture(e) {
    if (soundWanted || soundOn || soundOff() || !soundButtons.size) return;
    // Only the guest's own touch counts: a click made by a script (an opening that opens itself) cannot start sound.
    if (e.isTrusted === false) return;
    // A finger's pointerdown never unlocks sound, and a try made then would be refused just before the touchend that would have worked.
    if (e.type === "pointerdown" && e.pointerType && e.pointerType !== "mouse") return;
    var path = e.composedPath ? e.composedPath() : [e.target];
    for (var i = 0; i < path.length; i++) { if (path[i] && path[i].nodeType === 1 && path[i].hasAttribute("data-sound-toggle")) return; }
    soundPlay();
  }
  // Several kinds of touch, because browsers differ in which one lets a page start sound (a touch's pointerdown does not on most
  // phones; its touchend, pointerup or click does). A refused try is simply made again on the next one.
  ["pointerdown", "pointerup", "touchend", "click", "keydown"].forEach(function (name) { document.addEventListener(name, soundGesture, { capture: true, passive: true }); });
  document.addEventListener("visibilitychange", function () {
    if (!soundAudio) return;
    if (document.hidden) { soundResume = !soundAudio.paused; if (soundResume) soundAudio.pause(); }
    else if (soundResume) { soundResume = false; if (soundOn) { var p = soundAudio.play(); if (p && p.then) p.then(soundPaint, function () { soundOn = false; soundPaint(); }); } }
  });
  function soundToggle() {
    if (soundOn) { soundSave(false); soundWanted = true; soundStop(); }
    else { soundSave(true); soundWanted = true; soundPlay(); }
  }

  /* ---------- tap to reveal ---------- */
  // Original blossom chimes, made with the browser's own synthesiser. The audio context is created on the first tap,
  // so it is always started by the guest (browsers refuse sound before that); the reveal works the same without it.
  var chimeCtx = null;
  function chime(step) {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!chimeCtx) chimeCtx = new Ctx();
      if (chimeCtx.state === "suspended") chimeCtx.resume();
      var ctx = chimeCtx, now = ctx.currentTime;
      var notes = step === 1 ? [880, 1320] : step === 2 ? [784, 1175, 1568] : [659, 880, 1109, 1760];
      notes.forEach(function (f, i) {
        var start = now + i * 0.045, osc = ctx.createOscillator(), gain = ctx.createGain(), shimmer = ctx.createOscillator(), sg = ctx.createGain();
        osc.type = "sine"; osc.frequency.setValueAtTime(f, start);
        shimmer.type = "sine"; shimmer.frequency.setValueAtTime(f * 2.01, start);
        sg.gain.setValueAtTime(0.0001, start);
        sg.gain.exponentialRampToValueAtTime(step === 3 ? 0.012 : 0.007, start + 0.025);
        sg.gain.exponentialRampToValueAtTime(0.0001, start + (step === 3 ? 0.85 : 0.58));
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(step === 3 ? 0.095 : 0.075, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + (step === 3 ? 0.95 : 0.62));
        osc.connect(gain); gain.connect(ctx.destination);
        shimmer.connect(sg); sg.connect(ctx.destination);
        osc.start(start); shimmer.start(start);
        osc.stop(start + 1.02); shimmer.stop(start + 0.98);
      });
    } catch (e) { /* the sound is decoration; the reveal still works */ }
  }
  function setupTap(el) {
    el.setAttribute("data-tap-ready", "");
    if (el.hasAttribute("data-tap-done")) return;
    el.setAttribute("data-tap-armed", "");
    el.setAttribute("data-tapped", "0");
  }
  function tapOnce(el) {
    if (!el.hasAttribute("data-tap-armed") || el.hasAttribute("data-tap-done")) return;
    var need = parseInt(el.getAttribute("data-tap"), 10) || 3, n = (parseInt(el.getAttribute("data-tapped"), 10) || 0) + 1;
    el.setAttribute("data-tapped", String(n));
    chime(Math.min(n, 3));
    var hint = el.querySelector("[data-tap-hint]"), button = el.querySelector("[data-tap-button]");
    if (n >= need) {
      el.setAttribute("data-tap-done", "");
      if (hint && el.getAttribute("data-tap-label-done")) hint.textContent = el.getAttribute("data-tap-label-done");
      if (button) { button.disabled = true; button.setAttribute("aria-label", el.getAttribute("data-tap-label-done") || ""); }
      return;
    }
    var left = need - n, text = el.getAttribute(left === 1 ? "data-tap-label-one" : "data-tap-label-more");
    if (hint && text) hint.textContent = text.replace("{n}", String(left));
    if (button) button.setAttribute("aria-label", (text || "").replace("{n}", String(left)));
  }

  /* ---------- scratch card ---------- */
  var scratchState = new WeakMap();
  function revealScratch(el, burst) {
    var st = scratchState.get(el);
    if (el.hasAttribute("data-scratched")) return;
    el.setAttribute("data-scratched", "");
    var card = el.querySelector("[data-scratch-card]");
    if (burst && card && !reduce()) {
      var box = document.createElement("div"), w = card.offsetWidth || 300, h = card.offsetHeight || 150;
      box.setAttribute("data-scratch-burst", "");
      box.style.top = h / 2 + "px";
      for (var i = 0; i < 18; i++) {
        var petal = document.createElement("i"), a = (Math.PI * 2 * i) / 18 + Math.random() * 0.4, d = 60 + Math.random() * 110;
        petal.style.setProperty("--x", Math.round(Math.cos(a) * d * (w / 260)) + "px");
        petal.style.setProperty("--y", Math.round(Math.sin(a) * d - 30) + "px");
        petal.style.setProperty("--r", Math.round(Math.random() * 540 - 270) + "deg");
        petal.style.animationDelay = Math.random() * 0.2 + "s";
        box.appendChild(petal);
      }
      card.appendChild(box);
      window.setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 2200);
    }
    if (st && st.observer) st.observer.disconnect();
  }
  function setupScratch(el) {
    el.setAttribute("data-scratch-ready", "");
    if (el.hasAttribute("data-scratched")) return;
    var card = el.querySelector("[data-scratch-card]"), canvas = document.createElement("canvas"), ctx = null;
    if (!card) { el.setAttribute("data-scratched", ""); return; }
    try { ctx = canvas.getContext && canvas.getContext("2d", { willReadFrequently: true }); } catch (e) { ctx = null; }
    if (!ctx) { el.setAttribute("data-scratched", ""); return; } // never hide the date from anyone
    canvas.setAttribute("data-scratch-canvas", ""); canvas.setAttribute("aria-hidden", "true");
    card.appendChild(canvas);
    el.setAttribute("data-scratch-armed", "");
    var label = el.getAttribute("data-scratch-label") || "Scratch to reveal";
    var st = { touched: false, drawing: false, last: null, checked: 0, observer: null };
    scratchState.set(el, st);
    function paint() {
      if (st.touched || el.hasAttribute("data-scratched")) return;
      var r = card.getBoundingClientRect(), w = r.width, h = r.height;
      if (w < 2 || h < 2) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      if (el.getAttribute("data-scratch-foil") === "night") { paintNight(w, h); return; }
      var g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#A98443"); g.addColorStop(0.22, "#E8D3A2"); g.addColorStop(0.5, "#C9A762"); g.addColorStop(0.78, "#F0E0B6"); g.addColorStop(1, "#A98443");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < Math.round((w * h) / 90); i++) {
        ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.10)" : "rgba(70,45,10,0.08)";
        ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
      }
      ctx.strokeStyle = "rgba(70,45,10,0.35)"; ctx.lineWidth = 1; ctx.strokeRect(10.5, 10.5, w - 21, h - 21);
      ctx.fillStyle = "rgba(60,40,10,0.78)"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "italic 500 " + Math.max(16, Math.round(h * 0.2)) + 'px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(label, w / 2, h / 2 - h * 0.04);
      ctx.font = Math.max(11, Math.round(h * 0.09)) + "px Georgia, serif";
      ctx.fillText("\u2726", w / 2, h / 2 + h * 0.22);
    }
    // data-scratch-foil="night": a dark bronze foil with a soft sheen, gold speckles, a gold edge that follows the card's
    // rounded corners and small spaced capitals (a template on a night sky, where bright gold would glare).
    function paintNight(w, h) {
      var g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#211a24"); g.addColorStop(0.45, "#5b4938"); g.addColorStop(1, "#211923");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      var sheen = ctx.createLinearGradient(0, 0, w, 0);
      sheen.addColorStop(0, "rgba(255,255,255,0.04)"); sheen.addColorStop(0.5, "rgba(255,231,190,0.32)"); sheen.addColorStop(1, "rgba(255,255,255,0.04)");
      ctx.fillStyle = sheen; ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 70; i++) {
        ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, Math.random() * 1.1 + 0.25, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,226,177," + (Math.random() * 0.35 + 0.08) + ")"; ctx.fill();
      }
      var radius = parseFloat(window.getComputedStyle(card).borderTopLeftRadius) || 0;
      ctx.strokeStyle = "rgba(245,210,157,0.8)"; ctx.lineWidth = 1; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(0.5, 0.5, w - 1, h - 1, Math.min(radius, h / 2)); else ctx.rect(0.5, 0.5, w - 1, h - 1);
      ctx.stroke();
      ctx.fillStyle = "#f7dfb8"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "600 " + (w < 430 ? 8 : 10) + 'px "DM Sans", Arial, sans-serif';
      if ("letterSpacing" in ctx) ctx.letterSpacing = w < 430 ? "2px" : "3px";
      ctx.fillText("\u2727  " + label.toUpperCase() + "  \u2727", w / 2, h / 2);
      if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    }
    paint();
    if (typeof ResizeObserver !== "undefined") { st.observer = new ResizeObserver(paint); st.observer.observe(card); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint, function () {});
    function at(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function stroke(from, to) {
      ctx.globalCompositeOperation = "destination-out"; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 40;
      ctx.beginPath(); ctx.moveTo((from || to).x, (from || to).y); ctx.lineTo(to.x, to.y); ctx.stroke();
    }
    function check(force) {
      var now = Date.now();
      if (!force && now - st.checked < 140) return;
      st.checked = now;
      if (el.hasAttribute("data-scratched")) return;
      try {
        var data = ctx.getImageData(0, 0, canvas.width, canvas.height).data, total = Math.floor(data.length / 4), seen = 0, clear = 0;
        for (var i = 0; i < total; i += 6) { seen++; if (data[i * 4 + 3] < 128) clear++; }
        if (seen && clear / seen >= 0.5) revealScratch(el, true);
      } catch (e) { /* unreadable canvas: the button still works */ }
    }
    canvas.addEventListener("pointerdown", function (e) {
      if (el.hasAttribute("data-scratched")) return;
      st.touched = true; st.drawing = true;
      try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* not critical */ }
      st.last = at(e); stroke(null, st.last);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!st.drawing) return;
      var p = at(e); stroke(st.last, p); st.last = p; check(false);
    });
    var end = function () { if (!st.drawing) return; st.drawing = false; st.last = null; check(true); };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
  }
  function replayIntro(scope) {
    var el = scope && scope.querySelector("[data-intro]"), html = el && introHtml.get(el);
    if (!el || !html) return;
    forget(introKey(el));
    var frame = scroller(el);
    if (frame) frame.scrollTo(0, 0); else window.scrollTo(0, 0);
    el.outerHTML = html;
    hydrate(scope);
  }
  /* ---------- looping background film (data-film) ---------- */
  var films = new Set();
  // Not named playFilm: that is the play-film button's handler further down, and a second function of the same name replaced
  // this one, so looping films (Boarding Pass's clouds) never started.
  function playLoopFilm(video) { playVideo(video); }
  function setupFilm(video) {
    video.setAttribute("data-film-ready", "");
    if (reduce()) return;
    var wide = video.getAttribute("data-src-wide"), tall = video.getAttribute("data-src-tall");
    if (!wide && !tall) return;
    video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true;
    video.setAttribute("muted", ""); video.setAttribute("playsinline", "");
    video.addEventListener("playing", function () { video.setAttribute("data-playing", ""); });
    films.add(video);
    var root = video.closest("[data-packaged-template]") || video.parentNode;
    // The file is chosen when the film starts: while an opening is up the frame does not scroll, so it cannot be found
    // (and measured) until the opening has lifted.
    var start = function () {
      if (!video.getAttribute("src")) {
        var f = scroller(video), w = f ? f.clientWidth : window.innerWidth, h = f ? f.clientHeight : window.innerHeight;
        video.setAttribute("src", h > w ? (tall || wide) : (wide || tall));
      }
      playLoopFilm(video);
    };
    if (root && root.querySelector("[data-intro]:not([data-done])")) {
      root.addEventListener("intro-done", function once() { root.removeEventListener("intro-done", once); start(); });
    } else start();
  }
  document.addEventListener("visibilitychange", function () {
    films.forEach(function (video) {
      if (!video.isConnected) { films.delete(video); return; }
      if (!video.getAttribute("src")) return;
      if (document.hidden) video.pause(); else playLoopFilm(video);
    });
  });

  /* ---------- books whose pages turn (data-book) ---------- */
  var bookMemory = {}, rustleCtx = null;
  function bookKey(el) {
    var root = el.closest("[data-packaged-template]");
    return (root ? root.getAttribute("data-packaged-template") : "") + ":" + (el.getAttribute("data-book") || "");
  }
  function bookLeaves(el) {
    return Array.prototype.filter.call(el.querySelectorAll("[data-book-leaf]"), function (leaf) { return leaf.closest("[data-book]") === el; });
  }
  // The sound of a real page turning (and of the cover opening or closing): short recordings in /assets/sounds, played
  // through one sound context at a slightly different pitch each time so no two turns sound the same. Until they have
  // loaded, or where they cannot, a soft rustle is made in the browser instead. Decoration only.
  var bookSounds = null;
  function bookAudio() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!rustleCtx) {
      try { rustleCtx = new Ctx(); } catch (e) { return null; }
      bookSounds = {};
      ["page-turn", "book-open"].forEach(function (name) {
        try {
          fetch("/assets/sounds/" + name + ".mp3").then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (data) {
            if (!data) return;
            rustleCtx.decodeAudioData(data, function (buf) { bookSounds[name] = buf; }, function () { /* the made-up rustle stays */ });
          }).catch(function () { /* the made-up rustle stays */ });
        } catch (e) { /* no fetch: the made-up rustle stays */ }
      });
    }
    if (rustleCtx.state !== "running") { try { rustleCtx.resume(); } catch (e) { /* tried again on the next turn */ } }
    return rustleCtx;
  }
  // A dragged page sounds as it lifts (liftSounded); the turn that drag ends in does not sound a second time.
  var liftSounded = false;
  function rustle(cover) {
    if (reduce() || soundOff()) return;
    try {
      var ctx = bookAudio();
      if (!ctx) return;
      var sample = bookSounds && (cover ? bookSounds["book-open"] || bookSounds["page-turn"] : bookSounds["page-turn"]);
      var src = ctx.createBufferSource(), gain = ctx.createGain();
      if (sample) {
        src.buffer = sample;
        src.playbackRate.value = cover ? 0.96 + Math.random() * 0.08 : 0.9 + Math.random() * 0.22;
        gain.gain.value = cover ? 0.55 : 0.45;
        src.connect(gain);
      } else {
        var len = Math.floor(ctx.sampleRate * 0.5), buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0), band = ctx.createBiquadFilter();
        for (var i = 0; i < len; i++) { var t = i / len; data[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 2) * (0.55 + 0.45 * Math.random()); }
        band.type = "bandpass"; band.frequency.setValueAtTime(1800, ctx.currentTime); band.frequency.linearRampToValueAtTime(3600, ctx.currentTime + 0.45); band.Q.value = 0.6;
        gain.gain.value = 0.06;
        src.buffer = buf; src.connect(band); band.connect(gain);
      }
      gain.connect(ctx.destination);
      src.start();
    } catch (e) { /* the sound is decoration; the page still turns */ }
  }
  function bookShow(el, page, how) {
    var leaves = bookLeaves(el), n = leaves.length;
    if (!n) return;
    page = Math.max(0, Math.min(n - 1, page | 0));
    var before = parseInt(el.getAttribute("data-page"), 10), instant = how === "instant" || reduce();
    if (instant) el.setAttribute("data-book-instant", "");
    el.setAttribute("data-page", String(page));
    if (page > 0) el.setAttribute("data-open", ""); else el.removeAttribute("data-open");
    leaves.forEach(function (leaf, i) {
      var turned = i < page, wasTurned = leaf.hasAttribute("data-turned");
      if (turned) leaf.setAttribute("data-turned", ""); else leaf.removeAttribute("data-turned");
      // Unturned leaves: the first on top. Turned leaves: the last one turned on top.
      leaf.style.setProperty("--z", String(turned ? i + 1 : n * 2 - i));
      if (!instant && turned !== wasTurned) {
        leaf.setAttribute("data-moving", "");
        window.clearTimeout(leaf._bookTimer);
        leaf._bookTimer = window.setTimeout(function () { leaf.removeAttribute("data-moving"); }, 1100);
      }
      if (i === page) { leaf.removeAttribute("inert"); leaf.removeAttribute("aria-hidden"); }
      else { leaf.setAttribute("inert", ""); leaf.setAttribute("aria-hidden", "true"); }
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-book-count]"), function (c) { c.textContent = page > 0 ? page + " / " + (n - 1) : ""; });
    Array.prototype.forEach.call(el.querySelectorAll("[data-book-prev]"), function (b) { if (b.tagName === "BUTTON") b.disabled = page === 0; });
    Array.prototype.forEach.call(el.querySelectorAll("[data-book-next]"), function (b) { if (b.tagName === "BUTTON") b.disabled = page === n - 1; });
    bookMemory[bookKey(el)] = page;
    if (instant) window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { el.removeAttribute("data-book-instant"); }); });
    if (how === "touch" && !isNaN(before) && before !== page) { if (liftSounded) liftSounded = false; else rustle(before === 0 || page === 0); }
    var shelf = el.closest("[data-shelf]");
    if (shelf && shelf.hasAttribute("data-shelf-ready")) shelfSync(shelf);
  }
  function bookTurn(el, by) { bookShow(el, (parseInt(el.getAttribute("data-page"), 10) || 0) + by, "touch"); }
  function setupBook(el) {
    el.setAttribute("data-book-ready", "");
    if (!reduce() && !soundOff()) bookAudio(); // load the page sounds now, so the first turn has them
    var saved = bookMemory[bookKey(el)];
    bookShow(el, typeof saved === "number" ? saved : 0, "instant");
    // The page follows the hand: a sideways drag lifts the leaf at its edge (the cover too, while the book is closed) and turns
    // it about the spine, its free edge kept under the pointer; let go past halfway, or with a flick, and it turns, otherwise it
    // falls back. While dragged the leaf carries data-dragging and --drag-a (the angle, 0 to -180deg), --lift (0 to 1, how far it
    // stands off the page) and --grab (-1 at the top edge to 1 at the bottom, where it was taken), for the template to bend and light it.
    var drag = null;
    var held = function () { var s = el.closest("[data-shelf]"); return Boolean(s && s.hasAttribute("data-shelf-ready") && !s.hasAttribute("data-reading")); };
    var dragSet = function (e) {
      var r = Math.max(-1, Math.min(1, (e.clientX - drag.spine) / drag.w)), a = -Math.acos(r) * 180 / Math.PI;
      drag.a = a;
      drag.leaf.style.setProperty("--drag-a", a.toFixed(2) + "deg");
      drag.leaf.style.setProperty("--lift", Math.sin(-a * Math.PI / 180).toFixed(3));
    };
    var dragEnd = function (e, cancel) {
      if (!drag) return;
      var d = drag; drag = null;
      if (!d.leaf) return;
      var now = Date.now(), v = now - d.lt > 120 ? 0 : d.vx || 0, page = parseInt(el.getAttribute("data-page"), 10) || 0;
      var done = !cancel && (d.fwd ? (d.a < -90 || v < -0.45) && v < 0.45 : (d.a > -90 || v > 0.45) && v > -0.45);
      d.leaf.removeAttribute("data-dragging");
      el.removeAttribute("data-book-dragging");
      ["--drag-a", "--lift", "--grab"].forEach(function (k) { d.leaf.style.removeProperty(k); });
      el._bookSwiped = now;
      bookShow(el, done ? page + (d.fwd ? 1 : -1) : page, "touch");
    };
    // The page turned to the left is inert (hidden from keys and readers on one-page screens), so a press on it lands on what is
    // behind the book: the press is taken on the shelf (or the book) and kept when it falls within the book.
    var host = el.closest("[data-shelf]") || el;
    host.addEventListener("pointerdown", function (e) {
      drag = null;
      if (held() || (e.pointerType === "mouse" && e.button !== 0)) return;
      var t = e.target;
      if (t && t.closest && t.closest("[data-edit],[data-photo-add],a,button,input,textarea,select")) return;
      if (host !== el) {
        var item = el.closest("[data-shelf-item]");
        if (item && !item.hasAttribute("data-opened")) return;
        if (!el.contains(t)) {
          var r = el.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
          if (item && t && t.closest && t.closest("[data-shelf-item]") === item) return;
        }
      }
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, leaf: null, lx: e.clientX, lt: Date.now(), vx: 0 };
      // A mouse press on the book would otherwise start selecting text as it drags.
      if (e.pointerType === "mouse" && e.cancelable) e.preventDefault();
    });
    el.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.leaf) {
        if (Math.abs(dx) < 8) { if (Math.abs(dy) > 14) drag = null; return; }
        if (Math.abs(dx) < Math.abs(dy) * 1.2) { drag = null; return; }
        var leaves = bookLeaves(el), n = leaves.length, page = parseInt(el.getAttribute("data-page"), 10) || 0, fwd = dx < 0;
        if (fwd ? page >= n - 1 : page <= 0) { drag = null; return; }
        var leaf = leaves[fwd ? page : page - 1], box = leaf.parentNode.getBoundingClientRect();
        drag.leaf = leaf; drag.fwd = fwd; drag.spine = box.left; drag.w = box.width || leaf.offsetWidth || 1;
        leaf.style.setProperty("--grab", Math.max(-1, Math.min(1, ((drag.y - box.top) / (box.height || 1) - 0.5) * 2)).toFixed(3));
        dragSet(e);
        leaf.setAttribute("data-dragging", "");
        el.setAttribute("data-book-dragging", "");
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* the drag still works while the pointer stays on the book */ }
        rustle(fwd ? page === 0 : page === 1); liftSounded = true;
      }
      var now = Date.now(), dt = now - drag.lt;
      if (dt > 0) { drag.vx = drag.vx * 0.4 + ((e.clientX - drag.lx) / dt) * 0.6; drag.lx = e.clientX; drag.lt = now; }
      dragSet(e);
    }, { passive: true });
    el.addEventListener("pointerup", function (e) { if (drag && e.pointerId === drag.id) { dragEnd(e, false); liftSounded = false; } });
    el.addEventListener("pointercancel", function (e) { if (drag && e.pointerId === drag.id) { dragEnd(e, true); liftSounded = false; } });
    // Only the book's own loss of the pointer ends a drag: taking it over from the page under a finger fires the same event
    // there first, and that one bubbles up to the book.
    el.addEventListener("lostpointercapture", function (e) { if (e.target === el && drag && drag.leaf && e.pointerId === drag.id) { dragEnd(e, false); liftSounded = false; } });
    el.addEventListener("keydown", function (e) {
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (el.closest("[data-shelf]")) return; // the shelf's own keys turn it
      if (e.key === "ArrowRight") { e.preventDefault(); bookTurn(el, 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); bookTurn(el, -1); }
    });
  }

  /* ---------- a shelf of books that moves sideways (data-shelf) ---------- */
  var shelfMemory = {}, shelves = new Set();
  function shelfKey(el) { var root = el.closest("[data-packaged-template]"); return root ? root.getAttribute("data-packaged-template") : ""; }
  function shelfItems(el) { return Array.prototype.filter.call(el.querySelectorAll("[data-shelf-item]"), function (it) { return it.closest("[data-shelf]") === el; }); }
  function shelfIndex(el) { return parseInt(el.getAttribute("data-active"), 10) || 0; }
  function shelfBook(el) { var it = shelfItems(el)[shelfIndex(el)]; return it ? it.querySelector("[data-book]") : null; }
  function shelfSync(el) {
    var items = shelfItems(el), n = items.length, i = shelfIndex(el), reading = el.hasAttribute("data-reading");
    var book = reading ? shelfBook(el) : null, pages = book ? bookLeaves(book).length : 0, page = book ? parseInt(book.getAttribute("data-page"), 10) || 0 : 0;
    var it = items[i], set = function (sel, text) { Array.prototype.forEach.call(el.querySelectorAll(sel), function (node) { node.textContent = text; }); };
    set("[data-shelf-title]", it ? it.getAttribute("data-title") || "" : "");
    set("[data-shelf-desc]", it ? it.getAttribute("data-desc") || "" : "");
    set("[data-shelf-palette]", it ? it.getAttribute("data-palette") || "" : "");
    if (it && it.getAttribute("data-tone")) el.setAttribute("data-tone", it.getAttribute("data-tone")); else el.removeAttribute("data-tone");
    set("[data-shelf-count]", reading && book ? (page > 0 ? pad(page) + " / " + pad(pages - 1) : "") : pad(i + 1) + " / " + pad(n));
    // While reading, the book is first shown closed (data-book-state="closed"), then opened to its pages ("open").
    if (reading && book) el.setAttribute("data-book-state", page > 0 ? "open" : "closed"); else el.removeAttribute("data-book-state");
    Array.prototype.forEach.call(el.querySelectorAll("[data-shelf-read]"), function (b) { b.setAttribute("aria-expanded", String(page > 0)); });
    Array.prototype.forEach.call(el.querySelectorAll("[data-shelf-prev]"), function (b) { b.disabled = reading ? page === 0 : i === 0; });
    Array.prototype.forEach.call(el.querySelectorAll("[data-shelf-next]"), function (b) { b.disabled = reading ? page >= pages - 1 : i >= n - 1; });
    Array.prototype.forEach.call(el.querySelectorAll("[data-shelf-go]"), function (b) {
      if (b.getAttribute("data-shelf-go") === "next") { b.disabled = i >= n - 1 || !items[i + 1].querySelector("[data-book]"); return; }
      var on = parseInt(b.getAttribute("data-shelf-go"), 10) === i;
      if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-shelf-open]"), function (open) { open.setAttribute("aria-expanded", String(reading)); open.disabled = !(it && it.querySelector("[data-book]")); });
  }
  function shelfShow(el, index, how) {
    var items = shelfItems(el), n = items.length;
    if (!n) return;
    index = Math.max(0, Math.min(n - 1, index | 0));
    if (how === "instant" || reduce()) { el.setAttribute("data-shelf-instant", ""); window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { el.removeAttribute("data-shelf-instant"); }); }); }
    el.setAttribute("data-active", String(index));
    items.forEach(function (it, k) {
      var o = k - index;
      it.style.setProperty("--o", String(o));
      it.style.setProperty("--abs", String(Math.abs(o)));
      it.style.setProperty("--side", String(o < 0 ? -1 : o > 0 ? 1 : 0));
      if (o === 0) it.setAttribute("data-active", ""); else it.removeAttribute("data-active");
    });
    var mem = shelfMemory[shelfKey(el)] || (shelfMemory[shelfKey(el)] = {});
    mem.index = index;
    if (how === "touch" && !el.hasAttribute("data-shelf-moved")) el.setAttribute("data-shelf-moved", "");
    shelfSync(el);
  }
  function shelfOpen(el, how) {
    var items = shelfItems(el), it = items[shelfIndex(el)];
    if (!it || el.hasAttribute("data-reading")) return;
    var book = it.querySelector("[data-book]");
    if (!book) return; // an item with no book (the editor's "Add an event") does not open
    // The book comes off the shelf closed; a tap on it, [data-shelf-read] or the next control opens its cover.
    el.setAttribute("data-reading", "");
    it.setAttribute("data-opened", "");
    (shelfMemory[shelfKey(el)] || {}).reading = true;
    shelfSync(el);
  }
  // Puts the book back on the shelf: an open book closes its cover first, then returns. Returns the wait, in ms.
  function shelfClose(el) {
    if (!el.hasAttribute("data-reading") || el._shelfClosing) return 0;
    el._shelfClosing = true;
    var book = shelfBook(el), wait = 0;
    if (book && (parseInt(book.getAttribute("data-page"), 10) || 0) > 0) { bookShow(book, 0, "touch"); wait = reduce() ? 0 : 1000; }
    (shelfMemory[shelfKey(el)] || {}).reading = false;
    window.setTimeout(function () {
      el._shelfClosing = false;
      el.removeAttribute("data-reading");
      Array.prototype.forEach.call(el.querySelectorAll("[data-opened]"), function (it) { it.removeAttribute("data-opened"); });
      shelfSync(el);
    }, wait);
    return wait + (reduce() ? 0 : 900);
  }
  function shelfCover(el) {
    var book = shelfBook(el);
    if (!book || !el.hasAttribute("data-reading")) return;
    bookShow(book, (parseInt(book.getAttribute("data-page"), 10) || 0) > 0 ? 0 : 1, "touch");
  }
  function shelfStep(el, by) {
    if (el.hasAttribute("data-reading")) {
      var book = shelfBook(el), page = book ? parseInt(book.getAttribute("data-page"), 10) || 0 : 0;
      if (!book) return;
      if (by < 0 && page === 0) shelfClose(el); else bookTurn(book, by);
      return;
    }
    shelfShow(el, shelfIndex(el) + by, "touch");
  }
  function setupShelf(el) {
    el.setAttribute("data-shelf-ready", "");
    shelves.add(el);
    var items = shelfItems(el), dots = el.querySelector("[data-shelf-dots]");
    if (dots) {
      dots.textContent = "";
      items.forEach(function (it, k) {
        var b = document.createElement("button");
        b.type = "button"; b.setAttribute("data-shelf-go", String(k));
        b.setAttribute("aria-label", (it.getAttribute("data-title") || "") + " (" + (k + 1) + " / " + items.length + ")");
        dots.appendChild(b);
      });
    }
    var mem = shelfMemory[shelfKey(el)] || {};
    shelfShow(el, typeof mem.index === "number" ? mem.index : 0, "instant");
    if (mem.reading) shelfOpen(el, "instant");
    var from = null;
    el.addEventListener("pointerdown", function (e) { from = e.pointerType === "mouse" || el.hasAttribute("data-reading") ? null : { x: e.clientX, y: e.clientY }; }, { passive: true });
    el.addEventListener("pointercancel", function () { from = null; });
    el.addEventListener("pointerup", function (e) {
      if (!from) return;
      var dx = e.clientX - from.x, dy = e.clientY - from.y;
      from = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { el._shelfSwiped = Date.now(); shelfStep(el, dx < 0 ? 1 : -1); }
    });
    el.addEventListener("wheel", function (e) {
      if (el.hasAttribute("data-reading")) return;
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 6) return;
      e.preventDefault();
      if (el._wheelAt && Date.now() - el._wheelAt < 380) return;
      el._wheelAt = Date.now();
      shelfStep(el, d > 0 ? 1 : -1);
    }, { passive: false });
  }
  document.addEventListener("keydown", function (e) {
    if (!/^(ArrowLeft|ArrowRight|Escape)$/.test(e.key) || e.defaultPrevented) return;
    var path = e.composedPath ? e.composedPath() : [e.target], t = path[0];
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    var el = null;
    for (var i = 0; i < path.length; i++) { if (path[i] && path[i].nodeType === 1 && path[i].hasAttribute("data-shelf")) { el = path[i]; break; } }
    if (!el) shelves.forEach(function (s) { if (!s.isConnected) shelves.delete(s); else el = s; });
    if (!el) return;
    if (e.key === "Escape") { if (el.hasAttribute("data-reading")) { e.preventDefault(); shelfClose(el); } return; }
    e.preventDefault();
    shelfStep(el, e.key === "ArrowRight" ? 1 : -1);
  });

  /* ---------- the 3D ring (data-ring3d) ---------- */
  var RING_KEYS = ["rx", "ry", "rz", "x", "y", "s", "spin", "link"];
  var RING_REST = { rx: -1.05, ry: 0, rz: 0, x: 0, y: 0.3, s: 1, spin: 0.25, link: 0 };
  var ringModule = null;
  function ringPose(text) {
    var pose = {};
    RING_KEYS.forEach(function (k) { pose[k] = RING_REST[k]; });
    String(text || "").split(/\s+/).forEach(function (pair) {
      var bits = pair.split(":"), v = parseFloat(bits[1]);
      if (RING_KEYS.indexOf(bits[0]) >= 0 && isFinite(v)) pose[bits[0]] = v;
    });
    return pose;
  }
  function webglOk() {
    try { var c = document.createElement("canvas"); return Boolean(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); }
    catch (e) { return false; }
  }
  // Where the ring should be now: the poses of the two marked sections whose middles are either side of the middle of the
  // visible frame, blended by how far between them it is.
  // The pose of the section that covers the middle of the frame. Near the line between two sections the ring moves from one
  // pose to the next (over about half a frame), so it holds still while a section is being read and moves between them.
  function ringTarget(el, root) {
    var box = viewBox(el), mid = (box.top + box.bottom) / 2, w = Math.max(80, (box.bottom - box.top) * 0.28);
    var marks = Array.prototype.map.call(root.querySelectorAll("[data-ring-pose]"), function (sec) {
      var r = sec.getBoundingClientRect();
      return { top: r.top, pose: ringPose(sec.getAttribute("data-ring-pose")) };
    }).filter(function (m) { return isFinite(m.top); });
    if (!marks.length) return ringPose("");
    var i = 0;
    while (i < marks.length - 1 && marks[i + 1].top <= mid) i++;
    var a = marks[i], b = a, t = 0;
    if (i + 1 < marks.length && marks[i + 1].top - mid < w) { b = marks[i + 1]; t = (mid - (b.top - w)) / (2 * w); }
    else if (i > 0 && mid - a.top < w) { b = a; a = marks[i - 1]; t = (mid - (b.top - w)) / (2 * w); }
    t = Math.max(0, Math.min(1, t));
    t = t * t * (3 - 2 * t);
    var out = {};
    RING_KEYS.forEach(function (k) { out[k] = a.pose[k] + (b.pose[k] - a.pose[k]) * t; });
    return out;
  }
  function setupRing(el) {
    el.setAttribute("data-ring3d-ready", "");
    if (el.closest("[data-still]") || reduce() || !webglOk()) return;
    var root = el.closest("[data-packaged-template]") || el.parentNode;
    var load = ringModule || (ringModule = import("/vendor/ring3d.js"));
    load.then(function (mod) {
      if (!el.isConnected) return;
      var ring = mod.mountRing(el, {
        metal: el.getAttribute("data-metal") || "gold",
        stone: el.getAttribute("data-stone") || "diamond",
        engrave: el.getAttribute("data-engrave") || "",
        onReady: function () { el.setAttribute("data-ring-ready", ""); }
      });
      if (!ring) return;
      var frame = scroller(el) || window;
      var update = function () {
        if (!el.isConnected) { stop(); return; }
        ring.setPose(ringTarget(el, root));
      };
      var onResize = function () { ring.resize(); update(); };
      var stop = function () {
        frame.removeEventListener("scroll", update);
        window.removeEventListener("resize", onResize);
        ring.destroy();
      };
      frame.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", onResize);
      update();
    }).catch(function () { /* the still picture stays */ });
  }

  /* ---------- the visible frame (--frame-h) ---------- */
  var framed = new Set();
  function sizeFrame(root) { var f = scroller(root); root.style.setProperty("--frame-h", (f ? f.clientHeight : window.innerHeight) + "px"); }
  window.addEventListener("resize", function () {
    framed.forEach(function (root) { if (root.isConnected) sizeFrame(root); else framed.delete(root); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-intro]:not([data-done])"), function (el) {
      var st = introState.get(el);
      if (st && !st.frame) sizeIntro(el, null);
    });
  });
  function arm(scope) {
    if (reduce() || typeof IntersectionObserver === "undefined") return;
    Array.prototype.forEach.call(scope.querySelectorAll("[data-reveal]:not([data-reveal-armed]):not([data-revealed])"), function (el) {
      var root = el.closest("[data-packaged-template]");
      // The editor redraws the whole invitation on every keystroke. What is already on screen, or scrolled past, stays
      // put instead of fading in again; only what is still below the fold waits for its reveal. The template page
      // (data-showcase) draws once, so there the opening plays in full, as guests will see it.
      if (root && root.hasAttribute("data-preview") && !root.hasAttribute("data-showcase") && el.getBoundingClientRect().top < viewBox(el).bottom) return;
      el.setAttribute("data-reveal-armed", "");
      revealObserver().observe(el);
    });
  }

  /* ---------- constellation (Written in the Stars) ---------- */
  // Each letter is a few strokes over a 4 x 6 grid; points are nudged a little (the same point always the same way) so the
  // letters read as stars in the sky rather than type.
  var GLYPHS = {
    A: [[[0, 6], [2, 0], [4, 6]], [[1, 3], [3, 3]]],
    B: [[[0, 6], [0, 0], [3, 0], [4, 1.5], [3, 3], [0, 3]], [[3, 3], [4, 4.5], [3, 6], [0, 6]]],
    C: [[[4, 0.8], [2.5, 0], [1, 0.5], [0, 2], [0, 4], [1, 5.5], [2.5, 6], [4, 5.2]]],
    D: [[[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [0, 0]]],
    E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
    F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
    G: [[[4, 0.8], [2.5, 0], [1, 0.5], [0, 2], [0, 4], [1, 5.5], [2.5, 6], [4, 5], [4, 3.5], [2.5, 3.5]]],
    H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
    I: [[[1, 0], [2, 0], [3, 0]], [[2, 0], [2, 6]], [[1, 6], [2, 6], [3, 6]]],
    J: [[[1, 0], [3, 0], [4, 0]], [[3, 0], [3, 4.5], [2, 6], [0.6, 5.6], [0, 4.5]]],
    K: [[[0, 0], [0, 6]], [[4, 0], [1.2, 2.45], [0, 3.5]], [[1.2, 2.45], [4, 6]]],
    L: [[[0, 0], [0, 6], [4, 6]]],
    M: [[[0, 6], [0.5, 0], [2, 3.5], [3.5, 0], [4, 6]]],
    N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
    O: [[[2, 0], [0.5, 1], [0, 3], [0.5, 5], [2, 6], [3.5, 5], [4, 3], [3.5, 1], [2, 0]]],
    P: [[[0, 6], [0, 0], [3, 0], [4, 1.5], [3, 3], [0, 3]]],
    Q: [[[2, 0], [0.5, 1], [0, 3], [0.5, 5], [2, 6], [3.5, 5], [4, 3], [3.5, 1], [2, 0]], [[2.8, 4.6], [4.3, 6.3]]],
    R: [[[0, 6], [0, 0], [3, 0], [4, 1.5], [3, 3], [0, 3]], [[2, 3], [4, 6]]],
    S: [[[4, 0.8], [2.5, 0], [0.8, 0.4], [0, 1.7], [1, 2.9], [3, 3.2], [4, 4.4], [3.2, 5.6], [1.5, 6], [0, 5.2]]],
    T: [[[0, 0], [2, 0], [4, 0]], [[2, 0], [2, 6]]],
    U: [[[0, 0], [0, 4.5], [1, 5.8], [3, 5.8], [4, 4.5], [4, 0]]],
    V: [[[0, 0], [2, 6], [4, 0]]],
    W: [[[0, 0], [1, 6], [2, 2.5], [3, 6], [4, 0]]],
    X: [[[0, 0], [2, 3], [4, 6]], [[4, 0], [2, 3], [0, 6]]],
    Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
    Z: [[[0, 0], [4, 0], [0, 6], [4, 6]]]
  };
  function setupConstellation(svg) {
    svg.setAttribute("data-constellation-ready", "");
    var letters = String(svg.getAttribute("data-constellation") || "").toUpperCase().split("").filter(function (c) { return GLYPHS[c]; }).slice(0, 2);
    if (!letters.length) return;
    var NS = "http://www.w3.org/2000/svg", S = 10, gap = letters.length > 1 ? 3.4 : 0, out = [];
    function nudge(x, y) {
      var h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; h -= Math.floor(h);
      var k = Math.sin(x * 39.346 + y * 11.135) * 24634.6345; k -= Math.floor(k);
      return [(x + (h - 0.5) * 0.36) * S, (y + (k - 0.5) * 0.36) * S];
    }
    function el(name, attrs) { var n = document.createElementNS(NS, name); for (var a in attrs) n.setAttribute(a, attrs[a]); return n; }
    var t = 0, stars = {}, lines = [], dots = [], step = 0.5;
    letters.forEach(function (c, li) {
      var ox = li * (4 + gap);
      GLYPHS[c].forEach(function (stroke) {
        var pts = stroke.map(function (p) { return nudge(p[0] + ox, p[1]); }), d = "", len = 0, acc = [0];
        pts.forEach(function (p, i) {
          d += (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1);
          if (i) { len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); acc.push(len); }
        });
        lines.push({ d: d, t: t });
        pts.forEach(function (p, i) {
          var key = p[0].toFixed(1) + "," + p[1].toFixed(1), at = t + (len ? acc[i] / len : 0) * 0.8;
          if (!(key in stars)) { stars[key] = dots.length; dots.push({ x: p[0], y: p[1], t: at }); }
        });
        t += step;
      });
    });
    lines.forEach(function (l) { out.push(el("path", { "data-c": "line", d: l.d, pathLength: "1", style: "--t:" + l.t.toFixed(2) })); });
    dots.forEach(function (p, i) {
      var r = 0.55 + ((i * 7) % 5) * 0.12;
      out.push(el("circle", { "data-c": "glow", cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: (r * 2.6).toFixed(2), style: "--t:" + p.t.toFixed(2) }));
      out.push(el("circle", { "data-c": "star", cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: r.toFixed(2), style: "--t:" + p.t.toFixed(2) }));
    });
    if (letters.length > 1) {
      var mx = (4 + gap / 2) * S, my = 3 * S, ta = t.toFixed(2);
      out.push(el("circle", { "data-c": "glow", cx: mx, cy: my, r: "3", style: "--t:" + ta }));
      out.push(el("path", { "data-c": "and", d: "M" + mx + " " + (my - 2.6) + "L" + (mx + 0.6) + " " + (my - 0.6) + "L" + (mx + 2.6) + " " + my + "L" + (mx + 0.6) + " " + (my + 0.6) + "L" + mx + " " + (my + 2.6) + "L" + (mx - 0.6) + " " + (my + 0.6) + "L" + (mx - 2.6) + " " + my + "L" + (mx - 0.6) + " " + (my - 0.6) + "Z", style: "--t:" + ta }));
    }
    var w = (letters.length * 4 + (letters.length - 1) * gap) * S, pad = 6;
    svg.setAttribute("viewBox", (-pad) + " " + (-pad) + " " + (w + pad * 2) + " " + (60 + pad * 2));
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    out.forEach(function (n) { svg.appendChild(n); });
  }

  var timer = null;
  /* ---------- typewriter (The Love Letter) ---------- */
  // data-typewriter marks an invitation typed as the guest scrolls. Every [data-type] block in the invitation is typed as it
  // rises past the line where the paper leaves the machine: the top of [data-typewriter-line] plus data-typewriter-at of its
  // height (else 70% of the frame). The letters arrive one by one at a typist's pace, a little faster when the guest scrolls
  // fast, and stay typed when the guest scrolls back. Untyped letters keep their place (hidden), so nothing on the page moves;
  // a caret ([data-tw-caret]) follows the last letter typed. With the music on (the guest has chosen sound) each letter clicks
  // and a finished block rings the bell, from data-typewriter-sounds (a folder with key.mp3 and bell.mp3), unless
  // data-typewriter-keys="off". In the editor (data-still) and under reduced motion everything is simply written.
  var twCtx = null, twBufs = {}, twLoading = false, twLastKey = 0, twLastBell = 0;
  function twLoad(base) {
    if (twLoading || !base || !window.fetch) return;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try { twCtx = new Ctx(); } catch (e) { return; }
    twLoading = true;
    // iPhone: Web Audio is muted by the ring/silent switch while the music (an <audio> element) is not, so the clicks
    // went missing on phones in silent mode. Ask for the "playback" session the music already has (Safari 16.4+).
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* older browsers */ }
    // Browsers only let a sound context start inside a tap, click or key press; scrolling does not count. The context
    // is made at load (so the clicks can be decoded early), so wake it on every touch until it is running, and again
    // after the phone was locked or the tab was hidden ("interrupted" on iPhone).
    var wake = function () {
      if (!twCtx || twCtx.state === "running") return;
      try {
        twCtx.resume();
        var src = twCtx.createBufferSource(); src.buffer = twCtx.createBuffer(1, 1, 22050); src.connect(twCtx.destination); src.start(0);
      } catch (e) { /* tried again on the next touch */ }
    };
    ["pointerdown", "pointerup", "touchend", "click", "keydown"].forEach(function (type) { document.addEventListener(type, wake, { capture: true, passive: true }); });
    ["key", "bell"].forEach(function (name) {
      fetch(base + name + ".mp3").then(function (r) { return r.arrayBuffer(); }).then(function (data) {
        return new Promise(function (ok, fail) { twCtx.decodeAudioData(data, ok, fail); });
      }).then(function (buf) { twBufs[name] = buf; }, function () { /* the page types in silence */ });
    });
  }
  function twSound(name, gain, rate) {
    if (!soundOn || !twCtx || !twBufs[name]) return;
    try {
      if (twCtx.state !== "running") twCtx.resume();
      var src = twCtx.createBufferSource(), g = twCtx.createGain();
      src.buffer = twBufs[name]; src.playbackRate.value = rate || 1; g.gain.value = gain;
      src.connect(g); g.connect(twCtx.destination); src.start();
    } catch (e) { /* sound is decoration */ }
  }
  function twBlock(el) {
    var segs = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = walker.nextNode())) { if (n.data.length && !(n.parentNode && n.parentNode.closest && n.parentNode.closest("[data-tw-caret]"))) nodes.push(n); }
    var total = 0;
    nodes.forEach(function (t) {
      var seg = document.createElement("span"), on = document.createElement("span"), off = document.createElement("span");
      seg.setAttribute("data-tw-seg", ""); off.style.visibility = "hidden"; off.textContent = t.data;
      seg.appendChild(on); seg.appendChild(off); t.parentNode.replaceChild(seg, t);
      segs.push({ seg: seg, on: on, off: off, text: off.textContent, from: total }); total += off.textContent.length;
    });
    // Screen readers read the whole block at once, whatever has been typed.
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    return { el: el, segs: segs, total: total, shown: 0, target: 0 };
  }
  function twShow(b, k, caret) {
    b.segs.forEach(function (s) {
      var take = Math.max(0, Math.min(s.text.length, k - s.from));
      s.on.textContent = s.text.slice(0, take); s.off.textContent = s.text.slice(take);
      if (caret && k > s.from && k <= s.from + s.text.length && k < b.total) s.seg.insertBefore(caret, s.off);
    });
    b.shown = k;
  }
  function setupTypewriter(el) {
    el.setAttribute("data-typewriter-ready", "");
    var root = el.closest("[data-packaged-template]") || document.body;
    if (el.closest("[data-still]") || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    var blocks = Array.prototype.map.call(root.querySelectorAll("[data-type]"), twBlock).filter(function (b) { return b.total > 0; });
    if (!blocks.length) return;
    var keys = el.getAttribute("data-typewriter-keys") !== "off";
    if (keys) twLoad(el.getAttribute("data-typewriter-sounds"));
    var caret = document.createElement("span");
    caret.setAttribute("data-tw-caret", ""); caret.setAttribute("aria-hidden", "true");
    blocks.forEach(function (b) { twShow(b, 0, null); });
    root.setAttribute("data-typing", "");
    var lineEl = el.querySelector("[data-typewriter-line]") || root.querySelector("[data-typewriter-line]");
    var at = parseFloat(el.getAttribute("data-typewriter-at")) || 0;
    var frame = scroller(el), raf = 0;
    function lineY() {
      if (lineEl && lineEl.offsetHeight) { var r = lineEl.getBoundingClientRect(); return r.top + r.height * at; }
      var box = viewBox(el); return box.top + (box.bottom - box.top) * 0.7;
    }
    function aim() {
      var y = lineY();
      blocks.forEach(function (b) {
        var r = b.el.getBoundingClientRect(), p = (y - r.top) / Math.max(1, r.height);
        var t = Math.round(Math.max(0, Math.min(1, p)) * b.total);
        if (t > b.target) b.target = t;
      });
    }
    function step(now) {
      raf = 0;
      if (!el.isConnected) return;
      var busy = false, typed = 0, done = false;
      blocks.forEach(function (b) {
        if (b.shown >= b.target) return;
        var gap = b.target - b.shown, by = Math.max(1, Math.ceil(gap / 14));
        twShow(b, Math.min(b.target, b.shown + by), caret);
        typed += by; busy = true;
        if (b.shown >= b.total) done = true;
      });
      if (keys && typed && now - twLastKey > 55) { twLastKey = now; twSound("key", 0.32, 0.88 + Math.random() * 0.26); }
      if (keys && done && now - twLastBell > 500) { twLastBell = now; twSound("bell", 0.22, 1); }
      if (!busy) { if (caret.parentNode) { var open = blocks.filter(function (b) { return b.shown > 0 && b.shown < b.total; }); if (!open.length) caret.parentNode.removeChild(caret); } return; }
      // About 35 letters a second when the guest is reading, catching up faster when they scroll ahead.
      window.setTimeout(function () { if (!raf) raf = window.requestAnimationFrame(step); }, 28);
    }
    // "Press any key to begin" ([data-typewriter-begin]): browsers allow no sound before the guest taps, and scrolling is not
    // a tap, so the paper waits blank until one. The tap also starts the music (the platform listens for it), and the
    // first letters wait a moment for it. A guest who scrolls on without tapping still gets the letter, typed in silence.
    var begin = root.querySelector("[data-typewriter-begin]"), waiting = !!begin, startY = 0;
    function kick() { if (waiting) return; aim(); if (!raf) raf = window.requestAnimationFrame(step); }
    function start(delay) {
      if (!waiting) return;
      waiting = false; root.removeAttribute("data-tw-waiting");
      begin.setAttribute("data-gone", ""); window.setTimeout(function () { begin.hidden = true; }, 600);
      ["pointerup", "touchend", "click", "keydown"].forEach(function (type) { document.removeEventListener(type, onTap, true); });
      window.setTimeout(kick, delay);
    }
    function onTap(e) {
      if (e.isTrusted === false) return;
      if (e.type === "keydown" && (e.metaKey || e.ctrlKey || e.altKey || e.key === "Tab")) return;
      start(keys ? 450 : 120);
    }
    function scrolled() {
      var y = frame ? frame.scrollTop : window.pageYOffset;
      if (waiting && Math.abs(y - startY) > (window.innerHeight || 700) * 0.35) start(0);
    }
    if (waiting) {
      begin.hidden = false; root.setAttribute("data-tw-waiting", "");
      startY = frame ? frame.scrollTop : window.pageYOffset;
      // The tap may land anywhere: on the key, the paper or the desk. touchend/pointerup/click are the touches that unlock sound.
      ["pointerup", "touchend", "click", "keydown"].forEach(function (type) { document.addEventListener(type, onTap, true); });
      begin.addEventListener("click", function () { start(keys ? 450 : 120); });
    }
    (frame || window).addEventListener("scroll", function () { scrolled(); kick(); }, { passive: true });
    window.addEventListener("resize", kick);
    root.addEventListener("intro-done", kick);
    window.setTimeout(kick, 250);
  }

  function hydrate(scope) {
    if (!scope || !scope.querySelectorAll) return;
    var invitations = Array.prototype.slice.call(scope.querySelectorAll("[data-packaged-template]"));
    if (scope.hasAttribute && scope.hasAttribute("data-packaged-template")) invitations.push(scope);
    invitations.forEach(function (root) {
      sizeFrame(root);
      // An opening locks the frame's scrolling, so it is measured again once the opening lifts.
      if (!framed.has(root)) root.addEventListener("intro-done", function () { sizeFrame(root); });
      framed.add(root);
    });
    Array.prototype.forEach.call(scope.querySelectorAll("[data-intro]:not([data-intro-ready])"), setupIntro);
    Array.prototype.forEach.call(scope.querySelectorAll("[data-scratch]:not([data-scratch-ready])"), setupScratch);
    Array.prototype.forEach.call(scope.querySelectorAll("video[data-film]:not([data-film-ready])"), setupFilm);
    Array.prototype.forEach.call(scope.querySelectorAll("[data-tap]:not([data-tap-ready])"), setupTap);
    Array.prototype.forEach.call(scope.querySelectorAll("[data-book]:not([data-book-ready])"), setupBook);
    Array.prototype.forEach.call(scope.querySelectorAll("video[data-video][data-video-onload]:not([data-video-ready])"), setupOpeningFilm);
    Array.prototype.forEach.call(scope.querySelectorAll("[data-shelf]:not([data-shelf-ready])"), setupShelf);
    Array.prototype.forEach.call(scope.querySelectorAll("[data-ring3d]:not([data-ring3d-ready])"), setupRing);
    Array.prototype.forEach.call(scope.querySelectorAll("[data-typewriter]:not([data-typewriter-ready])"), setupTypewriter);
    Array.prototype.forEach.call(scope.querySelectorAll("svg[data-constellation]:not([data-constellation-ready])"), setupConstellation);
    Array.prototype.forEach.call(scope.querySelectorAll("[data-sound-toggle]"), function (b) { soundButtons.add(b); });
    soundSync();
    Array.prototype.forEach.call(scope.querySelectorAll("[data-packaged-template]:not([data-gate]):not([data-gate-open])"), function (root) { gateWanted(root); });
    arm(scope);
    Array.prototype.forEach.call(scope.querySelectorAll("[data-countdown]"), function (el) { roots.add(el); });
    if (roots.size) { tick(); if (!timer) timer = window.setInterval(function () { tick(); if (!roots.size) { window.clearInterval(timer); timer = null; } }, 1000); }
  }
  window.hydratePackagedTemplates = hydrate;

  function closest(path, test) {
    for (var i = 0; i < path.length; i++) { if (path[i] && path[i].nodeType === 1 && test(path[i])) return path[i]; }
    return null;
  }
  // Add to calendar (packaged-templates.js draws one link per dated event): the way in that works on the guest's device. The link
  // itself downloads the event file, which desktop calendars open; a phone needs something else (see calendarHtml there).
  function calendarDevice() {
    var nav = window.navigator || {}, ua = nav.userAgent || "";
    // iPadOS reports itself as a Mac; it is told apart by its touch screen.
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1)) return "apple";
    if (/Android/i.test(ua)) return "android";
    return "";
  }
  // A tap asks which calendar, and the one that fits the device comes first: Apple's "Add to Calendar" prompt (an iPhone, iPad
  // or Mac), Google Calendar or Outlook opened with the event filled in, or the event file for any other calendar app.
  var openCalMenu = null;
  function closeCalMenu(focusLink) {
    if (!openCalMenu) return;
    var menu = openCalMenu; openCalMenu = null;
    menu.link.setAttribute("aria-expanded", "false");
    if (menu.el.parentNode) menu.el.parentNode.removeChild(menu.el);
    if (focusLink) { try { menu.link.focus(); } catch (err) { /* gone */ } }
  }
  function calendarMenu(link, e) {
    e.preventDefault();
    if (openCalMenu && openCalMenu.link === link) { closeCalMenu(true); return; }
    closeCalMenu(false);
    var device = calendarDevice(), ics = link.getAttribute("href"), file = link.getAttribute("download") || "event.ics";
    var apple = link.getAttribute("data-cal-apple"), google = link.getAttribute("data-cal-google"), outlook = link.getAttribute("data-cal-outlook");
    var mac = /Macintosh/.test((window.navigator || {}).userAgent || "");
    var options = {
      apple: { label: "Apple Calendar", href: apple || ics, download: apple ? "" : file },
      google: google ? { label: "Google Calendar", href: google, external: true } : null,
      outlook: outlook ? { label: "Outlook", href: outlook, external: true } : null,
      other: { label: "Other calendar (.ics file)", href: ics, download: file }
    };
    var order = device === "apple" || mac ? ["apple", "google", "outlook", "other"]
      : device === "android" ? ["google", "outlook", "other"]
      : ["google", "outlook", "apple", "other"];
    var doc = link.ownerDocument, menu = doc.createElement("div");
    menu.setAttribute("data-cal-menu", "");
    menu.setAttribute("role", "group");
    menu.setAttribute("aria-label", (link.getAttribute("aria-label") || "Add to calendar") + ": choose a calendar");
    order.forEach(function (key) {
      var o = options[key];
      if (!o) return;
      var a = doc.createElement("a");
      a.href = o.href;
      a.textContent = o.label;
      a.setAttribute("data-cal-option", key);
      if (o.download) a.setAttribute("download", o.download);
      if (o.external) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
      menu.appendChild(a);
    });
    var holder = link.parentNode, align = (window.getComputedStyle(holder).textAlign || "").toLowerCase();
    if (align === "center") menu.setAttribute("data-align", "center");
    else if (align === "right" || align === "end") menu.setAttribute("data-align", "end");
    holder.appendChild(menu);
    link.setAttribute("aria-expanded", "true");
    openCalMenu = { link: link, el: menu };
    var first = menu.querySelector("a");
    if (first) { try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); } }
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && openCalMenu) closeCalMenu(true); });

  document.addEventListener("click", function (e) {
    var path = e.composedPath ? e.composedPath() : [e.target];
    var calOption = closest(path, function (n) { return n.hasAttribute("data-cal-option"); });
    if (calOption) { window.setTimeout(function () { closeCalMenu(false); }, 0); return; }
    var calLink = closest(path, function (n) { return n.tagName === "A" && n.parentNode && n.parentNode.nodeType === 1 && n.parentNode.hasAttribute("data-cal"); });
    if (calLink) { calendarMenu(calLink, e); return; }
    if (openCalMenu && !closest(path, function (n) { return n.hasAttribute("data-cal-menu"); })) closeCalMenu(false);
    var toggle = closest(path, function (n) { return n.hasAttribute("data-menu-toggle"); });
    if (toggle) {
      var nav = toggle.parentNode.querySelector("[data-nav]");
      if (nav) { var open = !nav.hasAttribute("data-open"); if (open) nav.setAttribute("data-open", ""); else nav.removeAttribute("data-open"); toggle.setAttribute("aria-expanded", String(open)); }
      return;
    }
    var overlay = closest(path, function (n) { return n.hasAttribute("data-intro"); });
    if (closest(path, function (n) { return n.hasAttribute("data-intro-start"); })) { if (overlay) startIntro(overlay); return; }
    if (closest(path, function (n) { return n.hasAttribute("data-intro-skip"); })) { if (overlay) finishIntro(overlay); return; }
    if (closest(path, function (n) { return n.hasAttribute("data-intro-open"); })) { if (overlay) openIntro(overlay); return; }
    // A tap anywhere on an opening that is playing ends it, as its own button would: a timed opening fades out (Skip), one with an
    // "open" button plays its reveal. One still waiting for "Click to start" (the template page's phone) waits for that button.
    if (overlay && skipIntro(overlay)) return;
    if (closest(path, function (n) { return n.hasAttribute("data-sound-toggle"); })) { soundToggle(); return; }
    if (closest(path, function (n) { return n.hasAttribute("data-tap-button"); })) {
      var tapper = closest(path, function (n) { return n.hasAttribute("data-tap"); });
      if (tapper) tapOnce(tapper);
      return;
    }
    var shelfCtl = closest(path, function (n) { return n.hasAttribute("data-shelf-prev") || n.hasAttribute("data-shelf-next") || n.hasAttribute("data-shelf-open") || n.hasAttribute("data-shelf-read") || n.hasAttribute("data-shelf-go"); });
    if (shelfCtl) {
      var stage = closest(path, function (n) { return n.hasAttribute("data-shelf"); });
      if (!stage || !stage.hasAttribute("data-shelf-ready")) return;
      if (shelfCtl.hasAttribute("data-shelf-go")) {
        var goTo = shelfCtl.getAttribute("data-shelf-go"), go = goTo === "next" ? shelfIndex(stage) + 1 : parseInt(goTo, 10) || 0;
        if (go >= shelfItems(stage).length) return;
        // "next" also takes the next book off the shelf, once it has slid into place.
        var thenOpen = function () { if (goTo === "next") window.setTimeout(function () { shelfOpen(stage); }, reduce() ? 0 : 700); };
        if (stage.hasAttribute("data-reading")) { var back = shelfClose(stage); window.setTimeout(function () { shelfShow(stage, go, "touch"); thenOpen(); }, back); }
        else { shelfShow(stage, go, "touch"); thenOpen(); }
      } else if (shelfCtl.hasAttribute("data-shelf-read")) shelfCover(stage);
      else if (shelfCtl.hasAttribute("data-shelf-open")) {
        if (stage.hasAttribute("data-reading")) shelfClose(stage); else shelfOpen(stage);
      } else shelfStep(stage, shelfCtl.hasAttribute("data-shelf-prev") ? -1 : 1);
      return;
    }
    var shelfItem = closest(path, function (n) { return n.hasAttribute("data-shelf-item"); });
    var shelfOf = shelfItem && closest(path, function (n) { return n.hasAttribute("data-shelf"); });
    if (shelfOf && shelfOf.hasAttribute("data-shelf-ready") && !shelfOf.hasAttribute("data-reading")) {
      // On the shelf a tap chooses a book, and a tap on the chosen one opens it; the editor's own buttons and text keep their taps.
      if (shelfOf._shelfSwiped && Date.now() - shelfOf._shelfSwiped < 400) return;
      if (closest(path, function (n) { return n.hasAttribute("data-edit") || n.hasAttribute("data-photo-add") || n.hasAttribute("data-add-event") || n.tagName === "A"; })) return;
      var at = shelfItems(shelfOf).indexOf(shelfItem);
      if (at === shelfIndex(shelfOf)) shelfOpen(shelfOf); else shelfShow(shelfOf, at, "touch");
      return;
    }
    if (shelfOf && shelfOf.hasAttribute("data-reading") && shelfItem.hasAttribute("data-opened") && shelfOf.getAttribute("data-book-state") === "closed") {
      // The closed book beside its details opens on a tap.
      if (closest(path, function (n) { return n.hasAttribute("data-edit") || n.hasAttribute("data-photo-add") || n.tagName === "A" || n.tagName === "BUTTON"; })) return;
      var tapped = closest(path, function (n) { return n.hasAttribute("data-book"); });
      if (tapped) { if (!(tapped._bookSwiped && Date.now() - tapped._bookSwiped < 400)) shelfCover(shelfOf); return; }
    }
    var turner = closest(path, function (n) { return n.hasAttribute("data-book-next") || n.hasAttribute("data-book-prev") || n.hasAttribute("data-book-close"); });
    if (turner) {
      var book = closest(path, function (n) { return n.hasAttribute("data-book"); });
      if (!book || !book.hasAttribute("data-book-ready")) return;
      // A leaf that opens on a tap does not turn when the tap is on text being edited, on a link or another button, or ends a swipe.
      if (turner.hasAttribute("data-book-leaf")) {
        if (book._bookSwiped && Date.now() - book._bookSwiped < 400) return;
        if (closest(path, function (n) { return n !== turner && (n.hasAttribute("data-edit") || n.hasAttribute("data-photo-add") || n.tagName === "A" || n.tagName === "BUTTON"); })) return;
      }
      if (turner.hasAttribute("data-book-close")) bookShow(book, 0, "touch");
      else bookTurn(book, turner.hasAttribute("data-book-prev") ? -1 : 1);
      return;
    }
    var scratch = closest(path, function (n) { return n.hasAttribute("data-scratch-reveal"); });
    if (scratch) { var zone = closest(path, function (n) { return n.hasAttribute("data-scratch"); }); if (zone) revealScratch(zone, true); return; }
    if (closest(path, function (n) { return n.hasAttribute("data-intro-replay"); })) {
      replayIntro(closest(path, function (n) { return n.hasAttribute("data-packaged-template"); }));
      return;
    }
    var chime = closest(path, function (n) { return n.hasAttribute("data-chime"); });
    if (chime && e.isTrusted !== false && soundButtons.size && !soundOff()) {
      try { var bell = new Audio(chime.getAttribute("data-chime")); bell.volume = 0.8; var played = bell.play(); if (played && played.catch) played.catch(function () { /* sound is decoration */ }); } catch (err) { /* no sound */ }
    }
    // An opening film ([data-play-video] on the button): the tap plays it in place, and only when it has ended does the
    // button's own scroll happen. It plays once a visit; a film that cannot play is skipped.
    var player = closest(path, function (n) { return n.hasAttribute("data-play-video"); });
    if (player && e.isTrusted !== false && playFilm(player)) return;
    var link = closest(path, function (n) { return n.hasAttribute("data-scroll-to"); });
    if (!link) return;
    var scope = closest(path, function (n) { return n.hasAttribute("data-packaged-template"); });
    if (!scope) return;
    var target = scope.querySelector('[data-tpl-section="' + link.getAttribute("data-scroll-to") + '"]');
    var nav2 = scope.querySelector("[data-nav][data-open]");
    if (nav2) { nav2.removeAttribute("data-open"); var t2 = scope.querySelector("[data-menu-toggle]"); if (t2) t2.setAttribute("aria-expanded", "false"); }
    var onShelf = target && target.closest("[data-shelf-item]"), shelfHome = onShelf && onShelf.closest("[data-shelf][data-shelf-ready]");
    if (shelfHome) { shelfShow(shelfHome, shelfItems(shelfHome).indexOf(onShelf), "touch"); return; }
    if (target) target.scrollIntoView({ behavior: reduce() ? "auto" : "smooth", block: "start" });
    var pulled = link.getAttribute("data-book-pull") && scope.querySelector('[data-book="' + link.getAttribute("data-book-pull") + '"][data-book-ready]');
    if (pulled && pulled.getAttribute("data-page") === "0") window.setTimeout(function () { bookShow(pulled, 1, "touch"); }, reduce() ? 0 : 750);
  });

  /* ---------- an opening film (data-video, data-video-onload, data-play-video) ---------- */
  // <video data-video="name" muted playsinline> in an invitation. With data-video-onload it starts by itself when the
  // cover is in view (a silent film needs no tap); a button with data-play-video="name" plays it on a tap when it has not
  // played yet (when autoplay is refused, as in low-power mode). While it plays the invitation carries data-video-playing,
  // and data-video-done once it has ended. Scrolling while it plays ends it early: it fades and the page carries on. It
  // plays once a visit; not under reduced motion, not on a slow or data-saving connection, not in the editor.
  function filmSlow() {
    var conn = navigator.connection || {};
    return !!(conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""));
  }
  function runOpeningFilm(scope, film, auto, after) {
    if (!scope || !film || scope.hasAttribute("data-video-done") || scope.hasAttribute("data-video-playing") || film.closest("[data-still]")) return false;
    if (reduce() || filmSlow()) { scope.setAttribute("data-video-done", ""); return false; }
    var finished = false, startTop = scope.getBoundingClientRect().top;
    function onScroll() { if (Math.abs(scope.getBoundingClientRect().top - startTop) > 60) finish(false); }
    function finish(ok, refused) {
      if (finished) return;
      finished = true;
      document.removeEventListener("scroll", onScroll, true);
      try { film.pause(); } catch (err) { /* already stopped */ }
      film._stopFilm = null;
      scope.removeAttribute("data-video-playing");
      // An autoplay the browser refused may still play on a tap; anything else is done for this visit.
      if (!refused) scope.setAttribute("data-video-done", "");
      if (after) after(ok, refused);
    }
    film._stopFilm = function () { finish(false); };
    film.muted = true; film.setAttribute("playsinline", "");
    film.addEventListener("ended", function () { finish(true); }, { once: true });
    film.addEventListener("error", function () { finish(false); }, { once: true });
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    scope.setAttribute("data-video-playing", "");
    try {
      film.currentTime = 0;
      var started = film.play();
      if (started && started.catch) started.catch(function () { finish(false, auto); });
    } catch (err) { finish(false, auto); }
    // A film that stalls is not waited on for ever.
    window.setTimeout(function () { finish(true); }, ((film.duration || 8) + 4) * 1000);
    return true;
  }
  // The button's tap: plays the film when it has not played (its own scroll waits for the end); while a film plays it
  // stops it and lets the scroll happen at once. Returns true when the tap's scroll must wait.
  function playFilm(button) {
    var scope = button.closest("[data-packaged-template]"), name = button.getAttribute("data-play-video");
    var film = scope && scope.querySelector('video[data-video="' + name + '"]');
    if (!film) return false;
    if (scope.hasAttribute("data-video-playing")) { if (film._stopFilm) film._stopFilm(); return false; }
    return runOpeningFilm(scope, film, false, function (ok) {
      if (!ok) return;
      window.setTimeout(function () {
        var target = button.hasAttribute("data-scroll-to") && scope.querySelector('[data-tpl-section="' + button.getAttribute("data-scroll-to") + '"]');
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 700);
    });
  }
  function setupOpeningFilm(film) {
    film.setAttribute("data-video-ready", "");
    var scope = film.closest("[data-packaged-template]");
    if (!scope || film.closest("[data-still]") || reduce() || filmSlow()) return;
    var begun = false;
    // Until the film starts (or is given up on) the invitation carries data-video-waiting, so a template can keep back
    // what the film reveals. It is never held for more than a few seconds.
    function release() { scope.removeAttribute("data-video-waiting"); }
    scope.setAttribute("data-video-waiting", "");
    var waitTimer = window.setTimeout(function () { if (!scope.hasAttribute("data-video-playing")) release(); }, 4000);
    function begin() {
      if (begun) return;
      begun = true;
      // Only while the cover is in view: a guest who has already scrolled on is not sent back to it.
      var r = scope.getBoundingClientRect();
      if (r.top < -120 || r.top > (window.innerHeight || 800)) { release(); return; }
      window.setTimeout(function () { runOpeningFilm(scope, film, true); release(); }, 450);
    }
    function ready() {
      if (film.readyState >= 3) begin();
      else { film.addEventListener("canplay", begin, { once: true }); try { film.load(); } catch (err) { /* it loads on its own */ } }
    }
    if (gateWanted(scope)) { window.clearTimeout(waitTimer); gateLater(scope, function () { waitTimer = window.setTimeout(function () { if (!scope.hasAttribute("data-video-playing")) release(); }, 4000); ready(); }); }
    else ready();
  }

  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(function () { hydrate(document); }).observe(document.documentElement, { childList: true, subtree: true });
  }
  hydrate(document);
})();
