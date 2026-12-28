// Small stroke glyphs for actions, chunky grid sprites for earned objects.
const paths = {
  back: "M20 12H4m7-7-7 7 7 7",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  next: "m9 5 7 7-7 7",
  home: "M3 4h18v13H3zM8 21h8m-4-4v4M7 9l2 2-2 2m5 0h4",
  book: "M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 16c0-1.2 1-2 2-2h14M8 7h7M8 11h4",
  repo: "M6 3a3 3 0 1 0 .01 0M6 9v7m0 0a3 3 0 1 0 .01 0M18 3a3 3 0 1 0 .01 0M18 9v1q0 3-3 3h-5q-4 0-4 4",
  volume: "M4 9h4l5-5v16l-5-5H4zM16 8q4 4 0 8m3-11q7 7 0 14",
  muted: "M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6",
  gear: "M10 2h4l.7 2.8 2.1 1.1L19.5 5l2 3.4-2 2v3.2l2 2-2 3.4-2.7-.9-2.1 1.1L14 22h-4l-.7-2.8-2.1-1.1-2.7.9-2-3.4 2-2v-3.2l-2-2 2-3.4 2.7.9 2.1-1.1z M12 8.5a3.5 3.5 0 1 0 .01 0",
  close: "M5 5l14 14M5 19 19 5",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  check: "m4 12 5 5 11-11",
  clock: "M12 3a9 9 0 1 0 .01 0M12 7v5l3 2",
  chat: "M3 4h18v13H10l-6 4v-4H3zM7 9h10M7 13h6",
  rain: "M6 14a4 4 0 0 1-1-8 6 6 0 0 1 11-1 5 5 0 1 1 2 9H6Zm1 3-1 3m6-3-1 4m6-4-1 3",
  again: "M3 5v6h6M3 11a9 9 0 1 1 3 8",
  ext: "M12 5H4v15h15v-8M14 3h7v7M21 3 11 13",
  run: "M6 4v16l14-8z",
  folder: "M3 5h7l2 3h9v12H3z",
  save: "M5 3h12l4 4v14H3V3z M8 3v6h8V3m0 18v-7H8v7",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18",
  star: "m12 2 3 7 7 .4-5.5 5L18 22l-6-4-6 4 1.5-7.6-5.5-5L9 9z",
};
export function icon(name, size = 18) {
  return (
    '<svg class="glyph" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}
const sprites = {
  coin: [
    "#f89e31",
    "#ffdc61",
    "#fff9ba",
    "M5 1h6v1h2v2h2v8h-2v2h-2v1H5v-1H3v-2H1V4h2V2h2z",
    "M5 2h6v2h2v7h-2v2H5v-2H3V4h2z",
    "M6 3h4v2H6zM4 5h2v4H4zM8 7h2v4H8z",
  ],
  stars: [
    "#dc713e",
    "#ffd057",
    "#fff9c2",
    "M7 1h2v3h2v1h4v3h-2v2h-2v1h2v4h-3v-2H6v2H3v-4h2v-1H3V8H1V5h4V4h2z",
    "M7 2h2v3h2v1h3v1h-2v2h-2v2h1v2l-3-2-3 2v-2h1V9H4V7H2V6h4V5h1z",
    "M6 6h2v2H5V7h1z",
  ],
  box: [
    "#bc6936",
    "#ffa94a",
    "#ffe3a1",
    "M1 5h14v8h-2v1H3v-1H1z",
    "M3 2h10v1h1v2H2V3h1zM2 6h12v6H2z",
    "M6 2h3v3H6zM6 6h3v3H6zM10 10h3v1h-3z",
  ],
  disk: [
    "#765ecb",
    "#ac91f1",
    "#e3e0ff",
    "M1 1h12v2h2v12H1z",
    "M2 1h10v2h2v10H2z",
    "M4 1h7v5H4zM4 9h8v5H4z",
  ],
  chip: [
    "#277395",
    "#43c9d6",
    "#a2f8ea",
    "M1 4h14v2H1zM1 8h14v2H1zM1 12h14v1H1zM4 1h2v14H4zM10 1h2v14h-2z",
    "M3 3h10v10H3z",
    "M5 5h6v6H5z",
  ],
  bot: [
    "#5589b7",
    "#72d7ed",
    "#fbd563",
    "M1 6h14v5H1zM4 12h8v3H4z",
    "M2 4h12v8H2zM7 1h2v3H7z",
    "M6 0h4v2H6zM4 7h2v3H4zM10 7h2v3h-2z",
  ],
  cup: [
    "#c06130",
    "#ffbb36",
    "#fff093",
    "M1 3h14v5H1zM4 2h8v9H4zM6 11h4v3H6zM3 14h10v2H3z",
    "M2 4h12v3H2zM4 2h8v7h-2v2H6V9H4zM5 13h6v1H5z",
    "M5 3h2v4H5zM2 1h12v2H2z",
  ],
  logo: [
    "#f19c39",
    "#ffd55f",
    "#172036",
    "M0 2h16v11H0zM5 13h6v2H5z",
    "M1 1h14v1h1v9H0V2h1zM3 14h10v1H3z",
    "M2 3h12v7H2z",
  ],
};
export function sprite(key, width = 28) {
  const a = sprites[key];
  return (
    '<svg class="sprite" width="' +
    width +
    '" height="' +
    width +
    '" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">' +
    a
      .slice(3)
      .map((d, i) => '<path fill="' + a[i] + '" d="' + d + '"/>')
      .join("") +
    (key === "logo"
      ? '<path d="M4 4h1v1h1v1h1v1H6v1H5v1H4V8h1V7h1V6H5V5H4zM8 8h4v1H8z" fill="#ffe07a"/>'
      : key === "disk"
        ? '<path d="M8 1h2v4H8zM5 11h6v1H5z" fill="#524486"/>'
        : key === "chip"
          ? '<path d="M6 6h4v4H6z" fill="#226480"/>'
          : "") +
    "</svg>"
  );
}
