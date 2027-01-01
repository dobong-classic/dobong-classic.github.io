import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countGone, findTargets, mergeSongs, pickTargets } from '../scripts/lib/daily.js';

const line = (id, rest = {}) => ({ id, composer: ['mozart'], form: 'piano', instruments: [], by: 'duet', ...rest });
const held = (id, rest = {}) => line(id, { composer: null, form: null, review: true, by: 'gemini', ...rest });
const source = (...ids) => ({ items: ids.map((id) => ({ id, embeddable: true })) });

test('새 곡과 Gemini가 남긴 분류 대기 곡만 묻는다', () => {
  const songs = [line('a'), held('b'), held('c', { by: 'duet' }), held('gone')];
  assert.deepEqual(findTargets(source('a', 'b', 'c', 'new'), songs), { added: ['new'], waiting: ['b'] });
});

test('새 곡을 먼저 묻고, 남는 자리에서 분류 대기 곡을 날마다 돌아가며 묻는다', () => {
  const targets = { added: ['n1', 'n2'], waiting: ['w1', 'w2', 'w3', 'w4', 'w5'] };
  assert.deepEqual(pickTargets(targets, { retry: false, max: 4 }), ['n1', 'n2']);
  assert.deepEqual(pickTargets(targets, { retry: true, max: 4, day: 0 }), ['n1', 'n2', 'w1', 'w2']);
  assert.deepEqual(pickTargets(targets, { retry: true, max: 4, day: 2 }), ['n1', 'n2', 'w5', 'w1']);
  const seen = new Set([0, 1, 2].flatMap((day) => pickTargets(targets, { retry: true, max: 4, day })));
  assert.equal(seen.size, 7, '사흘이면 모두 한 번씩 묻는다');
  assert.deepEqual(pickTargets(targets, { retry: true, max: 1 }), ['n1']);
  assert.deepEqual(pickTargets(targets, { retry: true, max: 15 }).length, 7);
});

test('새 곡은 끝에 더하고, 확인된 분류 대기 곡만 그 자리에서 바꾼다', () => {
  const songs = [line('a'), held('b'), held('c'), line('d', { by: 'person' })];
  const made = [line('b', { by: 'gemini' }), held('c', { form: 'opera' }), line('d', { by: 'gemini', form: 'opera' }), held('e')];
  const r = mergeSongs(songs, made);
  assert.deepEqual(r.songs, [line('a'), line('b', { by: 'gemini' }), held('c'), line('d', { by: 'person' }), held('e')]);
  assert.deepEqual([r.added, r.resolved], [1, 1]);
});

test('올라가 있는 페이지에서 빠져야 할 영상을 센다', () => {
  const page = { songs: [{ id: 'a', embeddable: true }, { id: 'b', embeddable: true }, { id: 'c', embeddable: false }] };
  assert.equal(countGone(page, source('a', 'b', 'c', 'new')), 0);
  assert.equal(countGone(page, source('a', 'c')), 1);
  assert.equal(countGone(page, { items: [{ id: 'a', embeddable: false }, { id: 'b', embeddable: true }, { id: 'c', embeddable: false }] }), 1);
});
