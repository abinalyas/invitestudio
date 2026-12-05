// Gold-foil monogram hero: a WebGL card whose foil (monogram, names, date and Art Deco frame) is drawn
// from live text at runtime, embossed, and lit by a light that follows the pointer or the phone's tilt.
import * as THREE from './vendor/three.module.min.js';

const gsap = window.gsap;
const hero = document.getElementById('hero');
const canvas = hero.querySelector('.gf-canvas');
const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONTS = { mono: '"Libre Baskerville"', amp: '"Cormorant Garamond"', text: '"Cormorant Garamond"', digits: '"Libre Baskerville"' };

// ---------- content ----------
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth',
  'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth', 'twenty-first',
  'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth', 'twenty-sixth', 'twenty-seventh', 'twenty-eighth',
  'twenty-ninth', 'thirtieth', 'thirty-first'];
function content() {
  const names = (hero.dataset.names || '').trim();
  const parts = names.split(/\s+(?:&|and)\s+/i);
  const initials = parts.length > 1 ? [parts[0][0], parts[1][0]] : [names[0] || ''];
  let date = '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(hero.dataset.date || '');
  if (m) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
    const wd = d.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
    const mo = d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
    date = `${wd}, the ${ORD[+m[3]]} of ${mo}, ${m[1]}`;
  }
  return { names, initials: initials.map(s => s.toUpperCase()), date };
}
function syncText(c) {
  hero.querySelectorAll('[data-out="names"]').forEach(el => (el.textContent = c.names));
  hero.querySelectorAll('[data-out="date"]').forEach(el => (el.textContent = c.date));
  hero.querySelectorAll('[data-out="initials"]').forEach(el => (el.textContent = c.initials.join('&')));
}

// ---------- camera and card pose ----------
// The card is seen from above at an angle, like a card lying on a table. We solve for the pitch and the card
// size so the frame's corners land where the art direction wants them on screen, for any viewport shape.
const FOV = 28, Z = 6, T = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
function solvePose(aspect) {
  const portrait = aspect < 0.9;
  const L = portrait
    ? { r: 0.90, top: 0.93, bot: -0.95, half: 0.93 }        // phones: gentler perspective, frame near the edges
    : { r: 0.913, top: 0.90, bot: -0.932, half: 0.963 };    // wide: top edge 91% of the bottom edge's width
  const hs = Z * (1 - L.r) / (1 + L.r);
  const a = L.top * T * (Z + hs), b = L.bot * T * (Z - hs);
  const hcos = (a - b) / 2, y0 = (a + b) / 2;
  const pitch = Math.atan2(hs, hcos), fh = Math.hypot(hs, hcos);
  const fw = L.half * T * aspect * (Z - hs);
  // The card extends past the frame by the same margin on every side.
  const margin = 0.3 * Math.min(fw, fh);
  return { pitch, y0, wc: fw + margin, hc: fh + margin, margin, portrait };
}
// For a point at screen height `ndcY`, the card's local height and the screen-to-card scale there.
function rowAt(pose, ndcY) {
  const c = Math.cos(pose.pitch), s = Math.sin(pose.pitch), k = ndcY * T;
  const yl = (k * Z - pose.y0) / (c - k * s);
  const depth = Z + yl * s;
  return { yl, worldPerNdcX: depth * T };   // world units per 1.0 of horizontal NDC (times aspect)
}

