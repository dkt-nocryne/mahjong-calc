import { UMA_PRESETS, ROUNDING, calcRanking, fillMissing } from './logic.js';
import {
  evaluateHand, usedCounts, handSize, meldTiles, tileName, WINDS,
} from './hand.js';
import { spriteSVG, tileSVG } from './tiles.js';

const KEY = 'mjcalc.v1';
const SEATS = ['東家', '南家', '西家', '北家'];
const DEFAULTS = {
  tab: 'score', tsumo: false, seatWind: 1, roundWind: 0, hand: [], melds: [], mode: 'hand',
  riichi: 0, ippatsu: false, rinshan: false, chankan: false, haitei: false, tenhou: false,
  dora: 0, honba: 0, kiriage: false, dyakuman: true,
  names: ['', '', '', ''], pts: ['', '', '', ''], neg: [false, false, false, false],
  start: 25000, ret: 30000, uma: '10-20', rounding: 'none',
};

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('ja-JP');
let state;

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 保存不可の環境では無視 */ }
}

/* ---------- 点数計算（手牌入力） ---------- */
const MODES = {
  hand: { need: 1, hint: 'タップした牌を手牌に追加。最後に選んだ牌が和了牌' },
  pon: { need: 3, hint: 'ポンする牌をタップ' },
  chi: { need: 1, hint: 'チーする順子の一番小さい牌をタップ（例: 345なら3）' },
  minkan: { need: 4, hint: '明槓（大明槓・加槓）する牌をタップ' },
  ankan: { need: 4, hint: '暗槓する牌をタップ' },
};
const MELD_LABEL = { chi: 'チー', pon: 'ポン', minkan: '明槓', ankan: '暗槓' };
const PALETTE_ROWS = [[0, 9], [9, 18], [18, 27], [27, 34]];

const tileBtn = (id, attrs = '') => `<button class="tile" ${attrs} aria-label="${tileName(id)}">${tileSVG(id)}</button>`;

function canAdd(t, used) {
  const { hand, melds, mode } = state;
  const avail = (x) => 4 - used[x];
  if (mode === 'hand') return hand.length < handSize(melds) && avail(t) >= 1;
  if (melds.length >= 4 || hand.length > handSize(melds) - 3) return false;
  if (mode === 'chi') return t < 27 && t % 9 <= 6 && [t, t + 1, t + 2].every((x) => avail(x) >= 1);
  return avail(t) >= MODES[mode].need;
}

function chipDefs() {
  const { tsumo, melds, riichi, seatWind } = state;
  const menzen = melds.every((m) => m.type === 'ankan');
  const hasKan = melds.some((m) => m.type !== 'chi' && m.type !== 'pon');
  return [
    { key: 'riichi1', label: 'リーチ', on: riichi === 1, ok: menzen },
    { key: 'riichi2', label: 'ダブリー', on: riichi === 2, ok: menzen },
    { key: 'ippatsu', label: '一発', on: state.ippatsu, ok: menzen && riichi > 0 },
    { key: 'rinshan', label: '嶺上開花', on: state.rinshan, ok: tsumo && hasKan },
    { key: 'chankan', label: '槍槓', on: state.chankan, ok: !tsumo },
    { key: 'haitei', label: tsumo ? '海底摸月' : '河底撈魚', on: state.haitei, ok: true },
    { key: 'tenhou', label: seatWind === 0 ? '天和' : '地和', on: state.tenhou, ok: tsumo && melds.length === 0 },
  ];
}

function evalOptions() {
  const chips = Object.fromEntries(chipDefs().map((c) => [c.key, c.on && c.ok]));
  return {
    hand: state.hand, melds: state.melds, tsumo: state.tsumo,
    seatWind: state.seatWind, roundWind: state.roundWind,
    riichi: chips.riichi2 ? 2 : chips.riichi1 ? 1 : 0,
    ippatsu: chips.ippatsu, rinshan: chips.rinshan, chankan: chips.chankan,
    haitei: chips.haitei, tenhou: chips.tenhou,
    dora: state.dora, honba: state.honba, kiriage: state.kiriage, doubleYakuman: state.dyakuman,
  };
}

