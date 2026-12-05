// Bundles The Ring's 3D ring (scripts/ring3d/ring3d.mjs) with the parts of three.js it uses into one small module,
// /vendor/ring3d.js, which template-widgets.js loads only on an invitation that shows the ring (data-ring3d).
import { build } from "esbuild";
import { readFileSync } from "node:fs";

const threeLicense = readFileSync(new URL("../node_modules/three/LICENSE", import.meta.url), "utf8").split("\n")[2] || "";
await build({
  entryPoints: [new URL("./ring3d/ring3d.mjs", import.meta.url).pathname],
  bundle: true,
  format: "esm",
  minify: true,
  target: "es2020",
  legalComments: "none",
  banner: { js: `/* The Ring 3D ring © 2026 InviteStudio. Includes three.js (MIT License, ${threeLicense.trim()}). */` },
  outfile: new URL("../vendor/ring3d.js", import.meta.url).pathname
});
console.log("Built vendor/ring3d.js");