// ---------- foil artwork (drawn on 2D canvases, uploaded as textures) ----------
function wrap(ctx, text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

// Art Deco "circuit" frame. Coordinates are in frame units (u) from the frame's outer corner, for the top-left
// quadrant; `bottom` switches the corner piece to the boxed variant. Lines switch tracks with 45° jogs and some
// end in open stubs; boxed hatch channels run along the outside.
function frameQuarter(ctx, u, fx, fy, bottom) {
  const L = (pts, w) => { ctx.lineWidth = w * u; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * u, y * u) : ctx.moveTo(x * u, y * u))); ctx.stroke(); };
  const X = fx / u, Y = fy / u;          // half extents in u: the centre lines
  const W1 = 0.58, W2 = 0.46, CH = 3.3;  // outer and inner line weights; hatch channel depth
  ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  const hatch = (a0, a1, horizontal) => {
    ctx.lineWidth = 0.3 * u; ctx.beginPath();
    for (let t = a0; t <= a1; t += 0.85) {
      if (horizontal) { ctx.moveTo(t * u, 0.75 * u); ctx.lineTo(t * u, (CH - 0.75) * u); }
      else { ctx.moveTo(0.75 * u, t * u); ctx.lineTo((CH - 0.75) * u, t * u); }
    }
    ctx.stroke();
  };
  if (!bottom) {
    // Top channel (closed at its left end), then the outer line steps down and out to the side.
    L([[X + 1, 0], [10.7, 0], [10.7, CH]], W1);
    L([[X + 1, CH], [4.4, CH], [4.4, 8.9], [0, 8.9], [0, Y + 1]], W1);
    L([[10.7, CH], [10.7, 6.2], [8.0, 8.9], [4.4, 8.9]], W2);           // the small chamfered cell
    hatch(12.4, Math.min(X - 21, 12.4 + 41), true);
    L([[CH, 8.9], [CH, Y + 1]], W1);                                    // side channel, inner wall
    hatch(10.6, Math.min(Y - 10, 10.6 + 25), false);
  } else {
    // Bottom: a square box at the corner where the side and bottom channels meet.
    L([[X + 1, 0], [0, 0], [0, Y + 1]], W1);
    L([[0, 9.6], [9.6, 9.6], [9.6, 0]], W1);                           // closed square corner box
    L([[X + 1, CH + 0.9], [9.6, CH + 0.9]], W1);
    L([[CH, 9.6], [CH, Y + 1]], W1);
    L([[2.2, 6.9], [6.3, 6.9], [7.9, 5.3], [7.9, 0]], W2);
    hatch(12.3, Math.min(X - 27, 12.3 + 41), true);
    ctx.save(); ctx.translate(0, 10.4 * u); hatch(0.6, Math.min(Y - 21, 26), false); ctx.restore();
  }
  // Inner circuit lines: a stub, and two lines that jog between tracks.
  L([[23.3, 5.6], [14.3, 5.6], [14.3, 12.9], [5.8, 12.9], [5.8, 22.3]], W2);
  L([[X + 1, 5.6], [26.4, 5.6], [24.6, 7.4], [16.7, 7.4], [16.7, 14.9], [7.7, 14.9], [7.7, 23.6], [5.8, 25.5], [5.8, Y + 1]], W2);
  L([[X + 1, 7.4], [28.9, 7.4], [26.9, 9.4], [18.7, 9.4], [18.7, 16.9], [9.7, 16.9], [9.7, 24.6], [7.7, 26.6], [7.7, Y + 1]], W2);
  // Side ornament: three nested chevrons pointing in, cutting through the lines.
  const cy = Y;
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.moveTo(0.9 * u, (cy - 7.6) * u); ctx.lineTo(11.8 * u, cy * u); ctx.lineTo(0.9 * u, (cy + 7.6) * u); ctx.fill(); ctx.fillStyle = '#fff';
  L([[0, cy - 7.6], [11.8, cy], [0, cy + 7.6]], W1);                   // outer triangle, joined to the border
  [[5.6, 9.1], [3.7, 6.6], [1.9, 4.1]].forEach(([hh, ax]) => L([[1.4, cy - hh], [ax, cy], [1.4, cy + hh]], W2));
}

