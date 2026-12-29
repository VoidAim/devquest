import { reasoning } from "./questions.js";
// Only the two GitHub REST endpoints below can be reached from this module.
// Treat imported text exclusively as data, including file names and commit titles.
const MAX = 512 * 1024;
const LARGE = "变更超过 512 KiB，请选较小的提交或导入单个文件的补丁。";
const INVALID = "GitHub 返回的内容不完整，换一条提交或导入本地补丁。";
const TRUNCATED = "补丁格式不完整，请保留原始文件头和完整的 @@ 区块。";

function address(value, commit) {
  const match =
    typeof value === "string" &&
    value
      .trim()
      .match(
        /^https:\/\/github\.com\/([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9_.-]{1,104})(?:\/commit\/([a-f0-9]{40}))?\/?$/i,
      );
  const repo = match && match[2].replace(/\.git$/i, "");
  if (
    !match ||
    !repo ||
    /^\.+$/.test(repo) ||
    repo.length > 100 ||
    !!match[3] !== commit
  )
    throw Error(
      commit
        ? "请使用 GitHub 的完整提交链接。"
        : "请输入公开仓库地址，如 https://github.com/VoidAim/loopquench。",
    );
  return { path: match[1] + "/" + repo, sha: match[3] };
}

async function download(path, accept, signal) {
  const deadline = AbortSignal.timeout(20000);
  try {
    const response = await fetch("https://api.github.com/repos/" + path, {
      method: "GET",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      headers: { Accept: accept },
      signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    });
    if (
      response.status !== 200 ||
      Number(response.headers.get("content-length")) > MAX
    ) {
      await response.body?.cancel();
      switch (response.status) {
        case 403:
        case 429:
          throw Error(
            "GitHub 访问受限或请求过多，请稍后重试，或导入本地补丁。",
          );
        case 404:
          throw Error("找不到仓库或提交，请检查地址。仅支持公开仓库。");
        case 409:
          throw Error("仓库还没有可读取的提交。");
        case 200:
          throw Error(LARGE);
        default:
          throw Error(
            "GitHub 请求失败（" +
              response.status +
              "），请稍后重试或导入本地补丁。",
          );
      }
    }
    if (!response.body) throw Error(INVALID);
    // Content-Length may be absent or describe compressed data.
    const reader = response.body.getReader(),
      decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0,
      body = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX) throw Error(LARGE);
        body += decoder.decode(value, { stream: true });
      }
      body += decoder.decode();
    } finally {
      await reader.cancel().catch(() => {});
    }
    if (!body.trim()) throw Error(INVALID);
    return body;
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (deadline.aborted)
      throw Error("GitHub 请求超时，请稍后重试或导入本地补丁。");
    if (error instanceof TypeError)
      throw Error("无法读取 GitHub 数据，请检查网络或导入 UTF-8 本地补丁。");
    throw error;
  }
}

export async function listCommits(url, { signal } = {}) {
  const { path } = address(url, false);
  const body = await download(
    path + "/commits?per_page=10",
    "application/vnd.github+json",
    signal,
  );
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw Error(INVALID);
  }
  if (!Array.isArray(data)) throw Error(INVALID);
  if (!data.length) throw Error("仓库还没有可读取的提交。");
  return data.slice(0, 10).map((row) => {
    const title = row?.commit?.message;
    const id = row?.sha;
    if (
      typeof title !== "string" ||
      typeof id !== "string" ||
      !/^[a-f0-9]{40}$/i.test(id)
    )
      throw Error(INVALID);
    return {
      id,
      title:
        title
          .trim()
          .split(/[\r\n]/)[0]
          .slice(0, 120) || "无标题提交",
      url: "https://github.com/" + path + "/commit/" + id,
    };
  });
}

export async function commitDiff(url, { signal } = {}) {
  const { path, sha } = address(url, true);
  const body = await download(
    path + "/commits/" + sha,
    "application/vnd.github.diff",
    signal,
  );
  if (!body.startsWith("diff --git ")) throw Error(INVALID);
  return body;
}

const code =
  /\.(?:[cm]?[jt]sx?|vue|svelte|html?|css|py|go|rs|rb|java|cs|scala|dart|php|c|cpp|h|hpp|swift|kt|lua|sh|sql)$/i;
const skip =
  /(^|\/)(?:vendor|dist|node_modules|build|generated|coverage|yarn\.lock|(?:package-lock|npm-shrinkwrap|composer\.lock)\.json|pnpm-lock\.ya?ml|go\.sum)(?:\/|$)|\.(?:lock|generated|gen|map|min|bundle)(?:\.|$)/i;

