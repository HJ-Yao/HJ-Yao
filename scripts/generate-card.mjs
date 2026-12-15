import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const assetDirectory = fileURLToPath(new URL("../assets/", import.meta.url));
const frameCount = 32;
const duration = 3.2;
const columns = 54;
const rows = 31;
const glyphs = "01<>[]{}+/:-";
const samples = [];

// Original parametric manta, adapted from the owner's portfolio scene.
for (const side of [-1, 1]) {
  for (let span = 1; span <= 65; span++) {
    for (let chord = 0; chord <= 24; chord++) {
      samples.push({ kind: "wing", u: span / 66, v: chord / 24, side });
    }
  }
  for (let length = 0; length < 20; length++) {
    for (let rim = 0; rim < 5; rim++) {
      samples.push({ kind: "horn", u: length / 19, v: rim / 4, side });
    }
  }
}
for (let length = 0; length <= 32; length++) {
  for (let angle = 0; angle < 24; angle++) {
    samples.push({
      kind: "body",
      u: length / 32,
      v: (angle / 24) * Math.PI * 2,
    });
  }
}
for (let length = 0; length < 85; length++) {
  for (let rim = 0; rim < 4; rim++) {
    samples.push({ kind: "tail", u: length / 84, v: rim / 3 });
  }
}

function surface({ kind, u, v, side }, phase) {
  if (kind === "wing") {
    const chord = Math.pow(1 - u, 0.62);
    return [
      side * u * 2.45,
      Math.sin(phase - u * 2.4) * 0.65 * Math.pow(u, 1.25) +
        Math.sin(v * Math.PI) * 0.13 * (1 - u),
      -0.75 * chord + v * 1.65 * chord + u * 0.08,
    ];
  }
  if (kind === "body") {
    const radius = Math.sin(u * Math.PI);
    return [
      Math.cos(v) * radius * 0.38,
      Math.sin(v) * radius * 0.22,
      -0.8 + u * 1.9,
    ];
  }
  if (kind === "tail") {
    return [
      Math.sin(u * 7 - phase * 2) * 0.19 * u + (v - 0.5) * 0.06 * (1 - u),
      Math.sin(u * 5 - phase * 2) * 0.17 * u,
      0.9 + u * 1.85,
    ];
  }
  return [
    side * (0.2 + u * 0.15 + Math.sin(v * Math.PI) * 0.06),
    Math.sin(u * Math.PI) * 0.16,
    -0.64 - u * 0.48,
  ];
}

function rasterFrame(frame) {
  const phase = (frame / frameCount) * Math.PI * 2;
  const pitch = 1.02 + Math.sin(phase) * 0.12;
  const yaw = -0.15 + Math.cos(phase) * 0.18;
  const roll = -0.2 + Math.sin(phase) * 0.09;
  const depthBuffer = new Float32Array(columns * rows).fill(-Infinity);
  const characters = Array(columns * rows).fill(" ");
  samples.forEach((sample, index) => {
    const [x, y, z] = surface(sample, phase);
    const rx = x * Math.cos(yaw) - z * Math.sin(yaw);
    const rz = x * Math.sin(yaw) + z * Math.cos(yaw);
    const ry = y * Math.cos(pitch) + rz * Math.sin(pitch);
    const depth = -y * Math.sin(pitch) + rz * Math.cos(pitch);
    const perspective = 6 / (6 - depth);
    const px =
      26 + (rx * Math.cos(roll) - ry * Math.sin(roll)) * 8.5 * perspective;
    const py =
      11 + (rx * Math.sin(roll) + ry * Math.cos(roll)) * 5.3 * perspective;
    const col = Math.round(px),
      row = Math.round(py);
    if (col < 0 || col >= columns || row < 0 || row >= rows) return;
    const cell = row * columns + col;
    if (depth <= depthBuffer[cell]) return;
    depthBuffer[cell] = depth;
    const shade = sample.kind === "wing" ? Math.sin(sample.v * Math.PI) : 0.7;
    characters[cell] =
      shade < 0.23
        ? ":"
        : glyphs[
            (index * 17 + Math.round(Math.sin(phase) * 3) + glyphs.length) %
              glyphs.length
          ];
  });
  return Array.from({ length: rows }, (_, row) =>
    characters
      .slice(row * columns, (row + 1) * columns)
      .join("")
      .trimEnd(),
  );
}
const frames = Array.from({ length: frameCount }, (_, frame) =>
  rasterFrame(frame),
);
const xml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const themes = {
  light: {
    bg: "#faf9f6",
    bar: "#f0eeea",
    line: "#d7d4d0",
    text: "#20212a",
    muted: "#62636e",
    accent: "#7054a9",
    fish: "#655084",
  },
  dark: {
    bg: "#101113",
    bar: "#191a1e",
    line: "#34343e",
    text: "#f4f3ee",
    muted: "#b2b3bd",
    accent: "#c2b4f5",
    fish: "#b4a0e0",
  },
};

