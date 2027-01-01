import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData, parseSongs } from '../scripts/lib/data.js';
import { createGemini } from '../scripts/lib/gemini.js';
import { aboutWork, classifyVideo, FORM_CHECK_TEXT, judge, newComposer, questionInput, SCHEMA, systemText } from '../scripts/lib/judge.js';
import { fetchComments, fetchDetails, searchTexts } from '../scripts/lib/youtube.js';

const { dict } = loadData();
const ID = '00000000000';
const person = (id, given_en, surname_en, name_ko, rest = {}) => ({ id, given_en, surname_en, name_ko, korean: false, era: '고전', ...rest });
const MOZART = person('mozart', 'Wolfgang Amadeus', 'Mozart', '모차르트');
const answer = (change = {}) => ({
  kind: 'composed', work: 'Sonata K. 332', composers: [MOZART], composer_sure: 'certain', composer_evidence: ['description', 'video'],
  form: 'piano', form_sure: 'certain', instruments: ['piano'], ...change,
});
const video = (change = {}) => ({ id: ID, title: 'Sonata', channel: '', description: 'W. A. Mozart: Sonata K. 332', comments: [], sec: 300, public: true, ...change });
const verdict = (a, v, options) => judge(video(v), answer(a), dict, options);

test('모두 확인된 답은 분류표의 한 줄이 된다', () => {
  const r = verdict();
  assert.deepEqual(r.song, { id: ID, composer: ['mozart'], form: 'piano', instruments: ['piano'], by: 'gemini' });
  assert.deepEqual(r.why, []);
});

test('확인하지 못한 작곡가는 비우고 review로 남긴다', () => {
  const held = {
    '모델이 확신하지 못함': [{ composer_sure: 'likely' }],
    '제목만 보고 답함': [{ composer_evidence: ['title'] }, { title: 'Mozart Sonata' }],
    '받지 않은 댓글을 근거로 듦': [{ composer_evidence: ['comments'] }],
    '딸린 글 어디에도 이름이 없음': [{}, { description: '아름다운 연주' }],
    '작곡가가 비어 있음': [{ composers: [] }],
    '모름': [{ kind: 'unknown', composers: [] }],
    '음악이 아님': [{ kind: 'not-music', composers: [] }],
  };
  for (const [name, [a, v]] of Object.entries(held)) {
    const { song, why, newComposers } = verdict(a, v);
    assert.equal(song.composer, null, name);
    assert.equal(song.review, true, name);
    assert.ok(why.length, name);
    assert.ok(!song.hide, '빼는 것은 사람이 정한다 (D5)');
    assert.deepEqual(newComposers, []);
  }
  assert.equal(verdict({ composer_evidence: ['video'] }, {}, { withVideo: false }).song.review, true, '영상을 못 보았으면 영상을 근거로 치지 않는다');
});

const LIST = ['음악회 2000년 1월 1일', '1. 첫 노래 (모차르트 곡)', '2. 둘째 노래 (비제 곡)', '3. 셋째 노래 (푸치니 곡) 앵콜', '넷째 노래'].join('\n');

test('음악회 순서에서 다른 곡의 줄에 적힌 이름은 근거로 치지 않는다', () => {
  const at = (title, work) => verdict({ work }, { title, description: LIST }).song;
  assert.equal(at('첫 노래 실황', '첫 노래').composer?.[0], 'mozart');
  assert.deepEqual([at('넷째 아리랑', '넷째 아리랑').composer, at('넷째 아리랑', '넷째 아리랑').review], [null, true]);
  assert.ok(!aboutWork({ title: '앵콜곡', description: '순서 1.가곡(모차르트 곡) 2.나무(비제 곡) 3.다리(푸치니 곡) 앵콜곡 저녁', comments: [] }, '').match(/비제|푸치니/), '줄바꿈이 없는 순서도 나눈다');
  const plain = { title: 'Sonata', description: '1. Allegro\nby W. A. Mozart', comments: [] };
  assert.equal(aboutWork(plain, ''), 'Sonata\n1. Allegro\nby W. A. Mozart', '목록이 아닌 글은 그대로 본다');
});