function renderHand(used) {
  const { hand, melds } = state;
  const order = hand.slice(0, -1).map((t, i) => ({ t, i })).sort((a, b) => a.t - b.t);
  const win = hand.length ? hand.length - 1 : -1;
  const need = handSize(melds) - hand.length;
  const full = need === 0;
  let html = order.map(({ t, i }) => tileBtn(t, `data-i="${i}"`)).join('');
  if (win >= 0) {
    const last = tileBtn(hand[win], `data-i="${win}"`);
    html += full ? `<span class="win">${last}<b>和了</b></span>` : last;
  }
  html += '<span class="slot"></span>'.repeat(need);
  html += melds.map((m, i) => `<span class="meld" data-m="${i}" role="button" tabindex="0" aria-label="${MELD_LABEL[m.type]} ${tileName(m.tile)}を外す"><span class="mt">${
    meldTiles(m).map((t) => `<span class="tile">${tileSVG(t)}</span>`).join('')}</span><b>${MELD_LABEL[m.type]}</b></span>`).join('');
  $('hand').innerHTML = html;
  $('handInfo').textContent = full ? 'タップで牌を外す' : `あと${need}枚`;
  $('back').disabled = hand.length === 0;
  $('clearHand').disabled = hand.length === 0 && melds.length === 0;

  pressGroup('modes', state.mode);
  $('modeHint').textContent = MODES[state.mode].hint;
  for (const b of $('palette').querySelectorAll('button')) b.disabled = !canAdd(Number(b.dataset.t), used);
}

function renderScore() {
  const used = usedCounts(state.hand, state.melds);
  renderHand(used);
  const r = evaluateHand(evalOptions());
  const who = `${WINDS[state.seatWind]}家${state.seatWind === 0 ? '（親）' : ''}・${state.tsumo ? 'ツモ' : 'ロン'}`;
  const main = $('sMain');
  main.classList.toggle('msg', r.status !== 'ok');
  $('sYaku').textContent = '';
  $('detail').innerHTML = '';

  if (r.status !== 'ok') {
    $('sLabel').textContent = who;
    main.textContent = r.status === 'incomplete' ? `あと${r.need}枚` : r.status === 'noyaku' ? '役なし' : '和了形ではありません';
    $('sSub').textContent = r.status === 'incomplete' ? '下の牌をタップして手牌を作る'
      : r.status === 'noyaku' ? 'ドラだけでは和了できない' : (r.message === '和了形ではありません' ? '4面子1雀頭・七対子・国士無双のいずれでもない' : r.message);
    return;
  }

  const p = r.points;
  const title = r.yakuman ? (r.yakuman > 1 ? `${r.yakuman}倍役満` : '役満')
    : `${r.fu}符${r.han}翻${r.han >= 13 ? '（数え役満）' : p.limit ? `（${p.limit}）` : ''}`;
  $('sLabel').textContent = `${who}　${title}`;
  const hb = state.honba ? `・${state.honba}本場込み` : '';
  if (!state.tsumo) {
    main.textContent = fmt(p.ron);
    $('sSub').textContent = hb.slice(1);
  } else if (p.all !== undefined) {
    main.innerHTML = `${fmt(p.all)}<small>オール</small>`;
    $('sSub').textContent = `計 ${fmt(p.total)}${hb}`;
  } else {
    main.textContent = `${fmt(p.ko)}・${fmt(p.oya)}`;
    $('sSub').textContent = `子 ${fmt(p.ko)} / 親 ${fmt(p.oya)}　計 ${fmt(p.total)}${hb}`;
  }
  $('sYaku').textContent = r.yaku.map(([n]) => n).join('・');

  const rows = (list) => list.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
  $('detail').innerHTML = `
    <div><h3>役</h3><table>${rows(r.yaku)}${r.yakuman ? '' : `<tr class="tot"><td>合計</td><td>${r.han}翻</td></tr>`}</table></div>
    ${r.yakuman ? '' : `<div><h3>符</h3><table>${rows(r.fuDetail.map(([k, v]) => [k, `${v}符`]))}<tr class="tot"><td>合計</td><td>${r.fu}符</td></tr></table></div>`}`;
}

function renderConditions() {
  pressGroup('segTsumo', String(+state.tsumo));
  pressGroup('segSeat', String(state.seatWind));
  pressGroup('segRound', String(state.roundWind));
  $('chips').innerHTML = chipDefs().map((c) =>
    `<button data-k="${c.key}" aria-pressed="${c.on && c.ok}" ${c.ok ? '' : 'disabled'}>${c.label}</button>`).join('');
  $('dora').textContent = state.dora;
  $('hb').textContent = state.honba;
  $('kiriage').checked = state.kiriage;
  $('dyakuman').checked = state.dyakuman;
}

function pressGroup(id, v) {
  for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.v === v));
}

