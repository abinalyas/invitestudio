// The Ring's 3D ring (templates/the-ring). Bundled with three.js into /vendor/ring3d.js by scripts/build-ring3d.mjs and
// loaded on demand by template-widgets.js (data-ring3d). Everything is drawn in code, so it always shows the couple's own
// choices: the metal, a diamond or a plain band, and their names and date engraved inside the band.
//
// mountRing(host, { metal, stone, engrave, onReady }) puts a transparent canvas in host and returns
//   { setOptions({ metal, stone, engrave }), setPose(pose), resize(), destroy() }
// A pose is { rx, ry, rz, x, y, s, spin, link }: rotation of the ring (radians), its place in the frame (-1..1 of the
// shorter side), its size, how fast it turns by itself, and how far the second ring has linked with it (0..1).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LatheGeometry, CylinderGeometry, TorusGeometry, BoxGeometry,
  SphereGeometry, Vector2, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, PMREMGenerator,
  Color, DoubleSide, BackSide, SRGBColorSpace, ACESFilmicToneMapping, PointLight, ClampToEdgeWrapping, RepeatWrapping
} from "three";

const METALS = {
  gold: { color: 0xe7c27c, engrave: 0x5a3c12 },
  rose: { color: 0xeaa58c, engrave: 0x5c2c20 },
  platinum: { color: 0xdfe3e8, engrave: 0x3a3f46 }
};
const R_IN = 1.0, R_OUT = 1.15, WIDTH = 0.42;

// A soft studio to reflect: a dark room with a few bright panels (like three.js's RoomEnvironment, written out here).
function studio(renderer) {
  const scene = new Scene();
  scene.background = new Color(0x0c0c0c);
  const box = new BoxGeometry(1, 1, 1);
  const panel = (w, h, d, x, y, z, k) => {
    const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(k, k, k) }));
    m.scale.set(w, h, d); m.position.set(x, y, z); scene.add(m);
  };
  const room = new Mesh(box, new MeshStandardMaterial({ color: 0x1a1a1a, side: BackSide }));
  room.scale.set(30, 20, 30); scene.add(room);
  panel(14, 0.4, 6, 0, 9, 0, 14);         // a long light overhead
  panel(0.4, 7, 10, -14, 2, 0, 9);        // a softbox on the left
  panel(0.4, 5, 7, 14, 3, -4, 6);         // a dimmer one on the right
  panel(10, 6, 0.4, 0, 2, -14, 3);        // fill from behind
  panel(6, 3, 0.4, 4, 6, 14, 8);          // a card in front
  panel(5, 0.4, 5, -3, -9, 3, 3);         // a little light from below
  const light = new PointLight(0xffffff, 60, 0, 2); light.position.set(0, 6, 6); scene.add(light);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  return env;
}

// The band's cross-section, turned round the Y axis: flat outside edges, a gently domed top, a comfort-fit inside.
function bandGeometry(rIn, rOut, width) {
  const pts = [];
  const h = width / 2, steps = 18;
  for (let i = 0; i <= steps; i++) { // outer dome, bottom to top
    const t = -Math.PI / 2 + (Math.PI * i) / steps;
    pts.push(new Vector2(rOut - 0.035 + Math.cos(t) * 0.035 * 1.2, Math.sin(t) * h));
  }
  for (let i = 0; i <= steps; i++) { // inner comfort curve, top to bottom
    const t = Math.PI / 2 - (Math.PI * i) / steps;
    pts.push(new Vector2(rIn + 0.02 - Math.cos(t) * 0.02, Math.sin(t) * h * 0.98));
  }
  pts.push(pts[0].clone());
  return new LatheGeometry(pts, 220);
}

// A round brilliant: a faceted crown and pavilion (few segments, flat shading, so it sparkles).
function diamondGeometry(r) {
  const p = [
    new Vector2(0.0001, -0.86 * r), new Vector2(r, -0.02 * r), new Vector2(r, 0.02 * r),
    new Vector2(0.56 * r, 0.33 * r), new Vector2(0.0001, 0.33 * r)
  ];
  const g = new LatheGeometry(p, 16);
  return g.toNonIndexed();
}