const SAME_FORM = { form: 'piano', sure: 'certain' };
const second = (change = {}) => ({ kind: 'composed', composers: [MOZART], sure: 'certain', ...change });
const BIZET = { given_en: 'Georges', surname_en: 'Bizet', name_ko: '비제' };

test('두 번 물은 답이 다르면 이름이 이 곡에 붙어 있는 쪽을 따르고, 가를 수 없으면 비운다', () => {
  const composer = (check, v, a) => verdict(a, v, { check }).song.composer;
  const bizet = second({ composers: [BIZET] });
  assert.deepEqual(composer(second()), ['mozart']);
  assert.deepEqual(composer(bizet), ['mozart'], '곡명과 같은 줄에 모차르트가 있다');
  assert.equal(composer(bizet, { description: '모차르트 곡집' }), null, '이름이 곡명과 떨어져 있다');
  assert.equal(composer(bizet, { description: 'W. A. Mozart: Sonata K. 332. 비제의 편곡' }), null, '두 이름이 모두 있다');
  assert.deepEqual(composer(bizet, { title: 'Bizet: Sonata', description: '아름다운 연주' }), ['bizet'], '두 번째 답의 이름만 있다');
  assert.equal(composer(second({ kind: 'traditional', composers: [] }), { description: '아름다운 연주' }), null);
  assert.deepEqual(composer(second({ composers: [BIZET], sure: 'likely' })), ['mozart'], '확실하지 않은 두 번째 답은 쓰지 않는다');
  assert.equal(composer(second(), { description: '아름다운 연주' }), null, '두 답이 같아도 딸린 글에 이름이 없으면 비운다');
  for (const bad of [{}, [], 'x', { kind: 'composed', sure: 'certain' }]) assert.doesNotThrow(() => composer(bad));
});

test('덜 확실한 답은 두 번째 답과 딸린 글이 모두 받쳐 줄 때만 적는다', () => {
  const composer = (check, v, a) => verdict(a, v, { check }).song.composer;
  const likely = { composer_sure: 'likely' };
  assert.deepEqual(composer(second(), {}, likely), ['mozart']);
  assert.equal(composer(second(), { description: '연주' }, likely), null);
  assert.equal(composer(null, {}, likely), null);
  const titleOnly = { composer_evidence: ['title'] };
  assert.equal(composer(null, { title: 'Mozart Sonata' }, titleOnly), null, '제목만 보고 정하지 않는다');
  assert.equal(composer(second(), { title: 'Sonata', description: '' }, titleOnly), null);
  assert.equal(composer(second(), { title: 'Mozart Sonata', description: '' }, titleOnly), null, '두 답이 같아도 제목만으로는 적지 않는다');
  const search = ['Mozart Sonata K. 332', '모차르트 Sonata K. 332'];
  assert.deepEqual(verdict(titleOnly, { title: 'Mozart Sonata', description: '' }, { check: second(), search }).song.composer, ['mozart'], '다른 영상에서 근거를 찾으면 적는다');
});

test('글만으로 가를 수 없으면 같은 곡의 다른 영상들이 적은 작곡가를 본다', () => {
  const composer = (search, check = null) => verdict({}, { description: '연주' }, { check, search }).song.composer;
  const films = (...names) => names.map((n) => `${n} Sonata K. 332 실황`);
  assert.equal(verdict({}, { description: '연주' }).needSearch, true);
  assert.deepEqual(composer(films('Mozart', 'W. A. Mozart', '')), ['mozart']);
  assert.equal(composer(films('Mozart', '')), null, '한 편으로는 믿지 않는다');
  assert.equal(composer(films('Mozart', 'Mozart', 'Haydn')), null, '다른 사람도 적혀 있다');
  assert.equal(composer(['Mozart Requiem', 'Mozart Requiem', 'Mozart Requiem']), null, '다른 곡의 영상은 세지 않는다');
  const bizet = second({ composers: [BIZET] });
  assert.deepEqual(composer(films('Mozart', 'Mozart', 'Mozart'), bizet), ['mozart']);
  assert.deepEqual(composer(films('Bizet', 'Bizet', '비제'), bizet), ['bizet']);
  assert.equal(composer(films('Bizet', 'Mozart', 'Bizet', 'Mozart'), bizet), null);
  assert.equal(composer([], bizet), null);
  assert.deepEqual(composer(films('Haydn', 'Haydn', 'Haydn'), bizet), ['haydn'], '두 답이 모두 틀려도 세 편이 같은 사람을 적었다');
  assert.equal(composer(films('Haydn', 'Haydn'), bizet), null);
  const korean = verdict({}, { description: '연주' }, { check: bizet, search: films('박아무 시, 홍길동 곡', '작곡: 홍길동', '홍길동 작곡', '최고의 곡') });
  assert.deepEqual([korean.newComposers.map((c) => c.ko), korean.song.review], [['홍길동'], undefined]);
});

