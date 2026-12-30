import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aliquot, compare, format, parse, solve } from './index.mjs';

const equal = (actual, expected) => assert.equal(compare(actual, expected), 0, String(actual));
const values = record => JSON.parse(JSON.stringify(record));

test('decimal input uses the active language and never strips grouping separators', () => {
  equal(parse(' 0,005 ', 'de-DE'), '.005');
  equal(parse('5,1e-3', 'fr'), '.0051');
  equal(parse('0.02', 'fr'), '2e-2');
  equal(parse(12.345), '12.345');
  for (const bad of ['', ' ', null, undefined, [], false, NaN, Infinity, '1e-101', '1e999',
    '2e2e2', '1 000', '1\u202f234', '1,250', '2.', '-4', '1mg', '0x12', '=100', '1'.repeat(65)]) {
    assert.throws(() => parse(bad), { code: 'number' }, String(bad));
  }
  for (const bad of ['1,2,3', '1,251.8', '5.567,8', '1 ,23']) {
    assert.throws(() => parse(bad, 'de'), { code: 'number' });
  }
});

test('display rounds the final result once, retains tiny values and preserves exact counts', () => {
  assert.equal(format(0), '0');
  assert.equal(format('.009999', 3), '0.01');
  assert.equal(format(9.9999, 2), '10');
  assert.equal(format(100.999, 2), '100');
  assert.equal(format(99.99, 3), '100');
  assert.equal(format('1.2345', 4), '1.235');
  assert.equal(format('1.0049e-38', 4), '1.005e-38');
  assert.equal(format('1.5e55', 1), '2e55');
  assert.equal(format(solve({ mass: 2, volume: 3 }).concentration, 6), '0.666667');
  assert.equal(String(parse('123456789012345678901')), '123456789012345678901');
  assert.throws(() => format(1, 0), { code: 'integer' });
});

test('mass, final volume and concentration require exactly two known positive quantities', () => {
  for (const pair of [{ mass: 6, volume: 12 }, { mass: 6, concentration: 0.5 }, { volume: 12, concentration: 0.5 }]) {
    assert.deepEqual(values(solve(pair)), { mass: '6', volume: '12', concentration: '0.5' });
  }
  assert.throws(() => solve({ mass: 1 }), { code: 'inputs' });
  assert.throws(() => solve({ mass: 6, volume: 12, concentration: 0.5 }), { code: 'inputs' });
  assert.throws(() => solve({ mass: 6, concentration: 0 }), { code: 'positive' });
  assert.throws(() => solve({ mass: 6, volume: 0 }), { code: 'positive' });
});

test('a per-portion mass and a final concentration with volume give identical results', () => {
  const base = { mass: 6, volume: 12 };
  const byMass = aliquot({ ...base, portion: '0.07' });
  const byConcentration = aliquot({ ...base, target: 0.1, finalVolume: 0.7 });
  assert.deepEqual(byMass, byConcentration);
  assert.deepEqual(values(byMass), {
    concentration: '0.5', portion: '0.07', draw: '0.14', count: '85', remainder: '0.1', runs: null,
  });
  assert.throws(() => aliquot({ ...base, target: 0.1 }), { code: 'inputs' });
  assert.throws(() => aliquot({ ...base, target: 0.1, portion: 2 }), { code: 'inputs' });
  assert.throws(() => aliquot({ ...base, target: 0.501, finalVolume: 1 }), { code: 'target' });
});

test('complete counts use exact arithmetic, account for loss, and floor runs separately', () => {
  const base = { mass: '0.3', volume: '0.3', portion: '0.1' };
  equal(aliquot(base).count, 3);
  equal(aliquot(base).remainder, 0);
  equal(aliquot({ ...base, loss: '1e-30' }).count, 2);
  equal(aliquot({ ...base, loss: '0.3' }).count, 0);
  equal(aliquot({ ...base, portion: 1 }).remainder, 0.3);
  const noninteger = aliquot({ mass: 6, volume: 12, portion: 0.07, replicates: 4, loss: '0.3' });
  equal(noninteger.count, 83);
  equal(noninteger.runs, 20);
  equal(noninteger.remainder, 0.08);
  assert.throws(() => aliquot({ ...base, loss: 0.301 }), { code: 'loss' });
  assert.throws(() => aliquot({ ...base, replicates: 2.1 }), { code: 'integer' });
  assert.throws(() => aliquot({ ...base, portion: 0 }), { code: 'positive' });
});

test('partial final runs do not change the number of complete portions', () => {
  const result = aliquot({ mass: 6, volume: 12, portion: '0.07', replicates: 4 });
  equal(result.count, 85);
  equal(result.runs, 21);
  equal(result.remainder, '0.1');
});
