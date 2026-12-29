import { build } from "esbuild";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const root = "node_modules/@fontsource/";
const fusion = "fusion-pixel-12px-proportional-sc";
// Git may check out CRLF while npm preserves LF in the same font license.
async function readText(file) {
  return (await readFile(file, "utf8")).replaceAll("\r\n", "\n");
}
const [template, styles, bundle, license1, license2] = await Promise.all([
  readText("src/template.html"),
  readText("src/style.css"),
  build({
    entryPoints: ["src/app.js"],
    bundle: true,
    format: "iife",
    target: "es2022",
    minify: true,
    write: false,
  }),
  readText(root + "silkscreen/LICENSE"),
  readText(root + fusion + "/LICENSE"),
]);
const assets = {
  office: "art/web/office.webp",
  team: "art/web/team.webp",
  latin: root + "silkscreen/files/silkscreen-latin-700-normal.woff2",
  pixel: "art/web/pixel.woff2",
};
if ((await readText("art/web/OFL.txt")) !== license2)
  throw Error("Check the bundled font and license. See CONTRIBUTING.md.");
let css = styles;
for (const [key, file] of Object.entries(assets)) {
  const type = file.endsWith(".webp") ? "image/webp" : "font/woff2";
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
if (Buffer.byteLength(html) >= 1024 * 1024)
  throw Error("Offline HTML exceeds the 1 MiB budget. See CONTRIBUTING.md.");
await mkdir("dist/site", { recursive: true });
await writeFile("dist/site/index.html", html);
console.log("dist/site/index.html", Buffer.byteLength(html), "bytes");
