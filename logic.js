// 麻雀 点数計算・順位計算ロジック（DOM非依存・テスト対象）

const ceil100 = (x) => Math.ceil(x / 100) * 100;

/** 基本点と役名を返す */
export function basePoints(han, fu, { kiriage = false } = {}) {
  if (han >= 13) {
    const mult = Math.floor(han / 13);
    return { base: 8000 * mult, limit: mult === 1 ? '役満' : `${mult}倍役満` };
  }
  if (han >= 11) return { base: 6000, limit: '三倍満' };
  if (han >= 8) return { base: 4000, limit: '倍満' };
  if (han >= 6) return { base: 3000, limit: '跳満' };
  if (han >= 5) return { base: 2000, limit: '満貫' };
  const raw = fu * 2 ** (han + 2);
  if (raw >= 2000 || (kiriage && raw >= 1920)) return { base: 2000, limit: '満貫' };
  return { base: raw, limit: '' };
}

/**
 * 和了点を計算
 * @returns {{base:number, limit:string, total:number, ron?:number, all?:number, ko?:number, oya?:number}}
 */
export function calcScore({ han, fu, oya = false, tsumo = false, honba = 0, kiriage = false }) {
  const { base, limit } = basePoints(han, fu, { kiriage });
  if (!tsumo) {
    const ron = ceil100(base * (oya ? 6 : 4)) + honba * 300;
    return { base, limit, total: ron, ron };
  }
  if (oya) {
    const all = ceil100(base * 2) + honba * 100;
    return { base, limit, total: all * 3, all };
  }
  const ko = ceil100(base) + honba * 100;
  const oyaPay = ceil100(base * 2) + honba * 100;
  return { base, limit, total: ko * 2 + oyaPay, ko, oya: oyaPay };
}

/** ウマのプリセット（1〜4位の順位点、千点単位） */
export const UMA_PRESETS = {
  none: { label: 'なし', values: [0, 0, 0, 0] },
  '5-10': { label: '5-10', values: [10, 5, -5, -10] },
  '10-20': { label: '10-20', values: [20, 10, -10, -20] },
  '10-30': { label: '10-30', values: [30, 10, -10, -30] },
  '20-30': { label: '20-30', values: [30, 20, -20, -30] },
};

export const ROUNDING = {
  none: '端数そのまま',
  gosha: '五捨六入',
  shisha: '四捨五入',
  floor: '切り捨て',
};

/** 千点未満の端数処理（絶対値で処理し符号を戻す） */
export function roundThousand(points, mode) {
  if (mode === 'none') return points;
  const sign = points < 0 ? -1 : 1;
  const abs = Math.abs(points);
  const upper = Math.floor(abs / 1000) * 1000;
  const rest = abs - upper;
  let r = upper;
  if (mode === 'gosha' && rest >= 600) r += 1000;
  if (mode === 'shisha' && rest >= 500) r += 1000;
  return sign * r || 0;
}

/**
 * 順位と最終スコアを計算
 * 同点は起家（配列の前）を上位とする。
 * @param {{points:number[], start:number, ret:number, uma:number[], rounding:string}} p
 * @returns {{seat:number, points:number, rank:number, score:number}[]} score は点（1000で割るとpt）
 */
export function calcRanking({ points, start, ret, uma, rounding = 'none' }) {
  const n = points.length;
  const oka = (ret - start) * n;
  const order = points
    .map((p, seat) => ({ seat, points: p }))
    .sort((a, b) => b.points - a.points || a.seat - b.seat);

  const results = order.map((r, i) => {
    const diff = roundThousand(r.points - ret, rounding);
    return { ...r, rank: i + 1, score: diff + uma[i] * 1000 + (i === 0 ? oka : 0) };
  });
  if (rounding !== 'none') {
    // 端数処理の誤差はトップが吸収し、合計を0に保つ
    results[0].score = -results.slice(1).reduce((s, r) => s + r.score, 0);
  }
  return results.sort((a, b) => a.seat - b.seat);
}

/** 1人だけ未入力なら残りの点数を返す（未入力が1人でなければ null） */
export function fillMissing(points, total) {
  const blanks = points.filter((p) => p === null);
  if (blanks.length !== 1) return null;
  return total - points.reduce((s, p) => s + (p ?? 0), 0);
}
