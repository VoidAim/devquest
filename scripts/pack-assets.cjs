// Optional maintainer step. The regular build uses the checked-in web assets.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const sharp = require("sharp");

async function pack() {
  process.chdir(path.join(__dirname, ".."));
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), "devquest-art-"));
  try {
    for (const id of ["office", "team"]) {
      // No cropping, resizing or change to the original sheets.
      await sharp("art/" + id + ".png")
        .avif({ quality: 65, effort: 6, chromaSubsampling: "4:4:4" })
        .toFile(path.join(temp, id + ".avif"));
    }
    const files = (await fs.readdir("src")).filter((s) =>
      /\.(?:js|css|html)$/.test(s),
    );
    const text = await Promise.all(
      files.map((s) => fs.readFile(path.join("src", s), "utf8")),
    );
    const ascii = Array.from({ length: 95 }, (_, i) =>
      String.fromCodePoint(i + 32),
    );
    const chars = [...new Set([...text.join(""), ...ascii])]
      .filter((c) => c.codePointAt(0) >= 32)
      .sort()
      .join("");
    const input = path.join(temp, "characters.txt");
    await fs.writeFile(input, chars);
    const name = "fusion-pixel-12px-proportional-sc";
    const dir = "node_modules/@fontsource/" + name;
    execFileSync(
      "pyftsubset",
      [
        dir + "/files/" + name + "-extra-400-normal.woff2",
        "--text-file=" + input,
        "--output-file=" + path.join(temp, "pixel.woff2"),
        "--flavor=woff2",
        "--no-recalc-timestamp",
        "--name-IDs=*",
        "--name-languages=*",
      ],
      { stdio: "inherit" },
    );
    await fs.copyFile(dir + "/LICENSE", path.join(temp, "OFL.txt"));
    await fs.mkdir("art/web", { recursive: true });
    for (const file of ["office.avif", "team.avif", "pixel.woff2", "OFL.txt"]) {
      await fs.copyFile(path.join(temp, file), path.join("art/web", file));
    }
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

pack().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
