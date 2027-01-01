import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Queue, shuffle } from '../src/queue.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `song${i}`);

// 시험 결과가 돌릴 때마다 달라지지 않게 정해진 난수를 쓴다.
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('2,400곡을 한 바퀴 도는 동안 모두 정확히 한 번씩 나온다', () => {
  const all = ids(2400);
  const q = new Queue();
  q.startShuffle(all);
  const heard = [q.current];
  while (heard.length < all.length) heard.push(q.next());
  assert.equal(new Set(heard).size, 2400);
  assert.deepEqual([...heard].sort(), [...all].sort());
});

test('다음 바퀴는 새로 섞고, 방금 들은 곡으로 시작하지 않는다', () => {
  for (let i = 0; i < 200; i += 1) {
    const q = new Queue(seeded(i));
    q.startShuffle(ids(3));
    q.next();
    const last = q.next();
    assert.notEqual(q.next(), last);
    assert.equal(new Set(q.order).size, 3);
  }
});

test('200곡 제한이 없다: 목록의 어느 구간이든 맨 앞에 나올 확률이 같다', () => {
  const n = 2400;
  const rounds = 12000;
  const all = Array.from({ length: n }, (_, i) => i);
  const random = seeded(20261230);
  const firstIn = new Array(12).fill(0); // 200곡씩 12구간
  let firstSong = 0;
  let lastSong = 0;
  for (let i = 0; i < rounds; i += 1) {
    const order = shuffle(all, random);
    firstIn[Math.floor(order[0] / 200)] += 1;
    // 1번 곡과 마지막 곡이 앞 200자리에 들어간 횟수
    if (order.indexOf(0) < 200) firstSong += 1;
    if (order.indexOf(n - 1) < 200) lastSong += 1;
  }
  const expected = rounds / 12;
  const chi2 = firstIn.reduce((sum, x) => sum + (x - expected) ** 2 / expected, 0);
  assert.ok(chi2 < 31.3, `카이제곱 ${chi2.toFixed(1)} (자유도 11, 유의수준 0.1%)`);
  const sigma = Math.sqrt(rounds * (1 / 12) * (11 / 12));
  assert.ok(Math.abs(firstSong - expected) < 4 * sigma, `1번 곡 ${firstSong}회, 기대 ${expected}회`);
  assert.ok(Math.abs(lastSong - expected) < 4 * sigma, `마지막 곡 ${lastSong}회, 기대 ${expected}회`);
});

test('제외한 곡은 건너뛰고, 모두 제외되면 null', () => {
  const q = new Queue();
  q.startInOrder(['a', 'b', 'c']);
  assert.equal(q.next(new Set(['b'])), 'c');
  assert.equal(q.prev(new Set(['b'])), 'a');
  assert.equal(q.next(new Set(['a', 'b', 'c'])), null);
});

test('순서대로 듣기는 고른 곡부터 시작하고 끝나면 처음으로 간다', () => {
  const q = new Queue();
  q.startInOrder(['a', 'b', 'c'], 'b');
  assert.deepEqual([q.current, q.next(), q.next()], ['b', 'c', 'a']);
});

test('저장한 셔플을 되살린다: 듣던 곡과 들은 곡은 그대로, 새 곡은 뒤에 섞인다', () => {
  const q = new Queue();
  q.startShuffle(ids(50));
  for (let i = 0; i < 20; i += 1) q.next();
  const saved = JSON.parse(JSON.stringify(q.save()));
  const heard = saved.order.slice(0, 20);
  const gone = [heard[3], saved.order[30]];
  const now = [...ids(50).filter((id) => !gone.includes(id)), 'new1', 'new2'];

  const r = new Queue();
  assert.ok(r.restore(saved, now));
  assert.equal(r.current, q.current);
  assert.deepEqual([...r.order].sort(), [...now].sort());
  assert.ok(r.order.indexOf('new1') > r.pos && r.order.indexOf('new2') > r.pos);
});

test('바뀐 것이 없으면 순서도 그대로 되살아난다', () => {
  const q = new Queue();
  q.startShuffle(ids(30));
  q.next();
  const r = new Queue();
  r.restore(q.save(), ids(30));
  assert.deepEqual(r.save(), q.save());
});

test('저장한 값이 깨져 있으면 되살리지 않는다', () => {
  assert.equal(new Queue().restore({ order: 'x' }, ['a']), false);
  assert.equal(new Queue().restore(null, ['a']), false);
});
