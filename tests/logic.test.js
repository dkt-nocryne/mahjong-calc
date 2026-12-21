import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcScore, basePoints, calcRanking, roundThousand, fillMissing, UMA_PRESETS,
} from '../logic.js';

const ron = (han, fu, o = {}) => calcScore({ han, fu, tsumo: false, ...o });
const tsumo = (han, fu, o = {}) => calcScore({ han, fu, tsumo: true, ...o });

test('子ロンの早見表', () => {
  const cases = [
    [1, 30, 1000], [1, 40, 1300], [1, 110, 3600], [2, 25, 1600], [2, 70, 4500],
    [3, 30, 3900], [3, 60, 7700], [4, 25, 6400], [4, 30, 7700],
  ];
  for (const [han, fu, want] of cases) assert.equal(ron(han, fu).ron, want, `${fu}符${han}翻`);
});

test('親ロンの早見表', () => {
  assert.equal(ron(3, 40, { oya: true }).ron, 7700);
  assert.equal(ron(2, 110, { oya: true }).ron, 10600);
  assert.equal(ron(4, 30, { oya: true }).ron, 11600);
});

test('子ツモ', () => {
  assert.deepEqual([tsumo(1, 30).ko, tsumo(1, 30).oya], [300, 500]);
  assert.deepEqual([tsumo(2, 20).ko, tsumo(2, 20).oya], [400, 700]);
  assert.deepEqual([tsumo(3, 30).ko, tsumo(3, 30).oya], [1000, 2000]);
  assert.deepEqual([tsumo(4, 25).ko, tsumo(4, 25).oya], [1600, 3200]);
  assert.equal(tsumo(3, 30).total, 4000);
});

test('親ツモ', () => {
  const r = tsumo(4, 30, { oya: true });
  assert.equal(r.all, 3900);
  assert.equal(r.total, 11700);
});

test('満貫以上', () => {
  assert.equal(ron(5, 30).ron, 8000);
  assert.deepEqual([tsumo(5, 30).ko, tsumo(5, 30).oya], [2000, 4000]);
  assert.equal(ron(6, 30, { oya: true }).ron, 18000);
  assert.equal(tsumo(6, 30, { oya: true }).all, 6000);
  assert.equal(ron(8, 30).ron, 16000);
  assert.equal(ron(11, 30).ron, 24000);
  assert.equal(ron(13, 30).ron, 32000);
  assert.equal(ron(13, 30, { oya: true }).ron, 48000);
  assert.equal(ron(26, 30).ron, 64000);
  assert.equal(basePoints(26, 30).limit, '2倍役満');
  assert.equal(basePoints(4, 40).limit, '満貫');
  assert.equal(basePoints(3, 70).limit, '満貫');
});

test('切り上げ満貫', () => {
  assert.equal(ron(4, 30, { kiriage: true }).ron, 8000);
  assert.equal(ron(3, 60, { kiriage: true }).ron, 8000);
  assert.equal(ron(4, 30, { oya: true, kiriage: true }).ron, 12000);
  assert.equal(ron(3, 50, { kiriage: true }).ron, 6400);
});

test('本場', () => {
  assert.equal(ron(3, 30, { honba: 2 }).ron, 4500);
  const t = tsumo(3, 30, { honba: 1 });
  assert.deepEqual([t.ko, t.oya, t.total], [1100, 2100, 4300]);
  assert.equal(tsumo(4, 30, { oya: true, honba: 1 }).all, 4000);
});

test('端数処理', () => {
  assert.equal(roundThousand(-9600, 'gosha'), -10000);
  assert.equal(roundThousand(-500, 'gosha'), 0);
  assert.equal(roundThousand(1500, 'gosha'), 1000);
  assert.equal(roundThousand(1500, 'shisha'), 2000);
  assert.equal(roundThousand(1400, 'shisha'), 1000);
  assert.equal(roundThousand(1999, 'floor'), 1000);
  assert.equal(roundThousand(-1999, 'floor'), -1000);
  assert.equal(roundThousand(1234, 'none'), 1234);
});

const base = { start: 25000, ret: 30000, uma: UMA_PRESETS['10-20'].values };

test('順位とウマ・オカ', () => {
  const r = calcRanking({ ...base, points: [35000, 30000, 20000, 15000] });
  assert.deepEqual(r.map((x) => x.rank), [1, 2, 3, 4]);
  assert.deepEqual(r.map((x) => x.score), [45000, 10000, -20000, -35000]);
});

test('入力順に関係なく順位がつく', () => {
  const r = calcRanking({ ...base, points: [15000, 20000, 35000, 30000] });
  assert.deepEqual(r.map((x) => x.rank), [4, 3, 1, 2]);
});

test('同点は起家優先', () => {
  const r = calcRanking({ ...base, points: [20000, 30000, 30000, 20000] });
  assert.deepEqual(r.map((x) => x.rank), [3, 1, 2, 4]);
});

test('端数処理ありでも合計0（トップが吸収）', () => {
  const r = calcRanking({ ...base, rounding: 'gosha', points: [35600, 29500, 20400, 14500] });
  assert.deepEqual(r.map((x) => x.score), [45000, 10000, -20000, -35000]);
  assert.equal(r.reduce((s, x) => s + x.score, 0), 0);
});

test('端数なしでも合計0', () => {
  const r = calcRanking({ ...base, points: [41300, 28700, 18100, 11900] });
  assert.equal(r.reduce((s, x) => s + x.score, 0), 0);
});

test('未入力1人の自動補完', () => {
  assert.equal(fillMissing([25000, null, 30000, 20000], 100000), 25000);
  assert.equal(fillMissing([null, null, 30000, 20000], 100000), null);
  assert.equal(fillMissing([25000, 25000, 25000, 25000], 100000), null);
});
