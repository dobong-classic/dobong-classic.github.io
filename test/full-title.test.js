import assert from 'node:assert/strict';
import test from 'node:test';
import { isCut, noteTop } from '../src/full-title.js';

test('곡명이 줄었을 때만 쪽지를 보인다', () => {
  const whole = { scrollWidth: 300, clientWidth: 300, scrollHeight: 54, clientHeight: 54 };
  assert.equal(isCut(whole), false);
  assert.equal(isCut({ ...whole, scrollWidth: 420 }), true); // 한 줄로 자른 곡명
  assert.equal(isCut({ ...whole, scrollHeight: 81 }), true); // 두 줄로 자른 곡명
});

test('쪽지는 곡명 아래에, 화면 아래로 넘치면 위에 둔다', () => {
  assert.equal(noteTop({ top: 100, bottom: 150 }, 80, 800), 154);
  assert.equal(noteTop({ top: 700, bottom: 750 }, 80, 800), 616);
});

test('플레이어의 쪽지는 넘쳐도 영상이 있는 위로 올라가지 않는다', () => {
  assert.equal(noteTop({ top: 700, bottom: 750 }, 80, 800, true), 754);
});
