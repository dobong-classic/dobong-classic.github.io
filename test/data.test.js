import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contains, koreanComposer, suggest } from '../scripts/lib/classify.js';
import { loadData, parseSongs, validateComposers } from '../scripts/lib/data.js';
import { buildPlaylist, shrinkProblem } from '../scripts/lib/playlist.js';
import { fetchPlaylist, koreanDate, seconds } from '../scripts/lib/youtube.js';
import { addedText, byLetter, composerCounts, deployedText, describe, isEmpty, facetCounts, fromHash, lastAdded, matches, nameComposers, search, searchText, toHash, updatedText } from '../src/catalog.js';

const { dict, errors } = loadData();
const guess = (title) => suggest('00000000000', title, dict).song;

test('저장소의 데이터가 형식에 맞는다', () => assert.deepEqual(errors, []));

test('작곡가 이름이 든 단체 이름에 속지 않는다', () => {
  assert.equal(guess('Netherlands Bach Society').composer, null);
  assert.deepEqual(guess('Skaters Waltz, Les Patineurs Valse, Johann-Strauss-Orchester Frankfurt').composer, ['waldteufel']);
  assert.deepEqual(guess('Mozart: Piano Sonata No. 12 K. 332 - Mozartwoche').composer, ['mozart']);
  assert.equal(guess('Chopin Nocturne, Mozartwoche').composer.includes('mozart'), false);
  assert.equal(contains('바흐', '오펜바흐'), false);
  assert.equal(guess("Aida Garifullina - RACHMANINOV Siren & Zdes' khorosho!").form, null);
});

test('C. P. E. 바흐를 J. S. 바흐로 세지 않는다', () => {
  assert.deepEqual(guess('CPE Bach / Sonata in A minor for flute solo').composer, ['cpe-bach']);
});

test('재작곡은 둘 다 넣고 사람이 보게 한다', () => {
  const s = guess('Max Richter - Vivaldi - Four Seasons Recomposed, Spring');
  assert.deepEqual([...s.composer].sort(), ['max-richter', 'vivaldi']);
  assert.equal(s.review, true);
});

test('"○○○ 작곡" 표기에서 한국 작곡가를 찾는다', () => {
  const known = { ...dict, composers: dict.composers.filter((c) => c.id !== 'min-yuri') };
  const r = suggest('00000000000', '봄밤 - 구준회 작시, 민유리 작곡, 소프라노 김순영', known);
  assert.equal(r.newComposer.ko, '민유리');
  assert.deepEqual(r.song, { id: '00000000000', composer: ['min-yuri'], form: 'korean-song', instruments: ['voice'], by: 'rule' });
  assert.equal(koreanComposer('오병희').id, 'oh-byeonghui');
});

test('편성', () => {
  const cases = {
    'Carmen - Ouverture': 'orchestral',
    'Carmen: "Près des remparts de Séville" (Elina Garanca)': 'opera',
    'Mozart - Piano Concerto No.22 in Eb major': 'concerto',
    'Mozart: Piano Sonata No. 12 K. 332': 'piano',
    'Mozart Oboe Quartet in F Major, K. 370': 'chamber',
    'Bach - Aus Liebe from St Matthew Passion BWV 244': 'choral',
    'Bach - Orchestral Suite no. 3 in D major BWV 1068': 'orchestral',
    '베토벤 합창 교향곡 4악장': 'orchestral',
    "독일에서 부르는 독일가곡 'Widmung'": 'song',
  };
  for (const [title, form] of Object.entries(cases)) assert.equal(guess(title).form, form, title);
});

test('확신이 없으면 비우고 review로 남긴다', () => {
  assert.deepEqual(guess('Aprile, Luciano Pavarotti'), { id: '00000000000', composer: null, form: null, instruments: [], review: true, by: 'rule' });
});