function parseHunk(lines, i, file, offer) {
  const header = lines[i++].match(
    /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: .*)?$/,
  );
  if (!header) throw Error(TRUNCATED);
  const [start, oldTotal, lineStart, newTotal] = header
    .slice(1)
    .map((n) => (n === undefined ? 1 : Number(n)));
  if (
    ![start, oldTotal, lineStart, newTotal].every(Number.isSafeInteger) ||
    (oldTotal && !start) ||
    (newTotal && !lineStart) ||
    lineStart + newTotal > Number.MAX_SAFE_INTEGER
  )
    throw Error(TRUNCATED);
  let old = oldTotal,
    fresh = newTotal,
    pos = lineStart;
  let removed = [],
    added = [],
    context = [],
    at = pos;
  function flush() {
    if (!removed.length && !added.length) return;
    if (file && added.length) {
      let pair,
        modeled = false;
      if (
        removed.length &&
        removed.length <= 8 &&
        added.length <= 8 &&
        [...removed, ...added].every((s) => s.length <= 160)
      ) {
        const before = removed.join("\n"),
          after = added.join("\n");
        if (before.trim() && after.trim() && before.trim() !== after.trim()) {
          pair = {
            file,
            before,
            after,
            context: context.join("\n"),
            line: at,
          };
          const question = reasoning(pair);
          modeled = !!question;
          if (question) offer(pair, question);
        }
      }
      // A new standalone branch can be tested even in a larger insertion.
      // Do not invent a pairing between unrelated old and new lines.
      if (!modeled && !(removed.length === 1 && added.length === 1)) {
        for (let j = 0; j < added.length; j++) {
          const after = added[j];
          if (after.length > 160 || !/^\s*(?:if|elif)\b/.test(after)) continue;
          const card = { file, before: "", after, context: "", line: at + j };
          const question = reasoning(card);
          if (question) {
            offer(card, question);
            modeled = true;
          }
        }
      }
      if (pair && !modeled) offer(pair);
    }
    removed = [];
    added = [];
    context = [];
  }
  while (old || fresh) {
    const row = lines[i++];
    if (row === undefined) throw Error(TRUNCATED);
    const text = row.slice(1);
    switch (row[0]) {
      case " ":
        flush();
        old--;
        fresh--;
        pos++;
        if (text.length <= 160) context = context.slice(-1).concat(text);
        else context = [];
        break;
      case "-":
        if (added.length) throw Error(TRUNCATED);
        if (!removed.length) at = pos;
        removed.push(text);
        old--;
        break;
      case "+":
        if (!added.length && !removed.length) at = pos;
        added.push(text);
        fresh--;
        pos++;
        break;
      default:
        throw Error(TRUNCATED);
    }
    if (old < 0 || fresh < 0) throw Error(TRUNCATED);
    if (lines[i] === "\\ No newline at end of file") i++;
  }
  flush();
  return i;
}

// Git's core.quotePath encodes non-ASCII UTF-8 bytes using octal.
// Decode only that narrow form, and only for display. No path is ever opened.
function displayName(raw) {
  if (raw.length > 3200) return "";
  if (raw.startsWith('"')) {
    if (!/^"(?:[ -!#-\[\]-~]|\\[0-3][0-7]{2})+"$/.test(raw)) return "";
    const bytes = [];
    for (let i = 1; i < raw.length - 1; i++) {
      if (raw[i] === "\\") {
        bytes.push(parseInt(raw.slice(i + 1, i + 4), 8));
        i += 3;
      } else bytes.push(raw.charCodeAt(i));
    }
    try {
      raw = new TextDecoder("utf-8", { fatal: true }).decode(
        new Uint8Array(bytes),
      );
    } catch {
      return "";
    }
  }
  if (/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(raw)) return "";
  return raw.replace(/^b\//, "");
}

function priority(card, question) {
  if (question) {
    if (question.kind === "guard") return 3;
    if (question.kind === "logic") return 4;
    return 5;
  }
  // Match metadata fields, not identifiers like conversion_rate or inversion.
  if (
    /https?:\/\/|\b(?:[a-f0-9]{40}|v?\d+\.\d+\.\d+)\b/i.test(card.after) ||
    /^\s*(?:-\s+)?["']?(?:(?:version|__version__)["']?\s*(?::|=(?!=))|(?:uses|rev)["']?\s*:)/im.test(
      card.after,
    )
  )
    return 0;
  return code.test(card.file) ? 2 : 1;
}

export function makeDrill(diff) {
  if (typeof diff !== "string" || diff.includes("\0"))
    throw Error("请使用 UTF-8 纯文本补丁。");
  if (diff.length > MAX || new TextEncoder().encode(diff).byteLength > MAX)
    throw Error(LARGE);
  const lines = diff.split(/\r?\n/);
  // A 512 KiB patch can contain tens of thousands of tiny conditions. Keep at
  // most three candidates per priority, while still validating every hunk.
  const buckets = Array.from({ length: 6 }, () => []);
  const seen = new Set();
  function offer(card, question) {
    const rank = priority(card, question);
    if (buckets[rank].length === 3) return;
    if (question) {
      // Repeating the same truth table for a different name adds no practice.
      const key = JSON.stringify([
        question.kind,
        question.kind === "guard" ? null : question.prompt,
        question.choices,
      ]);
      if (seen.has(key)) return;
      seen.add(key);
    }
    buckets[rank].push(card);
  }
  let file = null;
  for (let i = 0; i < lines.length; ) {
    const row = lines[i];
    if (row.startsWith("diff --git ")) file = null;
    if (row.startsWith("--- ") && lines[i + 1]?.startsWith("+++ ")) {
      const name = displayName(lines[i + 1].slice(4).split("\t")[0]);
      file =
        !name ||
        name === "/dev/null" ||
        name.startsWith('"') ||
        name.length > 260 ||
        skip.test(name)
          ? ""
          : name;
      i += 2;
    } else if (row.startsWith("@@")) {
      if (file === null) throw Error(TRUNCATED);
      i = parseHunk(lines, i, file, offer);
    } else {
      if (file !== null && /^[ +\-]/.test(row) && row !== "-- ")
        throw Error(TRUNCATED);
      i++;
    }
  }
  const cards = buckets.slice(1).reverse().flat();
  if (cards.length) return cards.slice(0, 3);
  if (buckets[0].length) return buckets[0].slice(0, 1);
  throw Error(
    "没有找到可练习的短替换或条件。请换一条含代码改动的提交，或试试离线训练。",
  );
}