function drawFrame(ctx, W, H, m, portrait) {
  const fw = W - 2 * m, fh = H - 2 * m;
  const u = (portrait ? fw : fh) / 93.9, X = fw / 2, Y = fh / 2;
  ctx.strokeStyle = '#fff';
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    ctx.save(); ctx.translate(sx < 0 ? W - m : m, sy < 0 ? H - m : m); ctx.scale(sx, sy);
    frameQuarter(ctx, u, X, Y, sy < 0); ctx.restore();
  }
  ctx.save(); ctx.translate(m + X, m);
  const L = (pts, w) => { ctx.lineWidth = w * u; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * u, y * u) : ctx.moveTo(x * u, y * u))); ctx.stroke(); };
  // Top centre: the outer line rises into a raised shoulder over three nested, deep V's.
  ctx.fillStyle = '#000'; ctx.fillRect(-19 * u, -0.4 * u, 38 * u, 0.8 * u); ctx.fillStyle = '#fff';
  L([[-19, 0], [-17, -2.2], [17, -2.2], [19, 0]], 0.58);
    [[8.3, 6.7], [6.1, 4.9], [3.9, 3.1]].forEach(([hw, d], i) => L([[-hw, 0.0], [0, d], [hw, 0.0]], i ? 0.44 : 0.55));
  ctx.restore();
  // Bottom centre: a long shallow tab recessed into the bottom channel.
  ctx.save(); ctx.translate(m + X, H - m); ctx.scale(1, -1);
  L([[-25, 4.2], [-23.4, 2.4], [23.4, 2.4], [25, 4.2]], 0.46);
  ctx.restore();
}

function drawArtwork(W, H, c, pose, viewAspect) {
  const mk = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); return [cv, x]; };
  // `art` holds every foil shape in white; `kind` marks which shapes are the monogram (red) and the text (green),
  // so the shader can give the monogram crinkled leaf and the frame and text a flat, satin foil.
  const [art, ctx] = mk(), [kind, kctx] = mk();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
  const u = Math.min(W, H) / 100, cx = W / 2, m = pose.margin * W / (2 * pose.wc);
  drawFrame(ctx, W, H, m, pose.portrait);
  const both = (fill, fn) => { ctx.fillStyle = '#fff'; fn(ctx); kctx.fillStyle = fill; fn(kctx); };
  for (const x of [ctx, kctx]) { x.textAlign = 'center'; x.textBaseline = 'alphabetic'; }

  // Text is placed by where it should appear on screen, converted to card space through the camera.
  const toCanvasY = ndcY => (pose.hc - rowAt(pose, ndcY).yl) / (2 * pose.hc) * H;
  const scaleAt = ndcY => (rowAt(pose, ndcY).worldPerNdcX * viewAspect) * (W / (2 * pose.wc)); // canvas px per 1.0 of screen width (NDC)
  const fit = (screenFrac, ndcY) => screenFrac * 2 * scaleAt(ndcY);   // fraction of screen width -> canvas px
  const P = pose.portrait;
  // Monogram: heavy transitional capitals with a small, raised Garamond ampersand, fitted to a set width.
  const monoNdc = P ? 0.18 : 1 - 2 * (375 / 768);
  const monoY = toCanvasY(monoNdc);
  const capPx = fit(P ? 0.19 : 0.126, monoNdc);
  const fsL = capPx / 0.69, fsAmp = capPx * 0.56 / 0.69;
  const [i1, i2] = c.initials;
  ctx.font = `700 ${fsL}px ${FONTS.mono}`;
  const w1 = ctx.measureText(i1).width, w2 = i2 ? ctx.measureText(i2).width : 0;
  ctx.font = `700 ${fsAmp}px ${FONTS.mono}`;
  const wa = i2 ? ctx.measureText('&').width : 0, gap = capPx * 0.02;
  const total = w1 + (i2 ? wa + w2 + 2 * gap : 0);
  const sx = Math.min(1, fit(P ? 0.62 : 0.378, monoNdc) / total);
  both('#f00', x => {
    x.save(); x.translate(cx, monoY); x.scale(sx, 1); x.textAlign = 'left';
    let px = -total / 2;
    x.font = `700 ${fsL}px ${FONTS.mono}`; x.fillText(i1, px, 0); px += w1 + gap;
    if (i2) {
      x.font = `700 ${fsAmp}px ${FONTS.mono}`; x.fillText('&', px, -capPx * 0.25); px += wa + gap;
      x.font = `700 ${fsL}px ${FONTS.mono}`; x.fillText(i2, px, 0);
    }
    x.restore();
  });
  // Names and date: Garamond, wrapped inside the frame.
  const namesNdc = P ? -0.06 : 1 - 2 * (531 / 768);
  const nsPx = fit(P ? 0.05 : 0.0362, namesNdc) / 0.63;
  const maxW = W - 2 * 14 * u;
  ctx.font = `500 ${nsPx}px ${FONTS.text}`; ctx.letterSpacing = `${(nsPx * 0.02).toFixed(1)}px`;
  const nl = wrap(ctx, c.names, maxW);
  let y = toCanvasY(namesNdc) - (nl.length - 1) * nsPx * 1.05;
  both('#0f0', x => { x.font = `500 ${nsPx}px ${FONTS.text}`; x.letterSpacing = `${(nsPx * 0.02).toFixed(1)}px`; nl.forEach((l, i) => x.fillText(l, cx, y + i * nsPx * 1.05)); });
  const dateNdc = P ? -0.2 : 1 - 2 * (591 / 768);
  const dsPx = fit(P ? 0.026 : 0.0196, dateNdc) / 0.7;
  ctx.font = `${dsPx}px ${FONTS.digits}`; ctx.letterSpacing = '0px';
  const dl = wrap(ctx, c.date, maxW);
  y = toCanvasY(dateNdc);
  both('#0f0', x => { x.font = `${dsPx}px ${FONTS.digits}`; x.letterSpacing = '0px'; dl.forEach((l, i) => x.fillText(l, cx, y + i * dsPx * 1.25)); });
  // A few stray, irregular foil flecks, as from real hot-stamping.
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = '#c8c8c8';
  for (let i = 0; i < 18; i++) {
    const fx = W * (0.18 + 0.64 * rnd()), fy = H * (0.22 + 0.6 * rnd()), r = u * (0.14 + 0.16 * rnd());
    if (Math.abs(fx - cx) < W * 0.3 && fy > monoY - capPx * 1.1 && fy < y + dsPx) continue;   // keep flecks off the lettering
    ctx.beginPath();
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + rnd(); const rr = r * (0.5 + rnd()); ctx.lineTo(fx + Math.cos(a) * rr, fy + Math.sin(a) * rr); }
    ctx.fill();
  }
  return { art, kind };
}

