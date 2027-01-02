import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inView, toCenter } from '../src/list.js';

const area = { top: 200, bottom: 800 }; // 위의 200은 핸드폰에서 플레이어가 가린다.
const row = (top) => ({ top, bottom: top + 100 });

test('플레이어에 가려진 줄은 보이는 줄로 치지 않는다', () => {
  assert.equal(inView(row(50), area), false);
  assert.equal(inView(row(150), area), true);
  assert.equal(inView(row(150), area, true), false);
  assert.equal(inView(row(700), area, true), true);
  assert.equal(inView(row(800), area), false);
});

test('찾아간 줄은 보이는 자리의 가운데에 놓인다', () => {
  assert.equal(toCenter(row(450), area), 0);
  assert.equal(toCenter(row(5450), area), 5000);
  assert.equal(toCenter(row(300), { top: 200, bottom: 250 }), 100);
});