function engravingTexture(text) {
  const c = document.createElement("canvas");
  c.width = 2048; c.height = 128;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#fff";
  const font = (px) => `italic ${px}px 'Bodoni Moda', 'Playfair Display', Georgia, serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const line = String(text || "").trim();
  // Twice round the inside of the band when it fits in half the way round, so some of it always faces the guest;
  // otherwise once, smaller if need be. The two ends never run into each other.
  let px = 92;
  ctx.font = font(px);
  const w = ctx.measureText(line).width, gap = 120;
  if (w + gap <= c.width / 2) {
    ctx.fillText(line, c.width * 0.25, c.height / 2 + 4);
    ctx.fillText(line, c.width * 0.75, c.height / 2 + 4);
  } else {
    if (w + gap > c.width) { px = Math.max(40, Math.floor(px * (c.width - gap) / w)); ctx.font = font(px); }
    ctx.fillText(line, c.width * 0.5, c.height / 2 + 4, c.width - gap);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping; tex.wrapT = ClampToEdgeWrapping;
  tex.repeat.x = -1; // seen from inside the band, so mirrored back to read the right way round
  tex.anisotropy = 8;
  return tex;
}

function makeRing(env, opts) {
  const group = new Group();
  const metal = new MeshPhysicalMaterial({ metalness: 1, roughness: 0.14, envMap: env, envMapIntensity: 1.6, clearcoat: 0.5, clearcoatRoughness: 0.1 });
  const band = new Mesh(bandGeometry(R_IN, R_OUT, WIDTH), metal);
  group.add(band);
  // The engraving: dark letters on a thin sleeve just inside the band (seen from inside only).
  const engraveMat = new MeshStandardMaterial({ transparent: true, metalness: 0.6, roughness: 0.55, side: BackSide, depthWrite: false });
  const sleeve = new Mesh(new CylinderGeometry(R_IN - 0.004, R_IN - 0.004, WIDTH * 0.62, 220, 1, true), engraveMat);
  sleeve.rotation.y = Math.PI;
  group.add(sleeve);
  // The head: a collar, four claws and the stone, sitting on top of the band (+Y).
  const head = new Group();
  // At the top of the band once the ring is turned to face the guest (local -Z), its claws pointing out from the band.
  head.position.z = -(R_OUT + 0.01);
  head.rotation.x = -Math.PI / 2;
  const collar = new Mesh(new TorusGeometry(0.13, 0.024, 16, 48), metal);
  collar.rotation.x = Math.PI / 2; collar.position.y = 0.06;
  head.add(collar);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const claw = new Mesh(new CylinderGeometry(0.02, 0.028, 0.42, 10), metal);
    claw.position.set(Math.cos(a) * 0.18, 0.24, Math.sin(a) * 0.18);
    claw.rotation.z = -Math.cos(a) * 0.22; claw.rotation.x = Math.sin(a) * 0.22;
    head.add(claw);
    const tip = new Mesh(new SphereGeometry(0.026, 10, 8), metal);
    tip.position.set(Math.cos(a) * 0.235, 0.45, Math.sin(a) * 0.235);
    head.add(tip);
  }
  // Bright, faceted and a touch cool: flat shading makes each facet catch the studio lights differently, which reads as a
  // diamond on every device (glass-like transmission turns grey over a dark page).
  const stoneMat = new MeshPhysicalMaterial({
    color: 0xeef3fb, metalness: 0.3, roughness: 0.04, envMap: env, envMapIntensity: 3.4, flatShading: true,
    emissive: 0x2a3446, clearcoat: 1, clearcoatRoughness: 0, sheen: 1, sheenColor: 0xb9d4ff
  });
  const stone = new Mesh(diamondGeometry(0.27), stoneMat);
  stone.position.y = 0.36;
  head.add(stone);
  group.add(head);
  return { group, band, sleeve, head, metal, engraveMat };
}

function makePartner(env) {
  const metal = new MeshPhysicalMaterial({ metalness: 1, roughness: 0.18, envMap: env, envMapIntensity: 1.3, clearcoat: 0.3 });
  const band = new Mesh(bandGeometry(R_IN * 0.92, R_OUT * 0.92, WIDTH * 0.9), metal);
  const group = new Group();
  group.add(band);
  return { group, metal };
}

const lerp = (a, b, t) => a + (b - a) * t;

export function mountRing(host, options) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (e) {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 9);
  const env = studio(renderer);
  const ring = makeRing(env);
  // The ring is built round the Y axis; turned so that, unrotated, its hole faces the guest.
  const holder = new Group();
  // Tilt first, then turn round the upright axis: the ring turns like a jewel on a turntable, never edge-on.
  holder.rotation.order = "YXZ";
  ring.group.rotation.x = Math.PI / 2;
  holder.add(ring.group);
  const partner = makePartner(env);
  partner.group.rotation.set(0, Math.PI / 2, 0);
  holder.add(partner.group);
  scene.add(holder);

  let opts = { metal: "gold", stone: "diamond", engrave: "" };
  let engraveTex = null;
  function setOptions(next) {
    opts = { ...opts, ...(next || {}) };
    const m = METALS[opts.metal] || METALS.gold;
    ring.metal.color.setHex(m.color);
    partner.metal.color.setHex(m.color);
    ring.engraveMat.color.setHex(m.engrave);
    ring.head.visible = opts.stone !== "none";
    if (engraveTex) engraveTex.dispose();
    engraveTex = engravingTexture(opts.engrave);
    ring.engraveMat.alphaMap = engraveTex;
    ring.engraveMat.needsUpdate = true;
  }
  setOptions(options);

  let pose = { rx: -0.35, ry: 0, rz: 0, x: 0, y: 0.3, s: 1, spin: 0.25, link: 0 };
  let shown = { ...pose };
  let angle = 0, last = performance.now(), raf = 0, ready = false, alive = true, visible = true;

  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();

  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (!visible) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = 1 - Math.pow(0.0015, dt); // eases toward the pose the scroll asks for
    for (const key of Object.keys(pose)) shown[key] = lerp(shown[key], pose[key], k);
    angle += dt * shown.spin;
    // A pose that holds still (spin 0) also comes back to face the guest, whatever turn the ring had taken.
    if (pose.spin < 0.02) angle += (Math.round(angle / (Math.PI * 2)) * Math.PI * 2 - angle) * k;
    // Size and place are fractions of the shorter side of the frame, so the ring sits the same on a phone and a laptop.
    const halfH = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    // Sized by the width on a phone; on a wide screen by the height, a little smaller, so the words below keep their room.
    const unit = Math.min(halfH * camera.aspect, halfH * 0.6);
    holder.position.set(shown.x * unit, shown.y * halfH, 0);
    holder.scale.setScalar(shown.s * unit * 0.62);
    holder.rotation.set(shown.rx, shown.ry + angle, shown.rz);
    const l = Math.max(0, Math.min(1, shown.link));
    partner.group.visible = l > 0.01;
    partner.group.position.set(lerp(3.2, R_IN * 0.95, l), lerp(1.4, 0, l), 0);
    partner.group.rotation.set(lerp(-0.8, 0, l), Math.PI / 2, lerp(0.6, 0.25, l));
    renderer.render(scene, camera);
    if (!ready) { ready = true; if (options && typeof options.onReady === "function") options.onReady(); }
  }
  raf = requestAnimationFrame(frame);

  const onVis = () => { visible = !document.hidden; };
  document.addEventListener("visibilitychange", onVis);

  return {
    setOptions,
    setPose(p) { pose = { ...pose, ...p }; },
    resize,
    setVisible(v) { visible = v && !document.hidden; },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      if (engraveTex) engraveTex.dispose();
      renderer.dispose();
      env.dispose();
      canvas.remove();
    }
  };
}
