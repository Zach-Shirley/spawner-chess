// Renders the scenes and any new pieces to art/out/*.png; art/pack.py turns those into the app's
// pictures. The twelve ordinary pieces came with the Foundry chess kit, already rendered.
// node art/render.mjs hero hero-tall icon [pawn-white ...]
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
import { openStudio } from "./browser.mjs";

mkdirSync("art/out", { recursive: true });
const server = await createServer({ server: { port: 4190, strictPort: true }, logLevel: "error" });
await server.listen();
const { page, close } = await openStudio({ width: 1280, height: 800 });
page.on("console", (m) => m.type() === "error" && console.error("studio:", m.text()));
page.on("pageerror", (e) => console.error("studio:", e.message));
const SCENES = {
  hero: [1920, { aspect: 16 / 9 }],
  "hero-tall": [1080, { aspect: 3 / 4, tall: true }],
  icon: [1024, { aspect: 1, icon: true }]
};
try {
  await page.goto("http://localhost:4190/art/studio.html");
  await page.waitForFunction(() => window.studio);
  for (const name of process.argv.slice(2)) {
    const [pixels, options] = SCENES[name] ?? [768, {}];
    const url = await page.evaluate(([n, p, o]) => window.studio.render(n, p, o), [SCENES[name] ? "hero" : name, pixels, options]);
    writeFileSync(`art/out/${name}.png`, Buffer.from(url.split(",")[1], "base64"));
    console.log("rendered", name);
  }
} finally {
  await close();
  await server.close();
}
