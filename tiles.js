// 牌の絵柄（SVGスプライト）。各牌は viewBox 0 0 30 40 の <symbol id="t{ID}">
const BLUE = '#1f4f9e';
const RED = '#c42d24';
const GREEN = '#17794a';
const INK = '#1b1b1b';
const KANJI_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const FONT = 'font-family="Hiragino Mincho ProN,Yu Mincho,Noto Serif JP,Noto Serif CJK JP,serif" font-weight="700" text-anchor="middle"';

const dot = (x, y, r, c) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${(r * 0.38).toFixed(2)}"/>` +
  `<circle cx="${x}" cy="${y}" r="${(r * 0.32).toFixed(2)}" fill="${c}"/>`;

const stick = (x, y, c, h = 10) =>
  `<rect x="${x - 1.7}" y="${y - h / 2}" width="3.4" height="${h}" rx="1.6" fill="${c}"/>` +
  `<rect x="${x - 1.9}" y="${y - 0.5}" width="3.8" height="1" fill="#fbf8ef" opacity=".8"/>`;

const PIN = [
  () => `${dot(15, 20, 10, RED)}<circle cx="15" cy="20" r="6.2" fill="none" stroke="${BLUE}" stroke-width="1.4"/>`,
  () => dot(15, 11, 6.5, BLUE) + dot(15, 29, 6.5, GREEN),
  () => dot(8, 9, 5.2, BLUE) + dot(15, 20, 5.2, RED) + dot(22, 31, 5.2, GREEN),
  () => dot(9, 11, 5.5, BLUE) + dot(21, 11, 5.5, GREEN) + dot(9, 29, 5.5, GREEN) + dot(21, 29, 5.5, BLUE),
  () => dot(8, 9, 5, BLUE) + dot(22, 9, 5, GREEN) + dot(15, 20, 5, RED) + dot(8, 31, 5, GREEN) + dot(22, 31, 5, BLUE),
  () => [8, 20, 32].flatMap((y) => [9.5, 20.5].map((x) => dot(x, y, 5, y === 8 ? GREEN : RED))).join(''),
  () => [[7, 6], [15, 10], [23, 14]].map(([x, y]) => dot(x, y, 3.8, GREEN)).join('') +
    [[10, 24], [20, 24], [10, 33.5], [20, 33.5]].map(([x, y]) => dot(x, y, 4.2, RED)).join(''),
  () => [6.5, 15.5, 24.5, 33.5].flatMap((y) => [9.5, 20.5].map((x) => dot(x, y, 4.2, BLUE))).join(''),
  () => [[8, BLUE], [20, RED], [32, GREEN]].flatMap(([y, c]) => [7, 15, 23].map((x) => dot(x, y, 4, c))).join(''),
];

const SOU = [
  () => `<rect x="12.5" y="6" width="5" height="28" rx="2.5" fill="${GREEN}"/>` +
    `<circle cx="15" cy="9" r="4.2" fill="${RED}"/><rect x="11" y="19" width="8" height="1.4" fill="#fbf8ef"/>`,
  () => stick(15, 11, GREEN, 11) + stick(15, 29, GREEN, 11),
  () => stick(15, 11, GREEN, 11) + stick(9, 29, GREEN, 11) + stick(21, 29, GREEN, 11),
  () => [11, 29].flatMap((y) => [10, 20].map((x) => stick(x, y, GREEN, 11))).join(''),
  () => [[8, 9], [22, 9], [8, 31], [22, 31]].map(([x, y]) => stick(x, y, GREEN, 11)).join('') + stick(15, 20, RED, 11),
  () => [11, 29].flatMap((y) => [8, 15, 22].map((x) => stick(x, y, GREEN, 11))).join(''),
  () => stick(15, 7, RED, 9) + [20, 32].flatMap((y) => [8, 15, 22].map((x) => stick(x, y, GREEN, 9))).join(''),
  () => [11, 29].flatMap((y) => [6, 12, 18, 24].map((x) => stick(x, y, GREEN, 11))).join(''),
  () => [7.5, 20, 32.5].flatMap((y) => [8, 15, 22].map((x) => stick(x, y, x === 15 ? RED : GREEN, 9))).join(''),
];

const man = (n) =>
  `<text x="15" y="18" font-size="14" fill="${INK}" ${FONT}>${KANJI_NUM[n]}</text>` +
  `<text x="15" y="36" font-size="15" fill="${RED}" ${FONT}>萬</text>`;

const honor = (i) => {
  if (i === 4) return `<rect x="6" y="7" width="18" height="26" rx="2" fill="none" stroke="${BLUE}" stroke-width="1.6"/>`;
  const ch = ['東', '南', '西', '北', '', '發', '中'][i];
  const color = i === 5 ? GREEN : i === 6 ? RED : INK;
  return `<text x="15" y="28" font-size="21" fill="${color}" ${FONT}>${ch}</text>`;
};

function face(id) {
  if (id < 9) return man(id);
  if (id < 18) return PIN[id - 9]();
  if (id < 27) return SOU[id - 18]();
  return honor(id - 27);
}

/** 34種の牌シンボルを含む非表示SVG */
export function spriteSVG() {
  const symbols = Array.from({ length: 34 }, (_, id) =>
    `<symbol id="t${id}" viewBox="0 0 30 40">${face(id)}</symbol>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">${symbols}</svg>`;
}

/** 牌1枚の表示用SVG */
export const tileSVG = (id) => `<svg viewBox="0 0 30 40" aria-hidden="true"><use href="#t${id}"/></svg>`;
