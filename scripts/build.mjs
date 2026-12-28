import { build } from "esbuild";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const root = "node_modules/@fontsource/";
const fusion = "fusion-pixel-12px-proportional-sc";
const [template, styles, bundle, license1, license2] = await Promise.all([
  readFile("src/template.html", "utf8"),
  readFile("src/style.css", "utf8"),
  build({
    entryPoints: ["src/app.js"],
    bundle: true,
    format: "iife",
    target: "es2022",
    minify: true,
    write: false,
  }),
  readFile(root + "silkscreen/LICENSE", "utf8"),
  readFile(root + fusion + "/LICENSE", "utf8"),
]);
const assets = {
  office: "art/office.png",
  team: "art/team.png",
  latin: root + "silkscreen/files/silkscreen-latin-700-normal.woff2",
  pixel: root + fusion + "/files/" + fusion + "-extra-400-normal.woff2",
};
let css = styles;
for (const [key, file] of Object.entries(assets)) {
  const type = file.endsWith("png") ? "image/png" : "font/woff2";
  css = css.replaceAll(
    "__" + key + "__",
    "data:" + type + ";base64," + (await readFile(file)).toString("base64"),
  );
}
const script = bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const hash = createHash("sha256").update(script).digest("base64");
const html = template
  .replace("__CSP__", hash)
  .replace("__STYLE__", () => css)
  .replace("__APP__", () => script)
  .replace("__LICENSES__", () =>
    [license1, license2].join("\n").replaceAll("--", "—"),
  );
await mkdir("dist/site", { recursive: true });
await writeFile("dist/site/index.html", html);
console.log("dist/site/index.html", Buffer.byteLength(html), "bytes");