// Cheap, portable blur: shrink then stretch back (bilinear).
function blurred(src, factor) {
  const W = src.width, H = src.height;
  const a = document.createElement('canvas'); a.width = Math.max(2, Math.round(W / factor)); a.height = Math.max(2, Math.round(H / factor));
  const actx = a.getContext('2d'); actx.imageSmoothingQuality = 'high'; actx.drawImage(src, 0, 0, a.width, a.height);
  const b = document.createElement('canvas'); b.width = Math.max(2, Math.round(W / (factor * 0.5))); b.height = Math.max(2, Math.round(H / (factor * 0.5)));
  const bctx = b.getContext('2d'); bctx.imageSmoothingQuality = 'high'; bctx.drawImage(a, 0, 0, b.width, b.height);
  return b;
}
// Packs the sharp mask (R), the bevel height (G) and the wide glow/deboss falloff (B) into one texture.
function packMaps(art) {
  const W = art.width, H = art.height;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const layers = [art, blurred(art, 3.5), blurred(art, 26)];
  const data = layers.map(l => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(l, 0, 0, W, H); return x.getImageData(0, 0, W, H).data; });
  const o = out.getContext('2d'), img = o.createImageData(W, H);
  for (let i = 0; i < img.data.length; i += 4) { img.data[i] = data[0][i]; img.data[i + 1] = data[1][i]; img.data[i + 2] = data[2][i]; img.data[i + 3] = 255; }
  o.putImageData(img, 0, 0);
  return out;
}

// ---------- shaders ----------
const vert = /* glsl */`
  varying vec2 vUv; varying vec3 vWorld; varying vec3 vNormalW;
  void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w; }`;