function setupScore() {
  document.body.insertAdjacentHTML('afterbegin', spriteSVG());
  $('palette').innerHTML = PALETTE_ROWS.map(([a, b]) => `<div class="prow-t">${
    Array.from({ length: b - a }, (_, k) => tileBtn(a + k, `data-t="${a + k}"`)).join('')}</div>`).join('');

  $('palette').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const t = Number(b.dataset.t);
    if (state.mode === 'hand') state.hand.push(t);
    else {
      state.melds.push({ type: state.mode, tile: t });
      state.mode = 'hand';
    }
    update();
  });
  $('hand').addEventListener('click', (e) => {
    const tile = e.target.closest('[data-i]');
    const meld = e.target.closest('[data-m]');
    if (tile) state.hand.splice(Number(tile.dataset.i), 1);
    else if (meld) state.melds.splice(Number(meld.dataset.m), 1);
    else return;
    update();
  });
  $('hand').addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.m) { e.preventDefault(); e.target.click(); }
  });
  $('back').addEventListener('click', () => { state.hand.pop(); update(); });
  $('clearHand').addEventListener('click', () => { state.hand = []; state.melds = []; state.mode = 'hand'; update(); });

  const onPick = (id, fn) => $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    fn(b.dataset.v);
    update();
  });
  onPick('modes', (v) => { state.mode = state.mode === v ? 'hand' : v; });
  onPick('segTsumo', (v) => { state.tsumo = v === '1'; });
  onPick('segSeat', (v) => { state.seatWind = Number(v); });
  onPick('segRound', (v) => { state.roundWind = Number(v); });
  $('chips').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const k = b.dataset.k;
    if (k === 'riichi1' || k === 'riichi2') {
      const lv = k === 'riichi1' ? 1 : 2;
      state.riichi = state.riichi === lv ? 0 : lv;
      if (!state.riichi) state.ippatsu = false;
    } else state[k] = !state[k];
    update();
  });
  const step = (id, key, d, max) => $(id).addEventListener('click', () => {
    state[key] = Math.min(max, Math.max(0, state[key] + d)); update();
  });
  step('doraMinus', 'dora', -1, 40); step('doraPlus', 'dora', 1, 40);
  step('hbMinus', 'honba', -1, 20); step('hbPlus', 'honba', 1, 20);
  $('kiriage').addEventListener('change', (e) => { state.kiriage = e.target.checked; update(); });
  $('dyakuman').addEventListener('change', (e) => { state.dyakuman = e.target.checked; update(); });
}

/* ---------- 順位計算 ---------- */
function parsePts(i) {
  const s = state.pts[i].trim();
  if (s === '' || !/^\d+$/.test(s)) return null;
  return Number(s) * 100 * (state.neg[i] ? -1 : 1);
}

function setupRank() {
  $('players').innerHTML = SEATS.map((seat, i) => `
    <div class="prow" id="row${i}">
      <input class="name" id="n${i}" placeholder="${seat}" maxlength="8" aria-label="${seat}の名前">
      <div class="pts" id="box${i}">
        <button id="neg${i}" aria-label="${seat}の点数の符号">±</button>
        <input id="p${i}" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="${seat}の点数（百点単位）">
        <span class="z">00</span>
      </div>
      <div class="pres" id="res${i}"></div>
    </div>`).join('');

  SEATS.forEach((_, i) => {
    $(`n${i}`).addEventListener('input', (e) => { state.names[i] = e.target.value; save(); });
    $(`p${i}`).addEventListener('input', (e) => {
      const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
      if (digits !== e.target.value) e.target.value = digits;
      state.pts[i] = digits;
      update();
    });
    $(`neg${i}`).addEventListener('click', () => { state.neg[i] = !state.neg[i]; update(); });
  });

  $('uma').innerHTML = Object.entries(UMA_PRESETS)
    .map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  $('rounding').innerHTML = Object.entries(ROUNDING)
    .map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  for (const id of ['start', 'ret']) {
    $(id).addEventListener('input', (e) => {
      const n = Number(e.target.value);
      if (Number.isFinite(n) && n > 0) { state[id] = n; update(); }
    });
  }
  for (const id of ['uma', 'rounding']) {
    $(id).addEventListener('change', (e) => { state[id] = e.target.value; update(); });
  }
  $('clear').addEventListener('click', () => {
    state.pts = ['', '', '', ''];
    state.neg = [false, false, false, false];
    syncRankInputs();
    update();
    $('p0').focus();
  });
}

