// 手牌から役・符・翻を判定するロジック（DOM非依存・テスト対象）
import { calcScore } from './logic.js';

// 牌ID: 0-8 萬子1-9, 9-17 筒子1-9, 18-26 索子1-9, 27東 28南 29西 30北 31白 32發 33中
export const TILE_KINDS = 34;
export const WINDS = ['東', '南', '西', '北'];
const HONOR_NAMES = ['東', '南', '西', '北', '白', '發', '中'];
const SUIT_NAMES = ['萬', '筒', '索'];

export const isHonor = (t) => t >= 27;
export const isDragon = (t) => t >= 31;
export const isWind = (t) => t >= 27 && t <= 30;
export const suitOf = (t) => (t < 27 ? Math.floor(t / 9) : 3);
export const numOf = (t) => (t < 27 ? (t % 9) + 1 : 0);
export const isTerminal = (t) => t < 27 && (t % 9 === 0 || t % 9 === 8);
export const isYaochu = (t) => isHonor(t) || isTerminal(t);
export const tileName = (t) => (t < 27 ? `${numOf(t)}${SUIT_NAMES[suitOf(t)]}` : HONOR_NAMES[t - 27]);

const GREEN = new Set([19, 20, 21, 23, 25, 32]);
const KOKUSHI = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
const CHUUREN = [3, 1, 1, 1, 1, 1, 1, 1, 3];

/** 鳴きの種類ごとの牌構成 */
export function meldTiles({ type, tile }) {
  if (type === 'chi') return [tile, tile + 1, tile + 2];
  if (type === 'pon') return [tile, tile, tile];
  return [tile, tile, tile, tile];
}

/** 鳴き・暗槓を含め、各牌が何枚使われているか */
export function usedCounts(hand, melds) {
  const c = new Array(TILE_KINDS).fill(0);
  for (const t of hand) c[t]++;
  for (const m of melds) for (const t of meldTiles(m)) c[t]++;
  return c;
}

/** 手牌として必要な枚数（鳴き1つにつき3枚減る） */
export const handSize = (melds) => 14 - 3 * melds.length;

const toCounts = (tiles) => {
  const c = new Array(TILE_KINDS).fill(0);
  for (const t of tiles) c[t]++;
  return c;
};

/** 面子分解: 雀頭1 + 面子の全パターン */
export function decompose(counts) {
  const out = [];
  const rec = (c, acc, pair) => {
    const i = c.findIndex((n) => n > 0);
    if (i === -1) { out.push({ pair, blocks: [...acc] }); return; }
    if (c[i] >= 3) {
      c[i] -= 3; acc.push({ kind: 'koutsu', tile: i });
      rec(c, acc, pair);
      acc.pop(); c[i] += 3;
    }
    if (i < 27 && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--; c[i + 1]--; c[i + 2]--; acc.push({ kind: 'shuntsu', tile: i });
      rec(c, acc, pair);
      acc.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
    }
  };
  for (let p = 0; p < TILE_KINDS; p++) {
    if (counts[p] < 2) continue;
    const c = [...counts];
    c[p] -= 2;
    rec(c, [], p);
  }
  return out;
}

/** 状況役（手の形に依存しない役） */
function situationalYaku(o, menzen, hasKan) {
  const y = [];
  if (menzen && o.riichi === 2) y.push(['ダブル立直', 2]);
  else if (menzen && o.riichi === 1) y.push(['立直', 1]);
  if (menzen && o.riichi && o.ippatsu) y.push(['一発', 1]);
  if (menzen && o.tsumo) y.push(['門前清自摸和', 1]);
  if (o.rinshan && o.tsumo && hasKan) y.push(['嶺上開花', 1]);
  if (o.chankan && !o.tsumo) y.push(['槍槓', 1]);
  if (o.haitei) y.push([o.tsumo ? '海底摸月' : '河底撈魚', 1]);
  return y;
}

function colorYaku(tiles, menzen) {
  const suits = new Set(tiles.filter((t) => !isHonor(t)).map(suitOf));
  const honors = tiles.some(isHonor);
  if (suits.size !== 1) return [];
  return honors ? [['混一色', menzen ? 3 : 2]] : [['清一色', menzen ? 6 : 5]];
}

