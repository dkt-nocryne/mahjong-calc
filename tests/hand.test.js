import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateHand, decompose, tileName } from '../hand.js';

// "123m456p789s1234567z" 表記 → 牌ID配列（z: 東南西北白發中）
const SUIT = { m: 0, p: 9, s: 18, z: 27 };
const parse = (str) => {
  const out = [];
  let digits = [];
  for (const ch of str) {
    if (/\d/.test(ch)) digits.push(Number(ch));
    else { for (const d of digits) out.push(SUIT[ch] + d - 1); digits = []; }
  }
  return out;
};
const t = (s) => parse(s)[0];

const ev = (hand, win, o = {}) => evaluateHand({
  hand: [...parse(hand), t(win)], melds: [], tsumo: false, seatWind: 1, roundWind: 0,
  riichi: 0, dora: 0, honba: 0, ...o,
});
const yakuNames = (r) => r.yaku.map(([n]) => n);

test('表記ヘルパー', () => {
  assert.equal(tileName(t('5p')), '5筒');
  assert.equal(tileName(t('7z')), '中');
});

test('面子分解', () => {
  const c = new Array(34).fill(0);
  for (const x of parse('111222333m55p')) c[x]++;
  assert.equal(decompose(c).length, 2); // 刻子×3 と 順子×3
});

test('立直・平和・ツモ 20符3翻', () => {
  const r = ev('234m456p678s23s99m', '4s', { tsumo: true, riichi: 1 });
  assert.equal(r.status, 'ok');
  assert.deepEqual(yakuNames(r).sort(), ['平和', '立直', '門前清自摸和'].sort());
  assert.equal(r.fu, 20);
  assert.equal(r.han, 3);
  assert.deepEqual([r.points.ko, r.points.oya], [700, 1300]);
});

test('平和ロン 30符1翻', () => {
  const r = ev('234m456p678s23s99m', '4s');
  assert.equal(r.fu, 30);
  assert.equal(r.points.ron, 1000);
});

test('嵌張待ちは符がつき平和にならない', () => {
  const r = ev('234m456p678s24s99m', '3s', { riichi: 1 });
  assert.equal(r.fu, 40);
  assert.ok(!yakuNames(r).includes('平和'));
  assert.equal(r.points.ron, 1300);
});

test('喰いタン 30符', () => {
  const r = evaluateHand({
    hand: [...parse('234m678s34s22m'), t('5s')], melds: [{ type: 'pon', tile: t('5p') }],
    tsumo: false, seatWind: 1, roundWind: 0, dora: 0,
  });
  assert.deepEqual(yakuNames(r), ['断幺九']);
  assert.equal(r.fu, 30);
  assert.equal(r.points.ron, 1000);
});

test('役牌ポン', () => {
  const r = evaluateHand({
    hand: [...parse('234m567p11s78s'), t('9s')], melds: [{ type: 'pon', tile: t('7z') }],
    tsumo: false, seatWind: 1, roundWind: 0, dora: 0,
  });
  assert.deepEqual(yakuNames(r), ['役牌 中']);
  assert.equal(r.points.ron, 1000);
});

test('役なし', () => {
  const r = evaluateHand({
    hand: [...parse('567p678s345s9s'), t('9s')], melds: [{ type: 'chi', tile: t('1m') }],
    tsumo: false, seatWind: 1, roundWind: 0, dora: 2,
  });
  assert.equal(r.status, 'noyaku');
});

test('七対子 25符2翻', () => {
  const r = ev('1122m3344p5566s7z', '7z');
  assert.ok(yakuNames(r).includes('七対子'));
  assert.equal(r.fu, 25);
  assert.equal(r.points.ron, 1600);
});

test('二盃口は七対子より高く取る', () => {
  const r = ev('223344m556677p9s', '9s');
  assert.ok(yakuNames(r).includes('二盃口'));
  assert.equal(r.points.ron, 5200);
});

test('国士無双（十三面はダブル役満）', () => {
  assert.equal(ev('19m19p19s1234567z', '1m').points.ron, 64000);
  assert.equal(ev('19m19p19s1234567z', '1m', { doubleYakuman: false }).points.ron, 32000);
  assert.equal(ev('19m19p19s123456z1m', '7z').points.ron, 32000);
});

test('四暗刻ツモ / 同じ手のロンは三暗刻対々和', () => {
  const ts = ev('111m333p555s99s77z', '9s', { tsumo: true });
  assert.equal(ts.yaku[0][0], '四暗刻');
  assert.equal(ts.points.total, 32000);
  const ron = ev('111m333p555s99s77z', '9s');
  assert.deepEqual(yakuNames(ron).sort(), ['三暗刻', '対々和'].sort());
  assert.equal(ron.fu, 60);
  assert.equal(ron.points.ron, 8000);
});

test('一気通貫・混一色・場風で跳満', () => {
  const r = ev('123456789m111z2m', '2m');
  assert.deepEqual(yakuNames(r).sort(), ['一気通貫', '混一色', '場風 東'].sort());
  assert.equal(r.points.ron, 12000);
});

test('九蓮宝燈', () => {
  assert.equal(ev('1112345678999m', '9m').yaku[0][0], '純正九蓮宝燈');
  assert.equal(ev('1122345678999m', '1m').yaku[0][0], '九蓮宝燈');
});

test('暗槓の符', () => {
  const r = evaluateHand({
    hand: [...parse('234p567s88s34m'), t('5m')], melds: [{ type: 'ankan', tile: t('1m') }],
    tsumo: false, seatWind: 1, roundWind: 0, riichi: 1, dora: 0,
  });
  assert.equal(r.fu, 70);
  assert.equal(r.points.ron, 2300);
});

test('明槓・嶺上開花', () => {
  const r = evaluateHand({
    hand: [...parse('234m678m345s6s'), t('6s')], melds: [{ type: 'minkan', tile: t('5p') }],
    tsumo: true, rinshan: true, seatWind: 1, roundWind: 0, dora: 0,
  });
  assert.deepEqual(yakuNames(r).sort(), ['嶺上開花', '断幺九'].sort());
  assert.equal(r.fu, 40);
  assert.deepEqual([r.points.ko, r.points.oya], [700, 1300]);
});

test('大三元', () => {
  const r = ev('555z666z777z234m5p', '5p');
  assert.equal(r.yaku[0][0], '大三元');
  assert.equal(r.points.ron, 32000);
});

test('親は自風が東', () => {
  const r = ev('234m456p678s23s99m', '4s', { seatWind: 0 });
  assert.equal(r.points.ron, 1500);
});

test('数え役満', () => {
  const r = ev('234m456p678s23s99m', '4s', { tsumo: true, riichi: 1, dora: 10 });
  assert.equal(r.han, 13);
  assert.equal(r.points.total, 32000);
});

test('枚数不足・和了形でない', () => {
  assert.deepEqual(evaluateHand({ hand: parse('12345m'), melds: [] }), { status: 'incomplete', need: 9 });
  assert.equal(ev('1357m2468p1357s9s', '9s').status, 'invalid');
});