const frag = /* glsl */`
  precision highp float;
  varying vec2 vUv; varying vec3 vWorld; varying vec3 vNormalW;
  uniform sampler2D uMaps; uniform sampler2D uKind; uniform vec2 uTexel; uniform vec2 uAspect; uniform vec2 uRes;
  uniform vec3 uLightPos; uniform vec3 uSoftbox; uniform vec2 uPool; uniform float uSweep; uniform float uExposure; uniform float uTime;
  uniform vec3 uCam;
  float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  vec2 hash2(vec2 q){ return vec2(hash(q), hash(q+17.17)); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
  float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.03; a*=0.5; } return s; }
  // Crumpled foil: flat facets (Voronoi cells) meeting at sharp creases. Returns the crease height and a facet tilt.
  vec3 crumple(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8.0, d2=8.0; vec2 c1=vec2(0.0);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 r=g+hash2(i+g)-f; float d=dot(r,r);
      if(d<d1){ d2=d1; d1=d; c1=i+g; } else if(d<d2){ d2=d; } }
    return vec3(sqrt(d2)-sqrt(d1), hash2(c1+3.7)*2.0-1.0); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
  void main(){
    vec4 M = texture2D(uMaps, vUv);
    float mask = M.r, h = M.g, wide = M.b;
    vec2 p = vUv * uAspect;
    vec2 sp = gl_FragCoord.xy / uRes;                    // screen position, 0..1, y up
    vec3 V = normalize(uCam - vWorld);
    vec3 Lv = uLightPos - vWorld; float dist = length(Lv); vec3 L = Lv / dist;
    float hx = texture2D(uMaps, vUv + vec2(uTexel.x,0.0)).g - texture2D(uMaps, vUv - vec2(uTexel.x,0.0)).g;
    float hy = texture2D(uMaps, vUv + vec2(0.0,uTexel.y)).g - texture2D(uMaps, vUv - vec2(0.0,uTexel.y)).g;
    vec3 N = vNormalW;
    vec3 Tt = normalize(vec3(1.0,0.0,0.0) - N*N.x), Bt = cross(N,Tt);
    vec4 K = texture2D(uKind, vUv);
    float isMono = smoothstep(0.2,0.6,K.r), isText = smoothstep(0.2,0.6,K.g);
    float foilAmt = smoothstep(0.3,0.7,mask);
    // Bevel: strong and soft on the monogram, a light satin edge on the frame and text.
    vec2 slope = -vec2(hx,hy)*mix(0.7, 2.0, isMono);
    if (mask > 0.02) {
      vec2 gr = vec2(noise(p*900.0), noise(p*900.0+4.1)) - 0.5;          // fine foil grain everywhere
      // Gold leaf on the monogram: crumpled ridges at about 10px, never hard cells.
      if (isMono > 0.01) {
        // Two scales of crumpling, ~25px and ~10px; the crease ridges are found by finite differences.
        vec2 q = mat2(0.707,0.707,-0.707,0.707)*p*vec2(16.0,46.0), e = vec2(0.06,0.0);   // cells drawn out along a diagonal
        vec3 c0 = crumple(q), cx = crumple(q+e.xy), cy2 = crumple(q+e.yx);
        float k0 = smoothstep(0.0,0.22,c0.x), kx = smoothstep(0.0,0.22,cx.x), ky = smoothstep(0.0,0.22,cy2.x);
        vec2 crease = vec2(kx-k0, ky-k0)/e.x*0.05;
        vec3 c1 = crumple(q*2.3+5.0);
        slope += isMono*mask*(crease*0.12 + c0.yz*0.07 + c1.yz*0.035);
      }
      slope += mask*gr*(1.0-isMono)*0.05;
    } else slope += (vec2(fbm(p*60.0+3.1), fbm(p*60.0+7.7))-0.5)*0.5 + (vec2(noise(p*420.0), noise(p*420.0+2.0))-0.5)*0.6;   // paper tooth
    vec3 Nf = normalize(N + Tt*slope.x + Bt*slope.y);
    float ndl = max(dot(Nf,L),0.0);
    // Warm spotlight pool on the card, upper right of centre, and a deep vignette around it.
    vec2 dp = (sp - uPool) * vec2(uRes.x/uRes.y, 1.0);
    float pool = exp(-dot(dp,dp)*6.0);
    vec2 dv = dp * vec2(1.2, 1.35);
    float vig = 0.03 + exp(-dot(dv,dv)*1.6);
    // Paper: matte cotton stock in deep teal-green, with visible fibre.
    float fib = fbm(p*vec2(220.0,70.0))*0.5 + fbm(p*vec2(70.0,220.0))*0.5;
    vec3 paperAlb = vec3(0.18,1.0,0.80)*0.021 * (0.80 + 0.40*fib) * (0.9 + 0.2*noise(p*700.0));
    paperAlb *= 1.0 - 0.5*smoothstep(0.02,0.45,wide)*(1.0-mask);     // pressed-in shadow round the foil
    paperAlb *= 1.0 - 0.45*texture2D(uMaps, vUv + vec2(-1.2,1.2)*uTexel).g*(1.0-mask);   // emboss shadow, below right
    vec3 warm = vec3(1.0,0.80,0.55);
    vec3 paper = paperAlb * (0.3 + 0.7*ndl) * (0.1 + 1.0*vig) + vec3(0.8,0.85,0.6)*pool*0.045*(0.5+0.5*ndl);
    // A faint green light shaft from the lower left toward the centre.
    vec2 sa = vec2(0.327,0.154), sbv = vec2(0.472,0.414) - sa;
    vec2 sq = (sp - sa) * vec2(uRes.x/uRes.y, 1.0); vec2 sd = sbv * vec2(uRes.x/uRes.y, 1.0);
    float tt = clamp(dot(sq,sd)/dot(sd,sd), 0.0, 1.3), dl = length(sq - sd*tt);
    paper += vec3(0.002,0.008,0.006) * exp(-dl*dl*60.0) * smoothstep(1.3,0.2,tt);
    // Foil: metallic gold, Fresnel-weighted reflections of a softbox, plus the key light.
    float NoV = max(dot(Nf,V),0.0);
    vec3 R = reflect(-V, Nf);
    float sbx = dot(R, normalize(uSoftbox));
    float box = smoothstep(0.88, 0.99, sbx)*1.3 + 0.3*smoothstep(0.55,0.9,sbx);
    vec3 Hh = normalize(L+V); float NoH = max(dot(Nf,Hh),0.0);
    float a2 = 0.05; float dd = NoH*NoH*(a2-1.0)+1.0; float D = a2/(3.14159*dd*dd);
    float sweepBand = exp(-pow((vUv.x*1.2 - vUv.y*0.35) - uSweep, 2.0)*90.0);
    vec3 env = vec3(0.07,0.045,0.02) + warm*box*0.9 + vec3(1.0,0.9,0.7)*sweepBand*1.6;
    // Monogram: saturated leaf with broad dark-amber regions between the bright crumples.
    vec3 gold = vec3(0.75, 0.56, 0.27);
    vec3 F = gold + (1.0-gold)*pow(1.0-NoV,5.0);
    vec2 dm = (sp - vec2(0.66,0.76)) * vec2(uRes.x/uRes.y, 1.0);
    float keyM = exp(-dot(dm,dm)*14.0);                                  // brightest toward the M's top right
    vec3 leaf = F*env*(0.30 + 0.45*vig + 0.35*keyM) + F*D*ndl*0.10*(vig + 1.5*keyM) + gold*0.10*ndl;
    // Frame and text: flat satin champagne foil, brighter toward the light, little mirror contrast.
    vec3 champ = vec3(0.80, 0.56, 0.26);
    vec2 df = (sp - vec2(0.73,1.02)) * vec2(uRes.x/uRes.y, 1.0);
    float keyF = exp(-dot(df,df)*1.3);                                  // frame key light from the upper right
    float spark = pow(noise(p*2000.0), 6.0);
    vec3 satin = champ*(0.10 + 0.22*vig + 0.30*keyF)*(0.8 + 0.3*ndl) + champ*box*0.10*vig + champ*vec3(1.0,0.95,0.8)*spark*(0.35 + 0.9*keyF) + vec3(1.0,0.9,0.7)*sweepBand*0.8*champ;
    satin *= mix(1.0, 1.1, isText);
    vec3 foil = mix(satin, leaf, isMono);
    vec3 col = mix(paper, foil, foilAmt);
    // Soft bloom from the monogram's highlights near the light.
    col += vec3(0.9,0.65,0.3) * wide * (1.0-foilAmt) * pool * 0.04;
    vec2 db = (sp - vec2(0.654,0.74)) * vec2(uRes.x/uRes.y, 1.0);
    col += vec3(0.9,0.62,0.28) * 0.04 * exp(-dot(db,db)*60.0);          // warm bloom off the M
    col += vec3(1.0,0.75,0.4) * wide * keyM * 0.16;                     // highlight halo spilling round the M
    // Cool, faint haze low left and under the date; greener deep shadows.
    vec2 h1 = (sp - vec2(0.15,0.17)) * vec2(uRes.x/uRes.y, 1.4), h2 = (sp - vec2(0.51,0.19)) * vec2(uRes.x/uRes.y, 3.0);
    col += vec3(0.002,0.010,0.008) * (exp(-dot(h1,h1)*8.0) + 0.7*exp(-dot(h2,h2)*10.0));
    col += vec3(-0.001,0.002,0.001) * (1.0 - vig);
    col *= uExposure;
    col = aces(col*1.15);
    col = pow(col, vec3(1.0/2.2));
    col += (hash(gl_FragCoord.xy + fract(uTime)*91.0)-0.5)*0.018;
    gl_FragColor = vec4(col,1.0);
  }`;

