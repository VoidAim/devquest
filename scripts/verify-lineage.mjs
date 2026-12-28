/** Optional developer check. Executes only the two reviewed upstream releases
 * and the pinned pre-release of LoopQuench, from local git object databases.
 * Never accepts patches, URLs, or player data. */
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { guarding, importing, shipping } from "../src/cases.js";
const tmp = await mkdtemp(join(tmpdir(), "devquest-trusted-"));
const shop = "42c203439c64238229181f6816721cdbdd792f9e";
const before = "14f888bb94869ba230e79c46481bb52ab6915ff3";
const after = "0b1af2d8840932563f5348eb753d560c5bbca6fa";
function archive(project, sha) {
  const data = execFileSync(
    "git",
    ["-C", "../" + project, "archive", "--prefix=" + sha + "/", sha],
    { maxBuffer: 4 * 1024 * 1024 },
  );
  execFileSync("tar", ["-xf", "-", "-C", tmp], { input: data });
  return join(tmp, sha);
}
function history(end) {
  const input = { file_path: "demo.txt" };
  const row = (type, part) =>
    JSON.stringify({
      type,
      sessionId: "s",
      message: { role: type, content: [part] },
    });
  const begin = (id, name = "Read") =>
    row("assistant", { type: "tool_use", id, name, input });
  const finish = (id) =>
    row("user", {
      type: "tool_result",
      tool_use_id: id,
      content: id === "w" ? "done" : "unchanged",
    });
  const lines = [
    begin("w", "Write"),
    ...["1", "2", "3"].flatMap((id) => [begin(id), finish(id)]),
    begin("4"),
  ];
  lines.splice(1 + 2 * end, 0, finish("w"));
  return [
    {
      tool_name: "Read",
      session_id: "s",
      hook_event_name: "PreToolUse",
      tool_use_id: "4",
      tool_input: input,
    },
    lines.join("\n") + "\n",
  ];
}
try {
  const dir = archive("greenflip", shop);
  execFileSync(
    "python3",
    ["-m", "greenflip", "demo", "--out", join(tmp, "output")],
    { cwd: dir },
  );
  const text = await readFile(join(tmp, "output", "report.md"), "utf8");
  assert.match(text, /test_free_shipping · pass \/ pass \/ fail \/ pass/);
  assert.match(text, /test_last_item · missing \/ fail \/ missing \/ pass/);
  assert.equal(shipping(50).fee, 6);
  assert.equal(shipping(51).fee, 0);
  assert.equal(shipping(50, 1).stock, true);
  console.log("Greenflip", shop, "PASS shipping and inventory test matrices");
  for (const sha of [before, after]) {
    const root = archive("loopquench", sha);
    const api = await import(pathToFileURL(join(root, "src/index.js")).href);
    const fixed = sha === after;
    for (const depth of [49, 50, 51]) {
      let stage = "校验拒绝";
      try {
        const trace = api.parseTrace(
          JSON.stringify({
            type: "tool",
            tool: "Read",
            input: Array.from({ length: depth }).reduce((x) => [x], "ok"),
            output: "same",
          }),
        );
        stage = "分析失败";
        api.analyze(trace);
        stage = "成功";
      } catch (e) {
        assert.match(e.message, /nested too deeply/);
      }
      assert.equal(importing(depth, fixed ? 2 : -1).stage, stage);
      console.log(sha.slice(0, 7), depth, stage);
    }
    for (const end of [0, 1, 2, 3]) {
      const deny =
        api.preflight(...history(end))?.hookSpecificOutput
          ?.permissionDecision === "deny";
      assert.equal(deny, guarding(end, fixed ? 0 : -1));
      console.log(
        sha.slice(0, 7),
        "write after",
        end,
        "reads",
        deny ? "deny" : "no decision",
      );
    }
  }
} finally {
  await rm(tmp, { recursive: true, force: true });
}