test('형식이 틀린 줄을 잡는다', () => {
  const good = { id: 'EqRcI3NmoQQ', composer: ['waldteufel'], form: 'orchestral', instruments: [], by: 'rule' };
  const line = (change) => JSON.stringify({ ...good, ...change });
  const count = (...lines) => parseSongs(lines.join('\n'), dict).errors.length;
  assert.equal(count(line({})), 0);
  assert.equal(count(line({ composer: null, review: true })), 0);
  assert.equal(count(line({ composer: [] })), 0);
  assert.equal(count('{"id":'), 1);
  assert.equal(count(line({}), line({})), 1, '중복');
  assert.equal(count(line({ id: 'short' })), 1);
  assert.equal(count(line({ composer: ['nobody'] })), 1);
  assert.equal(count(line({ composer: 'waldteufel' })), 1);
  assert.equal(count(line({ form: 'jazz' })), 1);
  assert.equal(count(line({ era: '현대' })), 1);
  assert.equal(count(line({ by: 'robot' })), 1);
  assert.equal(count(line({ title: '유튜브 제목' })), 1, '제목은 저장소에 넣지 않는다');
  assert.ok(validateComposers({ composers: [{ id: 'x', ko: '엑스', en: 'X', era: '미래', aliases: ['x'] }] }).length);
});

// ---------- API 응답을 흉내 낸 2,400곡 ----------

const vid = (i) => `v${String(i).padStart(10, '0')}`;

function fakeYouTube(n) {
  const requests = [];
  const items = Array.from({ length: n }, (_, i) => ({
    snippet: {
      publishedAt: `${2019 + (i % 8)}-12-31T16:00:00Z`,
      title: i === 5 ? 'Deleted video' : i === 6 ? 'Private video' : `Mozart Symphony No. ${i}`,
      channelTitle: 'PLAYLIST-OWNER',
      videoOwnerChannelTitle: `Channel ${i}`,
      resourceId: { videoId: vid(i) },
    },
  }));
  items.push(items[0]); // 같은 영상이 두 번
  const video = (id) => {
    const i = Number(id.slice(1));
    if (i === 5 || i === 6 || i === 7) return null; // 7은 제목은 있지만 영상이 없다
    return {
      id,
      contentDetails: {
        duration: 'PT1H2M3S',
        ...(i === 11 && { regionRestriction: { blocked: ['KR'] } }),
        ...(i === 12 && { regionRestriction: { allowed: ['US'] } }),
        ...(i === 13 && { regionRestriction: { blocked: ['US'] } }),
      },
      status: { embeddable: i !== 10, madeForKids: i === 20 },
    };
  };
  const fetchFn = async (url, options) => {
    requests.push({ url, options });
    const u = new URL(url);
    const body = u.pathname.endsWith('playlistItems')
      ? (() => {
        const start = Number(u.searchParams.get('pageToken') ?? 0);
        return { items: items.slice(start, start + 50), ...(start + 50 < items.length && { nextPageToken: String(start + 50) }) };
      })()
      : { items: u.searchParams.get('id').split(',').map(video).filter(Boolean) };
    return { ok: true, json: async () => body };
  };
  return { fetchFn, requests };
}

test('API에서 2,400곡을 모두 받아 나누어 센다', async () => {
  const { fetchFn, requests } = fakeYouTube(2400);
  const source = await fetchPlaylist({ key: 'SECRET-KEY', playlistId: 'PL', fetchFn });
  const playlist = buildPlaylist(source, [{ id: vid(1), composer: ['mozart'], form: 'orchestral', instruments: [], by: 'rule' }], dict);

  assert.deepEqual(playlist.counts, { total: 2399, playable: 2393, unavailable: 5, hidden: 0, notEmbeddable: 1, review: 2393 });
  assert.equal(source.madeForKids, 1);
  assert.equal(requests.length, 49 + 48);
  assert.ok(requests.every((r) => !r.url.includes('SECRET-KEY')), '키가 주소에 들어가지 않는다');

  const out = JSON.stringify(playlist);
  assert.ok(!out.includes('PLAYLIST-OWNER') && !out.includes('SECRET-KEY'));
  assert.deepEqual(playlist.songs[1], {
    id: vid(1), title: 'Mozart Symphony No. 1', addedAt: '2021-01-01', embeddable: true,
    composer: ['mozart'], form: 'orchestral', era: ['고전'],
  });
});

