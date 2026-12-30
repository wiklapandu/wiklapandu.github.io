import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seasonOf } from '../src/data/seasons.ts';

test('every month has its season, from the first day to the last', () => {
  const year = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
  year.forEach((season, month) => {
    assert.equal(seasonOf(new Date(2027, month, 1)), season);
    assert.equal(seasonOf(new Date(2027, month + 1, 0, 23, 59, 59)), season);
  });
});