/** 一般形の評価（雀頭・4面子・待ちが決まった状態） */
function evalStandard({ pair, blocks, wait }, o, menzen) {
  const tiles = blocks.flatMap((b) => (b.kind === 'shuntsu' ? [b.tile, b.tile + 1, b.tile + 2]
    : new Array(b.kind === 'kantsu' ? 4 : 3).fill(b.tile))).concat([pair, pair]);
  const seatT = 27 + o.seatWind;
  const roundT = 27 + o.roundWind;
  const sets = blocks.filter((b) => b.kind !== 'shuntsu');
  const seqs = blocks.filter((b) => b.kind === 'shuntsu');
  const kans = blocks.filter((b) => b.kind === 'kantsu').length;
  const ankou = sets.filter((b) => !b.open).length;
  const dragonSets = sets.filter((b) => isDragon(b.tile)).length;
  const windSets = sets.filter((b) => isWind(b.tile)).length;

  // 役満
  const ym = [];
  if (ankou === 4) ym.push(wait === 'tanki' ? ['四暗刻単騎', 2] : ['四暗刻', 1]);
  if (dragonSets === 3) ym.push(['大三元', 1]);
  if (windSets === 4) ym.push(['大四喜', 2]);
  else if (windSets === 3 && isWind(pair)) ym.push(['小四喜', 1]);
  if (tiles.every(isHonor)) ym.push(['字一色', 1]);
  if (tiles.every((t) => GREEN.has(t))) ym.push(['緑一色', 1]);
  if (tiles.every(isTerminal)) ym.push(['清老頭', 1]);
  if (kans === 4) ym.push(['四槓子', 1]);
  if (o.noMelds) {
    const c = toCounts(tiles);
    const s = suitOf(tiles[0]);
    if (s < 3 && tiles.every((t) => suitOf(t) === s)) {
      const sc = c.slice(s * 9, s * 9 + 9);
      if (sc.every((n, i) => n >= CHUUREN[i])) {
        sc[o.winTile - s * 9]--;
        ym.push(sc.every((n, i) => n === CHUUREN[i]) ? ['純正九蓮宝燈', 2] : ['九蓮宝燈', 1]);
      }
    }
  }
  if (ym.length) return { yakuman: ym };

  // 平和判定
  const valuedPair = isDragon(pair) || pair === seatT || pair === roundT;
  const pinfu = menzen && seqs.length === 4 && !valuedPair && wait === 'ryanmen';

  const y = [];
  if (pinfu) y.push(['平和', 1]);
  if (tiles.every((t) => !isYaochu(t))) y.push(['断幺九', 1]);
  for (const b of sets) {
    if (b.tile === 31) y.push(['役牌 白', 1]);
    if (b.tile === 32) y.push(['役牌 發', 1]);
    if (b.tile === 33) y.push(['役牌 中', 1]);
    if (b.tile === seatT) y.push([`自風 ${WINDS[o.seatWind]}`, 1]);
    if (b.tile === roundT) y.push([`場風 ${WINDS[o.roundWind]}`, 1]);
  }
  if (menzen) {
    const seqCount = {};
    for (const b of seqs) seqCount[b.tile] = (seqCount[b.tile] || 0) + 1;
    const peiko = Object.values(seqCount).reduce((s, n) => s + Math.floor(n / 2), 0);
    if (peiko === 2) y.push(['二盃口', 3]);
    else if (peiko === 1) y.push(['一盃口', 1]);
  }
  const has = (kind, t) => blocks.some((b) => (kind === 'set' ? b.kind !== 'shuntsu' : b.kind === kind) && b.tile === t);
  for (let n = 0; n < 7; n++) {
    if (has('shuntsu', n) && has('shuntsu', n + 9) && has('shuntsu', n + 18)) { y.push(['三色同順', menzen ? 2 : 1]); break; }
  }
  for (let s = 0; s < 3; s++) {
    if (has('shuntsu', s * 9) && has('shuntsu', s * 9 + 3) && has('shuntsu', s * 9 + 6)) { y.push(['一気通貫', menzen ? 2 : 1]); break; }
  }
  const blockYaochu = (b) => (b.kind === 'shuntsu' ? numOf(b.tile) === 1 || numOf(b.tile) === 7 : isYaochu(b.tile));
  if (seqs.length > 0 && blocks.every(blockYaochu) && isYaochu(pair)) {
    if (tiles.some(isHonor)) y.push(['混全帯幺九', menzen ? 2 : 1]);
    else y.push(['純全帯幺九', menzen ? 3 : 2]);
  }
  if (sets.length === 4) y.push(['対々和', 2]);
  if (ankou === 3) y.push(['三暗刻', 2]);
  for (let n = 0; n < 9; n++) {
    if (has('set', n) && has('set', n + 9) && has('set', n + 18)) y.push(['三色同刻', 2]);
  }
  if (kans === 3) y.push(['三槓子', 2]);
  if (dragonSets === 2 && isDragon(pair)) y.push(['小三元', 2]);
  if (tiles.every(isYaochu)) y.push(['混老頭', 2]);
  y.push(...colorYaku(tiles, menzen));

  // 符計算
  const fuDetail = [];
  let fu;
  if (pinfu) {
    fu = o.tsumo ? 20 : 30;
    fuDetail.push([o.tsumo ? '平和ツモ' : '平和ロン', fu]);
  } else {
    fu = 20;
    fuDetail.push(['副底', 20]);
    if (menzen && !o.tsumo) { fu += 10; fuDetail.push(['門前ロン', 10]); }
    if (o.tsumo) { fu += 2; fuDetail.push(['ツモ', 2]); }
    for (const b of sets) {
      let f = isYaochu(b.tile) ? 4 : 2;
      if (!b.open) f *= 2;
      if (b.kind === 'kantsu') f *= 4;
      fu += f;
      const label = `${b.kind === 'kantsu' ? (b.open ? '明槓' : '暗槓') : (b.open ? '明刻' : '暗刻')} ${tileName(b.tile)}`;
      fuDetail.push([label, f]);
    }
    let pf = 0;
    if (isDragon(pair)) pf += 2;
    if (pair === seatT) pf += 2;
    if (pair === roundT) pf += 2;
    if (pf) { fu += pf; fuDetail.push([`雀頭 ${tileName(pair)}`, pf]); }
    if (wait === 'kanchan' || wait === 'penchan' || wait === 'tanki') {
      fu += 2;
      fuDetail.push([{ kanchan: '嵌張待ち', penchan: '辺張待ち', tanki: '単騎待ち' }[wait], 2]);
    }
    const raw = fu;
    fu = Math.max(30, Math.ceil(fu / 10) * 10);
    if (fu !== raw) fuDetail.push([raw < 30 && !menzen ? '喰い平和形は30符' : '切り上げ', fu - raw]);
  }
  return { yaku: y, fu, fuDetail };
}

