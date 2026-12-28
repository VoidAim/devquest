import { icon } from "./icons.js";
export const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const avatar = (n) =>
  `<span class="portrait face${n}" aria-hidden="true"></span>`;
export const btn = (act, text, cls = "", attr = "") =>
  `<button type="button" data-act="${act}" class="${cls}" ${attr}>${text}</button>`;
export const tool = (act, name, title) =>
  btn(
    act,
    icon(name, 21),
    "iconButton",
    `aria-label="${title}" title="${title}"`,
  );
export const link = (url, label) =>
  `<a href="${esc(url)}" target="_blank" rel="noreferrer noopener">${esc(label)} ${icon("ext", 14)}</a>`;
export const code = (input) =>
  `<pre class="snippet" dir="ltr">${input
    .split("\n")
    .map(
      (r) =>
        `<span class="${r.startsWith("+ ") ? "green" : r.startsWith("- ") ? "red" : ""}">${esc(r)}</span>`,
    )
    .join("\n")}</pre>`;
export const today = (id) => String(id + 1).padStart(2, "0");