test('API 오류 메시지에 키가 나오지 않는다', async () => {
  const fetchFn = async () => ({ ok: false, status: 403, json: async () => ({ error: { errors: [{ reason: 'quotaExceeded' }] } }) });
  await assert.rejects(fetchPlaylist({ key: 'SECRET-KEY', playlistId: 'PL', fetchFn }), (e) => e.message.includes('quotaExceeded') && !e.message.includes('SECRET-KEY'));
});

test('목록이 비거나 크게 줄면 빌드를 멈춘다', () => {
  const songs = Array.from({ length: 10 }, (_, i) => ({ id: vid(i) }));
  const source = (n) => ({ items: [{}], listedIds: songs.slice(0, n).map((s) => s.id) });
  assert.equal(shrinkProblem(source(9), songs, 0.9), null);
  assert.match(shrinkProblem(source(8), songs, 0.9), /80\.0%/);
  assert.match(shrinkProblem({ items: [], listedIds: [] }, songs, 0.9), /하나도 없다/);
});

test('길이와 날짜', () => {
  assert.equal(seconds('PT4M13S'), 253);
  assert.equal(seconds('P0D'), 0);
  assert.equal(koreanDate('2026-12-30T15:00:00Z'), '2026-12-31');
});

test('네 기준으로 고르면 교집합이고, 주소로 같은 묶음이 열린다', () => {
  const song = (id, composer, form, era, addedAt) => ({ id, composer, form, era: [era], addedAt });
  const songs = [
    song('1', ['mozart'], 'concerto', '고전', '2025-03-01'),
    song('2', ['mozart'], 'concerto', '고전', '2026-03-01'),
    song('3', ['mozart'], 'piano', '고전', '2026-03-01'),
    song('4', ['bach'], 'concerto', '바로크와 그 이전', '2026-03-01'),
  ];
  const filter = { composer: 'mozart', form: 'concerto', era: 'classical', year: '2026' };
  assert.deepEqual(songs.filter((s) => matches(s, filter)).map((s) => s.id), ['2']);
  assert.equal(facetCounts(songs, filter, 'year').get('2025'), 1);
  assert.equal(toHash({ composer: 'mozart' }), '#composer=mozart');
  assert.deepEqual(fromHash(toHash(filter), songs), filter);
  assert.deepEqual(fromHash('#composer=nobody&era=classical', songs), { era: 'classical' });
});

test('시대를 작곡가로 나눌 때 그 시대의 작곡가만 센다', () => {
  const [baroque, romantic, modern] = ['바로크와 그 이전', '낭만', '근현대'];
  const composers = { bach: { era: baroque }, gounod: { era: romantic }, faure: { era: romantic } };
  const songs = [
    { composer: ['bach'], era: [baroque] },
    { composer: ['bach', 'gounod'], era: [baroque, romantic] },
    { composer: ['faure'], era: [modern] }, // 곡에만 시대를 따로 적었다.
  ];
  const ids = (filter) => Object.fromEntries(composerCounts(songs, filter, composers));
  assert.deepEqual(ids({ era: 'romantic' }), { gounod: 1 });
  assert.deepEqual(ids({ era: 'baroque' }), { bach: 2 });
  assert.deepEqual(ids({ era: 'modern' }), { faure: 1 });
  assert.deepEqual(ids({ year: undefined }), { bach: 2, gounod: 1, faure: 1 });
  assert.equal(songs.filter((s) => matches(s, { composer: 'bach', era: 'romantic' })).length, 1); // 이미 보낸 링크는 그대로 열린다.
});