test('편성의 두 답이 다르면 영상을 다시 들은 답과 같은 쪽을 따르고, 피아노만 쓰면 둘이 쳐도 piano다', () => {
  const form = (formCheck, a, formTie) => verdict(a, {}, { formCheck, formTie }).song.form;
  assert.equal(form({ form: 'piano', sure: 'certain' }), 'piano');
  assert.equal(form({ form: 'concerto', sure: 'certain' }), null);
  const other = { form: 'concerto', sure: 'likely' };
  const tie = (f, rest = {}) => ({ form: f, sure: 'certain', singing: false, ...rest });
  assert.equal(form(other), null);
  assert.equal(verdict({}, {}, { formCheck: other }).needTie, true);
  assert.equal(form(other, {}, tie('concerto')), 'concerto');
  assert.equal(form(other, {}, tie('piano')), 'piano');
  assert.equal(form(other, {}, tie('chamber')), null, '셋이 모두 다르다');
  assert.equal(form(other, {}, tie('concerto', { sure: 'likely' })), null);
  assert.equal(form(other, {}, tie('concerto', { singing: true })), null, '노래인데 협주곡이라고 한다');
  assert.equal(form({ form: 'unknown', sure: 'certain' }), 'piano');
  assert.equal(form(null, { form: 'chamber' }), 'piano');
  assert.equal(form(null, { form: 'chamber', instruments: ['piano', 'cello'] }), 'chamber');
});

test('성이 같은 두 사람 가운데 제목에 이름까지 적힌 사람과 다르면 비운다', () => {
  const less = { ...dict, composers: dict.composers.filter((c) => c.id !== 'carl-stamitz') };
  const johann = person('johann-stamitz', 'Johann', 'Stamitz', '요한 슈타미츠');
  const carl = { given_en: 'Carl', surname_en: 'Stamitz', name_ko: '카를 슈타미츠' };
  const r = judge(video({ title: 'Carl Stamitz: Concerto', description: '' }), answer({ composers: [johann] }), less, { check: second({ composers: [carl] }) });
  assert.equal(r.song.composer, null);
  assert.deepEqual(judge(video({ title: 'Carl Stamitz: Concerto', description: '' }), answer({ composers: [johann] }), dict, { check: second({ composers: [carl] }) }).song.composer, ['carl-stamitz']);
});

test('편성만 모르면 작곡가는 남기고 편성을 비운다', () => {
  for (const a of [{ form_sure: 'likely' }, { form: 'unknown' }]) {
    const { song } = verdict(a);
    assert.deepEqual([song.composer, song.form, song.review], [['mozart'], null, true]);
  }
});

test('노래를 기악 편성으로 답하면 편성을 비운다', () => {
  const sung = (form) => verdict({ form, instruments: ['voice', 'piano'] }).song;
  for (const form of ['chamber', 'piano', 'solo', 'concerto']) assert.deepEqual([sung(form).form, sung(form).review], [null, true], form);
  for (const form of ['opera', 'song', 'korean-song', 'orchestral']) assert.deepEqual([sung(form).form, sung(form).review], [form, undefined], form);
});

test('메들리는 null, 전통곡은 []이고 review가 없다', () => {
  assert.deepEqual([verdict({ kind: 'medley', composers: [] }).song].map((s) => [s.composer, s.review]), [[null, undefined]]);
  assert.deepEqual(verdict({ kind: 'traditional', composers: [] }).song.composer, []);
});