function makeCard(themeName, mobile, still = false) {
  const color = themes[themeName];
  const width = mobile ? 480 : 840;
  const height = mobile ? 306 : 280;
  const fishX = mobile ? 246 : 515,
    fishY = mobile ? 88 : 54;
  const fishScale = mobile ? 0.62 : 0.85;
  const schedule = (still ? [frames[0]] : frames)
    .map((lines, frame) => {
      const delay =
        frame === 0 ? 0 : -(duration - (duration * frame) / frameCount);
      const spans = lines
        .map((line, index) =>
          line ? `<tspan x="0" y="${index * 8}">${xml(line)}</tspan>` : "",
        )
        .join("");
      return `<g class="manta-frame frame-${frame}" style="animation-delay:${delay.toFixed(3)}s"><text xml:space="preserve" font-size="8" fill="${color.fish}">${spans}</text></g>`;
    })
    .join("\n");
  const type = `font-family="ui-monospace, 'Cascadia Code', 'SFMono-Regular', Consolas, monospace"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title description">
<title id="title">Hongjie Yao — Full-stack Engineer and AI Agent Developer</title>
<desc id="description">A terminal-style personal card with an animated ASCII manta. Visit yhjyhj.cn for projects and experience.</desc>
<style>${
    still
      ? ".frame-0{opacity:1}"
      : `
.manta-frame{opacity:0;animation:manta-frame ${duration}s steps(1,end) infinite}.frame-0{opacity:1}
@keyframes manta-frame{0%,3.124%{opacity:1}3.125%,100%{opacity:0}}
@media(prefers-reduced-motion:reduce){.manta-frame{animation:none;opacity:0}.frame-0{opacity:1}}
`
  }</style>
<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="14" fill="${color.bg}" stroke="${color.line}"/>
<path d="M14 .5H${width - 14}Q${width - 0.5} .5 ${width - 0.5} 14V40H.5V14Q.5 .5 14 .5Z" fill="${color.bar}"/>
<path d="M1 40H${width - 1}" stroke="${color.line}"/>
<g fill="${color.muted}" opacity=".5"><circle cx="20" cy="20" r="3.5"/><circle cx="34" cy="20" r="3.5"/><circle cx="48" cy="20" r="3.5"/></g>
<g ${type}>
<text x="${mobile ? 76 : 84}" y="25" font-size="13" fill="${color.muted}">hongjie@github: ~</text>
<text x="${mobile ? 24 : 32}" y="${mobile ? 78 : 80}" font-size="14" fill="${color.accent}">$ whoami</text>
<text x="${mobile ? 24 : 32}" y="${mobile ? 119 : 125}" font-size="${mobile ? 32 : 38}" font-weight="650" letter-spacing="-1" fill="${color.text}">Hongjie Yao</text>
${mobile ? `<text x="24" y="153" font-size="17" fill="${color.text}">Full-stack Engineer</text><text x="24" y="180" font-size="17" fill="${color.text}">AI Agent Developer</text><text x="24" y="215" font-size="14" fill="${color.muted}">Java / Python</text>` : `<text x="32" y="164" font-size="20" fill="${color.text}">Full-stack Engineer</text><text x="32" y="192" font-size="20" fill="${color.text}">AI Agent Developer</text><text x="32" y="224" font-size="14" fill="${color.muted}">Java / Python / Vue / React</text>`}
<g transform="translate(${fishX} ${fishY}) scale(${fishScale})">${schedule}</g>
<path d="M${mobile ? 24 : 32} ${height - 44}H${width - (mobile ? 24 : 32)}" stroke="${color.line}"/>
<text x="${mobile ? 24 : 32}" y="${height - 19}" font-size="${mobile ? 16 : 14}" fill="${color.accent}">$ open yhjyhj.cn</text>
<path d="M${width - 40} ${height - 28}h9v9m0-9-11 11" fill="none" stroke="${color.accent}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</g>
</svg>
`;
}

await mkdir(assetDirectory, { recursive: true });
for (const theme of ["light", "dark"]) {
  for (const mobile of [false, true]) {
    for (const still of [false, true]) {
      const name = `terminal-${mobile ? "mobile-" : ""}${theme}${still ? "-static" : ""}.svg`;
      const content = makeCard(theme, mobile, still);
      await writeFile(new URL(`../assets/${name}`, import.meta.url), content);
      console.log(`${name}: ${Buffer.byteLength(content)} bytes`);
    }
  }
}