test('검색 결과도 분류처럼 이름과 주소를 가진다', () => {
  const filter = fromHash('#find=%20%ED%94%BC%EB%A6%AC%20%20%EB%8F%85%EC%A3%BC&all=1', []);
  assert.deepEqual(filter, { find: '피리 독주' });
  assert.equal(isEmpty(filter), false);
  assert.equal(describe(filter, {}), '‘피리 독주’ 검색 결과');
  assert.deepEqual(fromHash(toHash({ find: 'R&B #1 100%' }), []), { find: 'R&B #1 100%' });
  assert.deepEqual(fromHash('#find=%20', []), {});
});

test('한글, 영문, 악센트 없는 철자로 찾는다', () => {
  const names = { dvorak: { ko: '드보르자크', en: 'A. Dvořák', aliases: ['드보르작'] } };
  const songs = [{ title: 'Symphony No. 9', composer: ['dvorak'] }];
  for (const q of ['dvorak', 'Dvořák', '드보르작', 'symphony 드보르자크']) {
    assert.equal(search(songs, q, (s) => searchText(s, names)).length, 1, q);
  }
  assert.equal(search(songs, 'mozart', (s) => searchText(s, names)).length, 0);
});

test('작곡가 이름: 외국은 영어 성, 우리나라는 한글, 성이 겹치면 이름까지', () => {
  const names = ['L. van Beethoven', 'R. Schumann', 'C. Schumann', 'Johann Strauss', 'R. Strauss', 'E. De Curtis', 'R. Vaughan Williams', 'A. Dvořák', 'Vangelis', 'É. Lalo', '김효근', 'J.-P. Rameau'];
  const c = nameComposers(Object.fromEntries(names.map((en) => [en, { en, ko: en }])));
  assert.deepEqual(names.map((n) => c[n].name), ['Beethoven', 'R. Schumann', 'C. Schumann', 'Johann Strauss', 'R. Strauss', 'De Curtis', 'Vaughan Williams', 'Dvořák', 'Vangelis', 'Lalo', '김효근', 'Rameau']);
  const groups = byLetter(names, c);
  assert.deepEqual(groups.map(([k]) => k), ['B', 'D', 'L', 'R', 'S', 'V', '우리나라 작곡가']);
  assert.deepEqual(groups[4][1], ['C. Schumann', 'R. Schumann', 'Johann Strauss', 'R. Strauss']);
});

test('페이지에서 빼기로 한 영상은 목록에 넣지 않는다', () => {
  const item = (n) => ({ id: vid(n), title: `t${n}`, channel: '', sec: 60, addedAt: '2026-12-22', embeddable: true });
  const songs = [{ id: vid(1), composer: null, form: null, instruments: [], hide: true, by: 'person' }];
  const playlist = buildPlaylist({ fetchedAt: '2026-12-22T00:00:00Z', items: [item(1), item(2)], unavailable: 0 }, songs, dict);
  assert.deepEqual(playlist.songs.map((s) => s.id), [vid(2)]);
  assert.equal(playlist.counts.hidden, 1);
});

test('대문의 업데이트 날짜는 마지막 곡이 추가된 날이다', () => {
  const songs = [{ addedAt: '2026-12-31' }, { addedAt: '2027-01-01' }, { addedAt: null }, { addedAt: '2019-05-02' }];
  assert.equal(lastAdded(songs), '2027-01-01');
  assert.equal(updatedText('2027-01-01'), '1월 1일 금요일 업데이트');
});

test('곡마다 재생목록에 추가된 날을 적는다', () => {
  assert.equal(addedText('2019-05-02'), '2019년 5월 2일');
});

test('배포 시각은 한국 시각으로, 24시간제로 적는다', () => {
  assert.equal(deployedText('2027-01-01T11:15:59Z'), '(1월 1일 20:15 배포)');
  assert.equal(deployedText('2027-01-01T15:05:00Z'), '(1월 2일 00:05 배포)');
});