test('id가 이름과 맞지 않으면 이름을 따른다', () => {
  assert.deepEqual(verdict({ composers: [{ ...MOZART, id: 'bach' }] }).song.composer, ['mozart']);
  const r = verdict({ composers: [person('bach', '', '', '홍길동', { korean: true })] }, { description: 'Sonata K. 332 홍길동 작곡' });
  assert.deepEqual([r.song.composer, r.newComposers[0].ko], [[r.newComposers[0].id], '홍길동']);
});

test('엉뚱한 모양의 답에도 멈추지 않고 비워 둔다', () => {
  for (const bad of [null, {}, [], 'x', { kind: 'composed', composers: [{}] }, { kind: 'composed', composers: 'mozart' }]) {
    const { song } = judge(video(), bad, dict);
    assert.equal(song.review, true);
    assert.deepEqual(parseSongs(JSON.stringify(song), dict).errors, []);
  }
});

test('성이 같은 작곡가를 이름의 머리글자로 가른다', () => {
  const who = (given, family, ko) => judge(video({ description: `${given} ${family}` }), answer({ composers: [person('', given, family, ko)] }), dict).song.composer;
  assert.deepEqual(who('Johann Sebastian', 'Bach', '요한 제바스티안 바흐'), ['bach']);
  assert.deepEqual(who('Carl Philipp Emanuel', 'Bach', '카를 필리프 에마누엘 바흐'), ['cpe-bach']);
  assert.equal(who('Johann Christian', 'Bach', '요한 크리스티안 바흐'), null, '사전에 없는 바흐를 J. S. 바흐로 적지 않는다');
  assert.equal(who('Johann Christian', 'Bach', '바흐'), null, '한글 이름이 성뿐이어도 같다');
  assert.deepEqual(who('Franz Joseph', 'Haydn', '프란츠 요제프 하이든'), ['haydn']);
  assert.deepEqual(who('Josef', 'Strauss', '요제프 슈트라우스'), ['josef-strauss']);
  const noJohann = { ...dict, composers: dict.composers.filter((c) => c.id !== 'johann-strauss') };
  assert.deepEqual(judge(video({ description: 'Johann Strauss' }), answer({ composers: [person('', 'Johann', 'Strauss', '요한 슈트라우스')] }), noJohann).song.composer, ['johann-strauss'], '머리글자가 같은 요제프로 적지 않고 새로 더한다');
  assert.deepEqual(who('Richard', 'Strauss', '슈트라우스'), ['r-strauss']);
  assert.deepEqual(who('Antonín', 'Dvořák', '드보르자크'), ['dvorak']);
});

test('사전에 없는 작곡가는 이름이 온전할 때만 새로 만든다', () => {
  const small = { ...dict, composers: dict.composers.filter((c) => c.id === 'mozart') };
  assert.deepEqual(newComposer(person('', 'Gabriel Urbain', 'Fauré', '포레', { era: '낭만' }), small),
    { id: 'faure', ko: '포레', en: 'G. U. Fauré', era: '낭만', aliases: ['gabriel urbain faure', '포레'] });
  assert.equal(newComposer(person('', 'Gabriel', 'Fauré', '가브리엘 포레', { surname_ko: '포레' }), small).ko, '포레', '성이 같은 사람이 없으면 한글은 성만 쓴다');
  assert.equal(newComposer(person('', '', '', '김효근', { korean: true }), small).ko, '김효근');
  assert.equal(newComposer(person('', 'Leopold', 'Mozart', '레오폴트 모차르트'), small), null, '성이 같으면 사람이 본다');
  assert.equal(newComposer(person('', 'X', '<script>', '엑스'), small), null);
  assert.equal(newComposer(person('', 'Gabriel', 'Fauré', ''), small), null);
});