/** 待ちの形 */
function waitType(block, win) {
  if (block.kind === 'koutsu') return 'shanpon';
  const pos = win - block.tile;
  if (pos === 1) return 'kanchan';
  if (pos === 0) return numOf(block.tile) === 7 ? 'penchan' : 'ryanmen';
  return numOf(block.tile) === 1 ? 'penchan' : 'ryanmen';
}

/**
 * 手牌を評価して最高点の解釈を返す
 * @param {object} o
 *  hand: 手牌（最後の牌が和了牌）, melds: [{type:'chi'|'pon'|'minkan'|'ankan', tile}]
 *  tsumo, seatWind(0-3), roundWind(0-3), riichi(0|1|2), ippatsu, rinshan, chankan, haitei, tenhou,
 *  dora, honba, kiriage, doubleYakuman
 */
export function evaluateHand(o) {
  const { hand, melds } = o;
  const need = handSize(melds);
  if (hand.length < need) return { status: 'incomplete', need: need - hand.length };
  if (usedCounts(hand, melds).some((n) => n > 4)) return { status: 'invalid', message: '同じ牌が5枚以上あります' };

  const winTile = hand[hand.length - 1];
  const opt = { ...o, winTile, noMelds: melds.length === 0 };
  const oya = o.seatWind === 0;
  const menzen = melds.every((m) => m.type === 'ankan');
  const hasKan = melds.some((m) => m.type === 'minkan' || m.type === 'ankan');
  const counts = toCounts(hand);
  const meldBlocks = melds.map((m) => ({
    kind: m.type === 'chi' ? 'shuntsu' : m.type === 'pon' ? 'koutsu' : 'kantsu',
    tile: m.tile,
    open: m.type !== 'ankan',
  }));
  const situ = situationalYaku(o, menzen, hasKan);
  const tenhou = o.tenhou && o.tsumo && melds.length === 0 ? [[oya ? '天和' : '地和', 1]] : [];

  const candidates = [];
  // 一般形
  for (const d of decompose(counts)) {
    const places = [];
    if (d.pair === winTile) places.push({ idx: -1, wait: 'tanki' });
    d.blocks.forEach((b, idx) => {
      const inBlock = b.kind === 'koutsu' ? b.tile === winTile : winTile >= b.tile && winTile <= b.tile + 2;
      if (inBlock) places.push({ idx, wait: waitType(b, winTile) });
    });
    for (const p of places) {
      const blocks = d.blocks.map((b, i) => ({
        ...b, open: b.kind === 'koutsu' && i === p.idx && !o.tsumo,
      })).concat(meldBlocks);
      const r = evalStandard({ pair: d.pair, blocks, wait: p.wait }, opt, menzen);
      candidates.push(r.yakuman ? { yakuman: [...tenhou, ...r.yakuman] } : { ...r, yaku: [...situ, ...r.yaku] });
    }
  }
  // 七対子
  if (melds.length === 0 && counts.filter((n) => n === 2).length === 7) {
    if (hand.every(isHonor)) candidates.push({ yakuman: [...tenhou, ['字一色', 1]] });
    else {
      const y = [...situ, ['七対子', 2]];
      if (hand.every((t) => !isYaochu(t))) y.push(['断幺九', 1]);
      if (hand.every(isYaochu)) y.push(['混老頭', 2]);
      y.push(...colorYaku(hand, true));
      candidates.push({ yaku: y, fu: 25, fuDetail: [['七対子', 25]] });
    }
  }
  // 国士無双
  if (melds.length === 0 && KOKUSHI.every((t) => counts[t] >= 1) && KOKUSHI.reduce((s, t) => s + counts[t], 0) === 14) {
    const thirteen = counts[winTile] === 2;
    candidates.push({ yakuman: [...tenhou, thirteen ? ['国士無双十三面待ち', 2] : ['国士無双', 1]] });
  }

  if (!candidates.length) return { status: 'invalid', message: '和了形ではありません' };

  // 天和・地和は一般形の役満がなくても成立
  const all = candidates.map((c) => (c.yakuman || !tenhou.length ? c : { yakuman: tenhou }));
  const scored = all.map((c) => score(c, o, oya)).filter(Boolean);
  if (!scored.length) return { status: 'noyaku', message: '役がありません' };
  scored.sort((a, b) => b.points.total - a.points.total || b.han - a.han || b.fu - a.fu);
  return { status: 'ok', ...scored[0] };
}

function score(c, o, oya) {
  const common = { oya, tsumo: o.tsumo, honba: o.honba || 0, kiriage: !!o.kiriage };
  if (c.yakuman) {
    const sum = c.yakuman.reduce((s, [, n]) => s + n, 0);
    const mult = o.doubleYakuman === false ? 1 : sum;
    const yaku = c.yakuman.map(([name, n]) => [name, o.doubleYakuman === false || n === 1 ? '役満' : `${n}倍役満`]);
    return { yaku, han: 13 * mult, fu: 0, fuDetail: [], yakuman: mult, points: calcScore({ ...common, han: 13 * mult, fu: 30 }) };
  }
  const yakuHan = c.yaku.reduce((s, [, n]) => s + n, 0);
  if (yakuHan === 0) return null;
  const yaku = c.yaku.map(([name, n]) => [name, `${n}翻`]);
  if (o.dora > 0) yaku.push(['ドラ', `${o.dora}翻`]);
  const han = yakuHan + (o.dora || 0);
  return {
    yaku, han, fu: c.fu, fuDetail: c.fuDetail, yakuman: 0,
    points: calcScore({ ...common, han: Math.min(han, 13), fu: c.fu }),
  };
}
