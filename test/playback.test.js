import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Playback } from '../src/playback.js';
import { Queue } from '../src/queue.js';

function setup(ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
  const calls = [];
  const notices = [];
  const queue = new Queue();
  queue.startInOrder(ids);
  const player = Object.fromEntries(['load', 'cue', 'play', 'pause'].map((k) => [k, (id) => calls.push(id ? `${k} ${id}` : k)]));
  const p = new Playback({ player, queue, onNotice: (n) => n && notices.push(n.type) });
  return { p, calls, notices, queue };
}

test('곡이 끝나면 다음 곡을 튼다', () => {
  const { p, calls } = setup();
  p.start();
  p.onState(1);
  p.onState(0);
  assert.deepEqual(calls, ['load a', 'load b']);
});

for (const code of [100, 101, 150]) {
  test(`오류 ${code}이면 알리고 다음 곡으로 가며, 이번 방문 동안 다시 틀지 않는다`, () => {
    const { p, calls, notices } = setup(['a', 'b', 'c']);
    p.start();
    p.onState(1);
    p.next();
    p.onError(code);
    assert.deepEqual(calls, ['load a', 'load b', 'load c']);
    assert.deepEqual(notices, ['skipped']);
    p.onState(1);
    p.next(); // 한 바퀴를 돌아 a
    p.next(); // b를 건너뛰고 c
    assert.deepEqual(calls.slice(3), ['load a', 'load c']);
  });
}

test('오류 5는 한 번 다시 시도하고, 또 나면 다음 곡으로 간다', () => {
  const { p, calls } = setup();
  p.start();
  p.onError(5);
  p.onError(5);
  assert.deepEqual(calls, ['load a', 'load a', 'load b']);
  assert.equal(p.blocked.size, 0);
});

test('오류 153이면 건너뛰지 않고 멈춘다', () => {
  const { p, calls, notices } = setup();
  p.start();
  p.onError(153);
  assert.deepEqual(calls, ['load a']);
  assert.deepEqual(notices, ['referrer']);
  assert.equal(p.halted, true);
});

test('다섯 곡이 이어서 실패하면 멈추고, 재생을 누르면 다시 시작한다', () => {
  const { p, calls, notices } = setup();
  p.start();
  for (let i = 0; i < 6; i += 1) p.onError(150);
  assert.deepEqual(calls, ['load a', 'load b', 'load c', 'load d', 'load e']);
  assert.equal(notices.at(-1), 'all-failed');
  p.toggle();
  assert.equal(p.halted, false);
  assert.equal(calls.length, 6);
});

test('중간에 한 곡이라도 재생되면 실패 횟수를 다시 센다', () => {
  const { p } = setup();
  p.start();
  for (let i = 0; i < 4; i += 1) p.onError(150);
  p.onState(1);
  p.onState(0);
  p.onError(150);
  assert.equal(p.halted, false);
});

test('자동 재생이 막히면 재생을 눌러 달라고 알린다', () => {
  const { p, notices } = setup();
  p.start();
  p.onAutoplayBlocked();
  assert.deepEqual(notices, ['press-play']);
});

test('이어 듣기는 소리를 내지 않고 준비만 한다', () => {
  const { p, calls } = setup();
  p.prepare();
  p.toggle();
  assert.deepEqual(calls, ['cue a', 'play']);
});

test('광고 때문에 끝났다는 신호가 두 번 와도 한 곡만 넘어간다', () => {
  const { p, calls } = setup();
  p.start();
  p.onState(-1); // 시작 전 광고
  p.onState(3);
  p.onState(1);
  p.onState(0);
  p.onState(0); // 끝 광고 뒤에 한 번 더 온 신호
  p.onState(-1);
  p.onState(1);
  p.onState(0);
  assert.deepEqual(calls, ['load a', 'load b', 'load c']);
});

test('멈춰 선 뒤에 다른 곡을 걸면 오류를 잊고 그 곡을 튼다', () => {
  const { p, calls, queue } = setup();
  p.prepare();
  p.onError(153);
  queue.startInOrder(['x', 'y']);
  p.prepare();
  p.toggle();
  assert.deepEqual(calls, ['cue a', 'cue x', 'play']);
  p.onState(1);
  p.onState(0);
  assert.equal(calls.at(-1), 'load y');
});

test('멈췄을 때와 시작 전에만 쉬는 상태이고, 곡이 넘어가는 사이는 아니다', () => {
  const { p } = setup();
  assert.equal(p.idle, true);
  p.start();
  assert.equal(p.idle, false);
  p.onState(1);
  p.onState(0);
  assert.equal(p.idle, false);
  p.onState(1);
  p.onState(2);
  assert.equal(p.idle, true);
  p.toggle();
  assert.equal(p.idle, false);
});