test('성이 같은 사람이 있으면 두 답이 같은 이름을 말하고 사전의 사람과 분명히 다를 때만 더한다', () => {
  const jc = person('', 'Johann Christian', 'Bach', '요한 크리스티안 바흐');
  const agree = { composers: [{ given_en: 'Johann Christian', surname_en: 'Bach', name_ko: '요한 크리스티안 바흐' }] };
  assert.deepEqual(newComposer(jc, dict, agree), { id: 'jc-bach', ko: '요한 크리스티안 바흐', en: 'J. C. Bach', era: '고전', aliases: ['johann christian bach', '요한 크리스티안 바흐'] });
  assert.equal(newComposer(jc, dict, { composers: [{ given_en: '', surname_en: 'Bach' }] }), null, '두 번째 답에 이름이 없으면 더하지 않는다');
  assert.equal(newComposer(person('', 'Johann', 'Bach', '요한 바흐'), dict, { composers: [{ given_en: 'Johann', surname_en: 'Bach' }] }), null, 'J. S. 바흐일 수 있다');
  assert.equal(newComposer(jc, dict, null, 'Johann Christian Bach: Sinfonia')?.id, undefined, '가운데 이름이 끼면 글만으로는 확인하지 않는다');
  const less = { ...dict, composers: dict.composers.filter((c) => c.id !== 'johann-strauss') };
  assert.equal(newComposer(person('', 'Johann', 'Strauss II', '요한 슈트라우스'), less, null, 'Johann Strauss II: Walzer').en, 'Johann Strauss', '글에 이름이 그대로 있으면 확인된 것이다');
  const johann = newComposer(person('', 'Johann', 'Strauss', '요한 슈트라우스'), less, { composers: [{ given_en: 'Johann', surname_en: 'Strauss' }] });
  assert.deepEqual([johann.id, johann.en], ['johann-strauss', 'Johann Strauss'], '머리글자가 겹치면 이름을 다 쓴다');
  const karl = { ...dict, composers: [{ id: 'x', ko: '카를 아무개', en: 'C. Nobody', era: '고전', aliases: ['x'] }] };
  assert.equal(newComposer(person('', 'Karl', 'Nobody', '칼 아무개'), karl, { composers: [{ given_en: 'Karl', surname_en: 'Nobody' }] }), null, 'Carl과 Karl은 같은 이름으로 본다');
});

test('질문에는 답이 들어가지 않고, 영상은 앞의 10분만 보낸다', () => {
  const [words, clip] = questionInput(video({ sec: 5000 }), true);
  assert.deepEqual(Object.keys(JSON.parse(words.text.slice(words.text.indexOf('\n')))), ['title', 'channel', 'description', 'comments']);
  assert.deepEqual(clip.processing, { type: 'static', start_offset: '0s', end_offset: '600s' });
  assert.equal(questionInput(video(), false).length, 1);
});

// ---------- API 응답을 흉내 낸 것. 진짜 Gemini는 부르지 않는다 ----------

const reply = (value, status = 200) => ({ ok: status < 400, status, json: async () => value });
const done = (value) => reply({ status: 'completed', usage: { total_tokens: 100_000 }, steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(value) }] }] });

function fakeGemini(...replies) {
  const calls = [];
  const sleeps = [];
  const ask = createGemini({
    key: 'SECRET-KEY', model: 'm', perMinute: 10, tokensPerMinute: 200_000,
    fetchFn: async (url, options) => { calls.push({ url, ...options }); return replies.shift(); },
    sleep: async (sec) => { sleeps.push(sec); },
  });
  return { ask, calls, sleeps };
}

test('키는 헤더로만 보내고 질문을 저장하지 않게 한다', async () => {
  const { ask, calls, sleeps } = fakeGemini(done(answer()), done(second()), done(SAME_FORM), done(answer()), done(second()), done(SAME_FORM));
  const r = await classifyVideo(video(), dict, ask);
  assert.equal(r.song.composer[0], 'mozart');
  const body = JSON.parse(calls[0].body);
  assert.equal(calls[0].headers['x-goog-api-key'], 'SECRET-KEY');
  assert.ok(!calls[0].url.includes('SECRET-KEY') && !calls[0].body.includes('SECRET-KEY'));
  assert.equal(body.store, false);
  assert.equal(body.response_format.schema.type, 'object');
  assert.deepEqual(Object.keys(JSON.parse(JSON.parse(calls[1].body).input[0].text)), ['title', 'channel', 'work'], '두 번째 질문에는 첫 답의 작곡가를 알리지 않는다');
  assert.equal(r.tokens, 300_000);
  assert.ok(sleeps.every((x) => x === 30), '10만 토큰을 쓰면 30초 쉰다');
});