// ---------- scene ----------
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { renderer = null; }
const c0 = content(); syncText(c0);
if (!renderer) { hero.classList.add('no-webgl'); throw new Error('WebGL unavailable'); }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setClearColor(0x040f0b, 1);   // the dim table beyond the card
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
camera.position.set(0, 0, Z);
const card = new THREE.Group(); scene.add(card);
const uniforms = {
  uMaps: { value: null }, uKind: { value: null }, uTexel: { value: new THREE.Vector2() }, uAspect: { value: new THREE.Vector2(1, 1) }, uRes: { value: new THREE.Vector2(1, 1) },
  uLightPos: { value: new THREE.Vector3(0.6, 1.2, 2.5) }, uSoftbox: { value: new THREE.Vector3(0.3, 0.5, 1) }, uPool: { value: new THREE.Vector2(0.567, 0.74) },
  uSweep: { value: -1 }, uExposure: { value: 1 }, uTime: { value: 0 }, uCam: { value: camera.position },
};
const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms });
let mesh = null, mapsTex = null, kindTex = null, pose = null;
const state = { tx: 0, ty: 0, settle: 0 };

async function build() {
  const w = hero.clientWidth, h = hero.clientHeight, aspect = w / h;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
  camera.aspect = aspect; camera.updateProjectionMatrix();
  pose = solvePose(aspect);
  const cw = 2 * pose.wc, ch = 2 * pose.hc;
  const maxSide = Math.min(2048, renderer.capabilities.maxTextureSize);
  const scale = maxSide / Math.max(cw, ch);
  // Canvas text does not trigger font loading in time, so load the faces explicitly first.
  await Promise.all([`700 40px ${FONTS.mono}`, `600 40px ${FONTS.amp}`, `500 40px ${FONTS.text}`, `40px ${FONTS.digits}`].map(f => document.fonts.load(f).catch(() => null)));
  const c = content(); syncText(c);
  const { art, kind } = drawArtwork(Math.round(cw * scale), Math.round(ch * scale), c, pose, aspect);
  const packed = packMaps(art);
  if (kindTex) kindTex.dispose();
  kindTex = new THREE.CanvasTexture(kind); kindTex.colorSpace = THREE.NoColorSpace; kindTex.minFilter = THREE.LinearMipmapLinearFilter;
  uniforms.uKind.value = kindTex;
  if (mapsTex) mapsTex.dispose();
  mapsTex = new THREE.CanvasTexture(packed);
  mapsTex.colorSpace = THREE.NoColorSpace; mapsTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  mapsTex.minFilter = THREE.LinearMipmapLinearFilter;
  uniforms.uMaps.value = mapsTex;
  uniforms.uTexel.value.set(1.5 / packed.width, 1.5 / packed.height);
  uniforms.uAspect.value.set(cw / Math.min(cw, ch), ch / Math.min(cw, ch));
  if (mesh) { mesh.geometry.dispose(); card.remove(mesh); }
  mesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch, 1, 1), mat);
  card.add(mesh);
  card.position.set(0, pose.y0, 0);
}