function syncRankInputs() {
  SEATS.forEach((_, i) => {
    $(`n${i}`).value = state.names[i];
    $(`p${i}`).value = state.pts[i];
  });
  $('start').value = state.start;
  $('ret').value = state.ret;
  $('uma').value = state.uma;
  $('rounding').value = state.rounding;
}

function fmtPt(score) {
  const v = score / 1000;
  const s = state.rounding === 'none' ? v.toFixed(1) : String(Math.round(v));
  return v > 0 ? `+${s}` : s;
}

function renderRank() {
  const total = state.start * 4;
  const raw = SEATS.map((_, i) => parsePts(i));
  const auto = fillMissing(raw, total);
  const pts = raw.map((p) => (p === null ? auto : p));

  SEATS.forEach((_, i) => {
    $(`neg${i}`).setAttribute('aria-pressed', String(state.neg[i]));
    $(`box${i}`).classList.toggle('neg', state.neg[i]);
    const inp = $(`p${i}`);
    inp.placeholder = raw[i] === null && auto !== null ? `${auto / 100}` : '';
  });

  const ready = pts.every((p) => p !== null);
  const sum = pts.reduce((s, p) => s + (p ?? 0), 0);
  const sumEl = $('sum');
  if (ready) {
    const diff = sum - total;
    sumEl.textContent = diff === 0
      ? `合計 ${fmt(sum)}点 ✓${auto !== null ? '（空欄を自動計算）' : ''}`
      : `合計 ${fmt(sum)}点 — ${fmt(Math.abs(diff))}点${diff > 0 ? '多い' : '足りない'}`;
    sumEl.classList.toggle('bad', diff !== 0);
  } else {
    sumEl.textContent = '3人以上入力すると計算';
    sumEl.classList.remove('bad');
  }

  const res = ready ? calcRanking({
    points: pts, start: state.start, ret: state.ret,
    uma: UMA_PRESETS[state.uma].values, rounding: state.rounding,
  }) : null;
  SEATS.forEach((_, i) => {
    const el = $(`res${i}`);
    $(`row${i}`).classList.toggle('top1', !!res && res[i].rank === 1);
    if (!res) { el.innerHTML = ''; return; }
    const { rank, score } = res[i];
    el.innerHTML = `<b>${rank}位</b><span class="${rank === 1 ? 'p1' : score < 0 ? 'm' : ''}">${fmtPt(score)}</span>`;
  });

  $('rSummary').textContent = `設定：${fmt(state.start)}持ち ${fmt(state.ret)}返し・ウマ${
    UMA_PRESETS[state.uma].label}・${ROUNDING[state.rounding]}`;
}

/* ---------- 共通 ---------- */
function renderTab() {
  for (const b of document.querySelectorAll('.tabs button')) {
    b.setAttribute('aria-selected', String(b.dataset.tab === state.tab));
  }
  $('score').hidden = state.tab !== 'score';
  $('rank').hidden = state.tab !== 'rank';
}

function update() {
  renderTab();
  renderConditions();
  renderScore();
  renderRank();
  save();
}

function start(saved) {
  const stored = load();
  state = { ...DEFAULTS, ...stored, ...(saved?.state ?? {}) };
  if (stored.oya && stored.seatWind === undefined) state.seatWind = 0; // 旧バージョンの保存値
  if (!Array.isArray(state.hand) || !Array.isArray(state.melds)) { state.hand = []; state.melds = []; }
  if (!MODES[state.mode]) state.mode = 'hand';
  for (const k of ['oya', 'han', 'fu']) delete state[k];
  if (!UMA_PRESETS[state.uma]) state.uma = DEFAULTS.uma;
  if (!ROUNDING[state.rounding]) state.rounding = DEFAULTS.rounding;
  const h = location.hash.slice(1);
  if (h === 'score' || h === 'rank') state.tab = h;

  setupScore();
  setupRank();
  syncRankInputs();
  document.querySelector('.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state.tab = b.dataset.tab;
    history.replaceState(null, '', `#${state.tab}`);
    update();
  });
  addEventListener('hashchange', () => {
    const t = location.hash.slice(1);
    if (t === 'score' || t === 'rank') { state.tab = t; update(); }
  });
  self.claude?.hot?.snapshot(() => ({ state }));
  update();
}

const hot = self.claude?.hot;
if (hot?.ready) hot.ready(start); else start(hot?.data);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* 非対応環境（埋め込み表示など）では無視 */ });
}