test('영상을 읽지 못하면 글만으로 한 번 더 묻는다', async () => {
  const { ask, calls } = fakeGemini(reply({}, 400), done(answer({ composer_evidence: ['video'] })), done(second()), done(SAME_FORM));
  const r = await classifyVideo(video({ description: '연주' }), dict, ask);
  assert.deepEqual(calls.map((c) => JSON.parse(c.body).input.length), [2, 1, 1, 1]);
  assert.equal(r.seen, false);
  assert.equal(r.song.review, true);
});

test('분당 한도는 기다려 다시 묻고, 하루 한도는 바로 멈춘다', async () => {
  const limit = (quotaId) => reply({ error: { details: [{ quotaId }, { retryDelay: '41s' }] } }, 429);
  const minute = fakeGemini(limit('GenerateRequestsPerMinute'), done(answer()), done(second()), done(SAME_FORM));
  await classifyVideo(video(), dict, minute.ask);
  assert.equal(minute.sleeps[0], 41);
  const day = fakeGemini(limit('GenerateRequestsPerDay'));
  await assert.rejects(classifyVideo(video(), dict, day.ask), { kind: 'day' });
});

test('오류 메시지에 키와 API가 보낸 문장이 나오지 않는다', async () => {
  const { ask } = fakeGemini(reply({ error: { message: 'bad key SECRET-KEY' } }, 403), reply({ error: { message: 'bad key SECRET-KEY' } }, 403));
  await assert.rejects(classifyVideo(video(), dict, ask), (e) => e.message === 'Gemini API 오류: request (HTTP 403)');
});

test('설명과 댓글을 받고, 댓글을 막아 둔 영상은 빈 목록으로 둔다', async () => {
  const fetchFn = async (url) => (url.includes('/videos?')
    ? reply({ items: [{ id: ID, snippet: { title: 't', channelTitle: 'c', description: 'd' }, contentDetails: { duration: 'PT1M' }, status: { privacyStatus: 'unlisted' } }] })
    : reply({ error: { errors: [{ reason: 'commentsDisabled' }] } }, 403));
  assert.deepEqual((await fetchDetails([ID], 'k', fetchFn)).get(ID), { id: ID, title: 't', channel: 'c', description: 'd', comments: [], sec: 60, public: false });
  assert.deepEqual(await fetchComments(ID, 'k', fetchFn), []);
  await assert.rejects(fetchComments(ID, 'k', async () => reply({ error: { errors: [{ reason: 'quotaExceeded' }] } }, 403)), /quotaExceeded/);
});

test('다른 영상을 찾을 때 그 영상 자신은 빼고, 실패하면 빈 목록으로 둔다', async () => {
  const fetchFn = async () => reply({ items: [{ id: { videoId: ID }, snippet: { title: '나', description: '' } }, { id: { videoId: 'x' }, snippet: { title: 'Bach &amp; Sons', description: 'd' } }] });
  assert.deepEqual(await searchTexts('q', ID, 'k', fetchFn), ['Bach & Sons d']);
  assert.deepEqual(await searchTexts('q', ID, 'k', async () => reply({}, 403)), []);
});

test('다시 묻는 질문이 실패해도 멈추지 않고, 가를 수 없을 때만 다른 영상을 찾는다', async () => {
  const asked = [];
  const run = (v) => classifyVideo(video(v), dict, fakeGemini(done(answer()), reply({}, 400), reply({}, 400)).ask, {
    find: async (q) => { asked.push(q); return ['Mozart Sonata K. 332', '모차르트 Sonata K. 332']; },
  });
  assert.deepEqual((await run()).song.composer, ['mozart']);
  assert.deepEqual(asked, []);
  const r = await run({ description: '연주' });
  assert.deepEqual([r.song.composer, r.searched, asked], [['mozart'], true, ['Sonata K. 332']]);
});

test('질문의 형식에 쓰는 값이 분류표의 값과 같다', () => {
  assert.ok(SCHEMA.properties.form.enum.includes('korean-song') && SCHEMA.properties.form.enum.includes('unknown'));
  for (const f of SCHEMA.properties.form.enum.filter((x) => x !== 'unknown')) for (const t of [systemText(dict), FORM_CHECK_TEXT]) assert.ok(t.includes(`- ${f}: `), f);
});