// ---------- interaction: pointer and device tilt move the light ----------
const target = { x: 0, y: 0 };
function setTilt(x, y) { target.x = Math.max(-1, Math.min(1, x)); target.y = Math.max(-1, Math.min(1, y)); }
addEventListener('pointermove', e => setTilt((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });
let gyroBase = null;
function onOrient(e) {
  if (e.beta == null) return;
  if (!gyroBase) gyroBase = { b: e.beta, g: e.gamma };
  setTilt((e.gamma - gyroBase.g) / 20, (e.beta - gyroBase.b) / 20);
}
const tiltBtn = hero.querySelector('.gf-tilt');
const touch = matchMedia('(pointer: coarse)').matches && !CAPTURE;
if (touch && window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
  tiltBtn.classList.add('show');
  tiltBtn.addEventListener('click', async () => {
    try { if ((await DeviceOrientationEvent.requestPermission()) === 'granted') addEventListener('deviceorientation', onOrient); } catch (e) { /* declined */ }
    tiltBtn.classList.remove('show');
  });
} else if (touch && window.DeviceOrientationEvent) addEventListener('deviceorientation', onOrient);

// ---------- loop ----------
let visible = true, running = false;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(hero);
const clock = new THREE.Clock();
function frame() {
  if (!visible) { running = false; return; }
  const t = clock.getElapsedTime();
  uniforms.uTime.value = t;
  const idle = reduceMotion || CAPTURE ? 0 : 1;   // gentle breathing keeps the foil alive when nobody touches it
  state.tx += (target.x + idle * 0.2 * Math.sin(t * 0.35) - state.tx) * 0.06;
  state.ty += (target.y + idle * 0.12 * Math.sin(t * 0.27 + 1) - state.ty) * 0.06;
  card.rotation.set(-pose.pitch + state.ty * 0.035 + state.settle * 0.25, -0.035 + state.tx * 0.05 - state.settle * 0.15, 0.016 + state.settle * 0.03);
  uniforms.uLightPos.value.set(0.7 - state.tx * 1.8, 1.4 + state.ty * 1.0, 2.6);
  uniforms.uSoftbox.value.set(0.32 + state.tx * 0.5, 0.55 - state.ty * 0.4, 1.0);
  uniforms.uPool.value.set(0.567 - state.tx * 0.06, 0.74 + state.ty * 0.04);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function start() { if (!running) { running = true; requestAnimationFrame(frame); } }

// ---------- opening: the card settles while a sheen sweeps across the foil ----------
function intro() {
  if (CAPTURE || reduceMotion || !gsap) { window.__ready = true; return; }
  const tl = gsap.timeline({ onComplete: () => (window.__ready = true) });
  uniforms.uExposure.value = 0; state.settle = 1;
  tl.to(uniforms.uExposure, { value: 1, duration: 1.6, ease: 'power2.out' }, 0)
    .to(state, { settle: 0, duration: 2.6, ease: 'power3.out' }, 0)
    .fromTo(uniforms.uSweep, { value: -0.6 }, { value: 1.6, duration: 2.2, ease: 'power2.inOut' }, 0.9);
}

let rebuildTimer = 0;
addEventListener('resize', () => { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(build, 150); });
if (params.has('edit')) {   // prototype editor: fields that redraw the foil live
  const form = hero.querySelector('.gf-edit'); form.classList.add('show');
  form.names.value = hero.dataset.names; form.date.value = hero.dataset.date;
  form.addEventListener('input', () => { hero.dataset.names = form.names.value; hero.dataset.date = form.date.value; build(); });
}
if (params.has('tx')) setTilt(+params.get('tx'), +params.get('ty') || 0);

await build();
start();
intro();
