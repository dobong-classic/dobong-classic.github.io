import { addedText, byLetter, cleanQuery, compareComposers, composerCounts, deployedText, describe, ERAS, FACETS, facetCounts, FORMS, fromHash, isEmpty, lastAdded, matches, nameComposers, NO_COMPOSER, search, searchText, toHash, updatedText } from './catalog.js';
import { isCut, showFullTitles } from './full-title.js';
import { inView, toCenter, VirtualList } from './list.js';
import { Playback } from './playback.js';
import { Queue } from './queue.js';
import { load, save } from './store.js';
import { createPlayer } from './youtube-player.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const phone = matchMedia('(max-width: 799px)');
const number = (n) => n.toLocaleString('ko-KR');

let data;
let songs; // 여기서 들을 수 있는 곡. 곡 수는 모두 이것으로 센다.
let outside; // 유튜브에서만 들을 수 있는 곡
let byId;
let filter = {};
let visible = [];
let list;
let hideFullTitle = () => {};

const queue = new Queue();
let queueFilter = {}; // 지금 듣는 묶음의 분류
let player = null;
let connecting = false;

// 플레이어가 아직 없을 때 누른 것은 플레이어가 준비되면 이어서 한다.
const playback = new Playback({
  queue,
  player: {
    load: (id, at) => (player ? player.load(id, at) : connect(true)),
    cue: (id) => (player ? player.cue(id) : connect(false)),
    play: () => (player ? player.play() : connect(true)),
    pause: () => player?.pause(),
  },
  onChange: showNow,
  onNotice: showNotice,
});

const consented = () => load('consent') === true || consented.now === true;

// ---------- 플레이어 ----------

async function connect(autoplay) {
  if (!consented()) {
    document.documentElement.classList.remove('consented'); // 페이지를 연 뒤에 동의를 지웠으면 다시 묻는다.
    playback.started = false; // 누르기만 했고 아직 듣지 않았다.
    $('video').scrollIntoView({ block: 'nearest' });
    $('agree').focus();
    showNotice({ type: 'consent' });
    return;
  }
  if (connecting) return;
  connecting = true;
  const requested = queue.current;
  $('terms').hidden = true;
  const holder = el('div');
  $('video').replaceChildren(holder);
  const slow = setTimeout(() => showNotice({ type: 'slow' }), 12000);
  try {
    player = await createPlayer(holder, {
      videoId: requested,
      autoplay,
      onState: (s) => {
        clearTimeout(slow);
        playback.onState(s);
        keepScreenOn(s === 1);
      },
      onError: (code) => {
        clearTimeout(slow);
        playback.onError(code);
      },
      onAutoplayBlocked: () => {
        clearTimeout(slow);
        playback.onAutoplayBlocked();
      },
    });
    if (!autoplay) clearTimeout(slow);
    if (queue.current !== requested) {
      if (playback.started) player.load(queue.current);
      else player.cue(queue.current);
    }
  } catch {
    clearTimeout(slow);
    showNotice({ type: 'no-player' });
  } finally {
    connecting = false;
  }
}

function agree() {
  consented.now = true;
  save('consent', true);
  showNotice(null);
  hangNow();
  playback.start();
}

let wakeLock = null;
async function keepScreenOn(on) {
  if (!on) {
    wakeLock?.release();
    wakeLock = null;
  } else if (!wakeLock && navigator.wakeLock && document.visibilityState === 'visible') {
    wakeLock = await navigator.wakeLock.request('screen').catch(() => null);
    wakeLock?.addEventListener('release', () => { wakeLock = null; });
  }
}

const inKakao = /KAKAOTALK/i.test(navigator.userAgent);

const NOTICES = {
  consent: () => ['위의 "동의하고 듣기"를 누르면 재생합니다.'],
  'press-play': () => ['재생을 눌러 주세요.'],
  slow: () => ['재생이 시작되지 않으면 플레이어의 재생 버튼을 눌러 주세요.', 'browser'],
  skipped: ({ id, code }) => [`${code === 5 ? '재생 오류로' : code === 100 ? '없어진 영상이라' : code === 2 ? '영상 주소가 잘못되어' : '이 페이지에서 틀 수 없는 영상이라'} 건너뛰었습니다: ${byId.get(id)?.title ?? id}`],
  'all-failed': () => ['여러 곡이 이어서 재생되지 않아 멈췄습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.', 'retry', 'browser'],
  'no-player': () => ['유튜브 플레이어를 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.', 'retry', 'browser'],
  referrer: () => ['유튜브가 이 페이지의 주소를 확인하지 못해 멈췄습니다(오류 153). 다른 브라우저에서 열어 주세요.', 'retry', 'browser'],
  copied: () => ['링크를 복사했습니다. 카카오톡에 붙여 넣으세요.'],
  'copy-failed': () => ['링크를 복사하지 못했습니다. 주소창의 주소를 복사해 주세요.'],
};

let shownNotice = null;
function showNotice(notice, { keepSkipped = false } = {}) {
  if (!notice && keepSkipped && shownNotice?.type === 'skipped') return; // 건너뛴 이유는 다음 곡 동안 보인다.
  shownNotice = notice;
  if (!notice) {
    $('notice').replaceChildren();
    return;
  }
  const [text, ...actions] = NOTICES[notice.type](notice);
  const nodes = [el('p', { textContent: text })];
  if (actions.includes('retry')) nodes.push(el('button', { type: 'button', textContent: '다시 시도', onclick: () => playback.start() }));
  if (actions.includes('browser') && inKakao) {
    nodes.push(el('p', {}, el('a', { href: `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`, textContent: '크롬이나 사파리에서 열기' })));
  }
  $('notice').replaceChildren(...nodes);
}

function composerNames(song) {
  if (song.composer === null) return song.review ? '작곡가 확인 전' : '여러 작곡가';
  return song.composer.map((id) => data.composers[id].name).join(', ') || '전통곡·작자 미상';
}

// ---------- 목록에서 듣는 곡 따라가기 ----------

let followed = null; // 목록에서 마지막으로 자리를 맞춘 곡
let startedHere = false; // 지금 보는 목록의 단추로 듣기 시작했는지

const rowOf = (id) => visible.findIndex((s) => s.id === id);

/** 목록이 보이는 자리. 핸드폰에서는 위에 붙어 있는 플레이어에 가려지는 만큼 뺀다. */
function listArea() {
  const stage = document.querySelector('.stage');
  const pinned = getComputedStyle(stage).display === 'contents' ? $('video') : stage;
  return { top: phone.matches ? pinned.offsetHeight : 0, bottom: innerHeight };
}

function goToRow(i) {
  scrollTo({ top: scrollY + toCenter(list.place(i), listArea()), behavior: 'instant' });
  list.draw();
}

/** 듣던 곡이 화면에 보이고 있었으면 다음 곡으로 따라간다. 다른 곳을 둘러보고 있었으면 그대로 둔다. */
function follow() {
  const before = followed;
  followed = queue.current;
  if (!playback.started || !before || before === followed) return;
  const painting = document.querySelector('.painting').getBoundingClientRect();
  if (isEmpty(filter) && painting.bottom > 0) return; // 대문의 그림을 보고 있다.
  const [from, to] = [rowOf(before), rowOf(followed)];
  if (to < 0 || inView(list.place(to), listArea(), true)) return;
  if (startedHere || (from >= 0 && inView(list.place(from), listArea()))) goToRow(to);
}

/** 보고 있는 목록에 걸린 곡이 있을 때만 제목을 누를 수 있다. */
function showFindable() {
  $('now-title').disabled = rowOf(queue.current) < 0;
}

function showNow() {
  const song = byId.get(queue.current);
  for (const id of ['prev', 'play', 'next']) $(id).disabled = !song;
  $('play').title = playback.playing ? '일시정지' : '재생';
  $('play').setAttribute('aria-label', $('play').title);
  $('play').classList.toggle('playing', playback.playing);
  if (song) {
    if ($('now-title').textContent !== song.title) hideFullTitle();
    $('now-title').textContent = song.title;
    $('now-added').textContent = song.addedAt ? addedText(song.addedAt) : '';
    if (consented() && playback.started) save('queue', { ...queue.save(), filter: queueFilter });
  }
  if (playback.started) earlier = null;
  $('resume').hidden = !earlier || earlier.id === queue.current;
  list.eachRow(markCurrent);
  showListening();
  showFindable();
  follow();
}

/** 듣던 묶음으로 돌아가는 링크. 여기저기 둘러보아도 한 번에 돌아간다. 이미 그 화면이면 글자만 보인다. */
function backToListening() {
  const name = describe(queueFilter, data.composers);
  if (bundle(filter) === bundle(queueFilter)) return name;
  return el('a', { href: toHash(isEmpty(queueFilter) ? { all: true } : queueFilter), textContent: name, title: '듣던 분류로 돌아가기' });
}

/** 걸린 곡의 작곡가 분류로 가는 링크. 갈 분류가 없거나 이미 그 화면이면 글자만 보인다. */
function composerLinks(song) {
  if (song.composer === null) return [composerNames(song)];
  const ids = song.composer.length ? song.composer : ['none'];
  return ids.flatMap((id, i) => {
    const name = valueName('composer', id);
    const there = toHash({ composer: id });
    const link = toHash(filter) === there ? name : el('a', { href: there, textContent: name, title: '이 작곡가의 곡 보기' });
    return i ? [', ', link] : [link];
  });
}

function showMeta() {
  const song = byId.get(queue.current);
  if (!song) return;
  const composer = composerNames(song);
  const place = `${queue.shuffled ? '셔플' : '순서대로'} ${number(queue.pos + 1)}/${number(queue.order.length)}`;
  const newest = !playback.started && !queue.shuffled && queue.pos === 0 && bundle(queueFilter) === 'all';
  const names = describe(queueFilter, data.composers).split(' · ');
  let parts;
  if (newest) parts = [['최근 추천곡'], composerLinks(song)];
  else if (!names.includes(composer)) parts = [composerLinks(song), [backToListening()], [place]];
  // 분류 이름에 작곡가가 들어 있으면 한 번만 적는다. "Wagner · 오페라"를 보며 듣고 있으면 Wagner만 링크가 된다.
  else if (bundle(filter) === bundle(queueFilter)) parts = [...names.map((name) => (name === composer ? composerLinks(song) : [name])), [place]];
  else parts = [[backToListening()], [place]];
  $('now-meta').replaceChildren(...parts.flatMap((part, i) => (i ? [' · ', ...part] : part)));
}

/** 와인색 단추는 지금 듣는 방식을 뜻한다. 다른 묶음을 듣고 있으면 둘 다 비워 둔다. */
const bundle = (f) => (isEmpty(f) || f.all ? 'all' : toHash(f));
function showListening() {
  const here = playback.started && Boolean(queue.current) && bundle(queueFilter) === bundle(filter);
  for (const page of ['category', 'all']) {
    $(`${page}-shuffle`).setAttribute('aria-pressed', here && queue.shuffled);
    $(`${page}-order`).setAttribute('aria-pressed', here && !queue.shuffled);
  }
  showMeta();
  showSwitch();
}

/** 듣는 동안 다른 분류를 열면 그 분류로 바꿔 들을지 묻는다. 답하지 않아도 듣던 묶음이 이어진다. */
let stayed = ''; // '그대로 듣기'를 고른 분류. 다른 분류로 가면 다시 묻는다.
const stayKey = (f) => (f.find ? 'find' : bundle(f)); // 검색어를 마저 적는 동안에는 다시 묻지 않는다.
function showSwitch() {
  const ask = playback.started && !isEmpty(filter) && !filter.outside
    && bundle(filter) !== bundle(queueFilter) && stayKey(filter) !== stayed && playableIds(filter).length > 0;
  $('switch').hidden = !ask;
  // '모든 곡'과 '2026년에 추가된 곡'은 이름이 이미 곡이라 ' 분류의 곡들'을 붙이지 않는다.
  const songsOf = (f, name) => (f.find ? [name, '의 곡들을']
    : ['‘', name, /(모든|추가된) 곡$/.test(describe(f, data.composers)) ? '’을' : '’ 분류의 곡들을']);
  const parts = ask ? ['지금은 ', ...songsOf(queueFilter, backToListening()), ' 이어 듣고 있습니다. ', ...songsOf(filter, describe(filter, data.composers)), ' 들을까요?'] : [];
  const text = parts.map((part) => part.textContent ?? part).join('');
  if ($('switch-text').textContent !== text) $('switch-text').replaceChildren(...parts);
}

// ---------- 고르기 ----------

const songsIn = (f) => search((f.outside ? outside : songs).filter((s) => matches(s, f)), f.find ?? '', (s) => s.text);
const playableIds = (f) => songsIn(f).filter((s) => s.embeddable).map((s) => s.id);

/**
 * 소리가 나지 않을 때 다른 목록을 열면 그 목록의 첫 곡을 건다. 대문에서는 가장 최근 추천곡이다.
 * 듣다가 멈춘 곡은 이어 듣는 단추로 남긴다. 걸 곡이 없는 화면에서는 걸려 있던 곡을 그대로 둔다.
 */
let hangTimer = null;
function hang() {
  clearTimeout(hangTimer);
  hangTimer = null;
  if (!playback.idle) return;
  if (queue.current && bundle(filter) === bundle(queueFilter)) return;
  let chosen = filter;
  let ids = playableIds(chosen);
  if (!ids.length) {
    if (queue.current) return;
    chosen = {};
    ids = playableIds(chosen);
  }
  const before = queue.current;
  if (playback.started) remember(queue, queueFilter, player?.time());
  queueFilter = { ...chosen };
  queue.startInOrder(ids, ids.find((id) => !playback.blocked.has(id)));
  if (consented() && queue.current !== before) playback.prepare();
  else showNow();
}

/** 검색어를 적고 기다리는 중이면 지금 건다. */
function hangNow() {
  if (hangTimer !== null) hang();
}

/** here: 지금 보는 목록의 단추를 눌렀으면 걸린 곡을 그 목록에서 보여 준다. */
function listen(mode, chosen, { startId, here = false } = {}) {
  const ids = playableIds(chosen);
  if (!ids.length) return;
  queueFilter = { ...chosen };
  if (mode === 'shuffle') queue.startShuffle(ids);
  else queue.startInOrder(ids, startId);
  startedHere = here;
  playback.start();
  startedHere = false;
  $('video').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

const FACET_NAMES = { form: '편성', composer: '작곡가', era: '시대', year: '추가된 해' };
const TOP_COMPOSERS = 20;
const TOP_SUBFOLDERS = 10;

const valueName = (facet, v) => ({
  composer: () => (v === NO_COMPOSER ? '전통곡·작자 미상' : data.composers[v].name),
  form: () => FORMS[v],
  era: () => ERAS[v],
  year: () => `${v}년`,
}[facet]());

/** 곡이 많은 값만 골라 보기 좋은 순서로 놓는다. 작곡가는 알파벳순, 편성은 정해진 순서. */
function mainValues(facet, counts, limit) {
  const order = facet === 'form'
    ? (a, b) => Object.keys(FORMS).indexOf(a) - Object.keys(FORMS).indexOf(b)
    : (a, b) => compareComposers(data.composers[a], data.composers[b]);
  return [...counts.keys()].filter((v) => v !== NO_COMPOSER).sort((a, b) => counts.get(b) - counts.get(a)).slice(0, limit).sort(order);
}

function folder(chosen, name, count) {
  return el('li', {}, el('a', { href: toHash(chosen) }, el('span', { textContent: name }), el('span', { className: 'count', textContent: number(count) })));
}

/** 처음부터 펼쳐져 있는 분류 목록. 한 번만 그린다. */
function drawDirectory() {
  const group = (facet, values, counts) => el('ul', { className: 'folders' },
    ...values.map((v) => folder({ [facet]: v }, valueName(facet, v), counts.get(v))));
  const sections = ['form', 'era', 'composer', 'year'].map((facet) => {
    const counts = facetCounts(songs, {}, facet);
    if (!counts.size) return null;
    const section = el('section', { className: `by-${facet}` }, el('h2', { textContent: FACET_NAMES[facet] }));
    if (facet !== 'composer') {
      const order = { form: Object.keys(FORMS), era: Object.keys(ERAS), year: [...counts.keys()].sort().reverse() }[facet];
      section.append(group(facet, order.filter((v) => counts.has(v)), counts));
      return section;
    }
    const top = group(facet, mainValues(facet, counts, TOP_COMPOSERS), counts);
    const everyone = el('div', { id: 'all-composers', hidden: true });
    const everyId = [...counts.keys()].filter((v) => v !== NO_COMPOSER);
    for (const [initial, ids] of byLetter(everyId, data.composers)) {
      everyone.append(el('h3', { textContent: initial }), group(facet, ids, counts));
    }
    if (counts.has(NO_COMPOSER)) everyone.append(el('h3', { textContent: '그 밖' }), group(facet, [NO_COMPOSER], counts));
    const more = el('button', { type: 'button', className: 'more' });
    const show = (open) => {
      everyone.hidden = !open;
      top.hidden = open;
      more.replaceChildren(el('span', { textContent: open ? '간단히 보기' : '작곡가 모두 보기' }),
        open ? '' : el('span', { className: 'count', textContent: `${number(everyId.length)}명` }));
      more.setAttribute('aria-expanded', open);
    };
    more.setAttribute('aria-controls', everyone.id);
    more.onclick = () => {
      show(everyone.hidden);
      section.scrollIntoView({ block: 'nearest' });
    };
    show(false);
    section.append(more, top, everyone);
    return section;
  });
  const all = el('section', { className: 'by-all' }, el('ul', { className: 'folders' }, folder({ all: true }, '모든 곡', songs.length),
    outside.length ? folder({ outside: true }, '유튜브에서만 들을 수 있는 곡', outside.length) : ''));
  const source = data.playlistId ? el('p', { className: 'source' }, el('a', {
    href: `https://www.youtube.com/playlist?list=${encodeURIComponent(data.playlistId)}`, target: '_blank', rel: 'noopener', textContent: '유튜브 재생목록',
  })) : '';
  // 유튜브 아이콘 모양에 글자색을 입힌다.
  if (source) source.firstChild.insertAdjacentHTML('afterbegin', '<svg viewBox="0 3.5 24 17" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>');
  $('directory').replaceChildren(all, ...sections.filter(Boolean), source);
}

/** 분류 페이지 안의 하위 분류. 작곡가 안에서는 편성으로, 그 밖에는 작곡가로 나눈다. */
function drawSubfolders(open = false) {
  const chosen = FACETS.filter((f) => filter[f]);
  const facet = filter.composer ? 'form' : 'composer';
  const counts = chosen.length !== 1 ? new Map()
    : facet === 'form' ? facetCounts(songs, filter, facet) : composerCounts(songs, filter, data.composers);
  const everyValue = mainValues(facet, counts, Infinity);
  const values = open ? everyValue : mainValues(facet, counts, TOP_SUBFOLDERS);
  $('subfolders').hidden = everyValue.length < 2;
  $('subfolders').replaceChildren(...values.map((v) => folder({ ...filter, [facet]: v }, valueName(facet, v), counts.get(v))));
  const more = $('more-subfolders');
  more.hidden = everyValue.length <= TOP_SUBFOLDERS;
  more.textContent = open ? '간단히 보기' : `작곡가 더 보기 (${number(everyValue.length)})`;
  more.setAttribute('aria-expanded', open);
  more.onclick = () => {
    drawSubfolders(!open);
    list.draw(); // 목록이 아래로 밀리거나 올라왔으니 보이는 줄을 다시 맞춘다.
  };
}

function showFilter() {
  const home = isEmpty(filter);
  document.body.classList.toggle('in-category', !home);
  $('list').classList.toggle('one-composer', Boolean(filter.composer));
  $('category').hidden = home;
  $('all').hidden = !home;
  for (const a of $('directory').querySelectorAll('a')) {
    if (!home && a.getAttribute('href') === toHash(filter)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (!home) {
    const chosen = FACETS.filter((f) => filter[f]);
    const parents = chosen.length > 1 ? chosen.map((f) => el('a', { href: toHash({ [f]: filter[f] }), textContent: valueName(f, filter[f]) })) : [];
    $('crumbs').replaceChildren(el('a', { href: '#', className: 'to-all', textContent: '← 전체 분류' }), ...parents);
    const composer = data.composers[filter.composer];
    const korean = composer && composer.ko !== composer.name ? composer.ko : '';
    $('category-original').hidden = !korean;
    $('category-original').textContent = korean;
    for (const id of ['category-shuffle', 'category-order']) $(id).hidden = Boolean(filter.outside);
    $('category-shuffle').disabled = $('category-order').disabled = !playableIds(filter).length;
    $('subfolders').classList.toggle('by-composer', !filter.composer);
    drawSubfolders();
  }
  showListening();
  showList();
}

// 분류는 보통 링크라서 뒤로 가기와 공유가 그대로 된다.
let homeScroll = 0; // 뒤로 가기로 대문에 돌아오면 보던 자리로 간다. 이름을 누르면 맨 위로 간다.
function onNavigate() {
  const before = filter;
  filter = fromHash(location.hash, songs);
  if (isEmpty(before) && !isEmpty(filter)) homeScroll = scrollY;
  $('query').value = filter.find ?? '';
  openFind(Boolean(filter.find));
  if (stayKey(filter) !== stayed) stayed = '';
  showFilter();
  if (isEmpty(filter)) {
    scrollTo(0, isEmpty(before) ? 0 : homeScroll);
  } else {
    scrollTo(0, 0);
    $('category-name').focus({ preventScroll: true });
  }
  hang();
}

/** 찾기 칸은 전체 셔플 옆의 돋보기를 눌렀을 때만 열린다. */
function openFind(open) {
  document.body.classList.toggle('finding', open);
  $('find-open').hidden = open;
  $('find-open').setAttribute('aria-expanded', open);
  $('find-box').hidden = !open;
}

function closeFind() {
  $('query').value = '';
  openFind(false);
  onSearch();
}

/** 검색 결과도 분류의 하나다. 늘 전체에서 찾고, 검색어를 지우면 모든 곡이 나온다. */
function onSearch() {
  const find = cleanQuery($('query').value);
  if (find === (filter.find ?? '')) return;
  const before = filter;
  filter = find ? { find } : { all: true };
  if (stayKey(filter) !== stayed) stayed = '';
  // 글자마다 기록이 쌓이지 않게, 검색하는 동안에는 주소만 바꾼다.
  if (before.find) history.replaceState(null, '', toHash(filter));
  else {
    if (isEmpty(before)) homeScroll = scrollY;
    history.pushState(null, '', toHash(filter));
  }
  showFilter();
  if (!before.find) scrollTo(0, 0);
  clearTimeout(hangTimer);
  hangTimer = setTimeout(hang, 850); // 검색어를 적는 동안 곡이 자꾸 바뀌지 않게, 다 적기를 기다린다.
}

function showList() {
  hideFullTitle();
  visible = songsIn(filter);
  const title = $(isEmpty(filter) ? 'all-title' : 'category-name');
  title.textContent = describe(filter, data.composers);
  $('category-actions').hidden = Boolean(filter.find) && !visible.length;
  $('result').textContent = !visible.length ? '맞는 곡이 없습니다. 다른 말로 검색해 보세요.'
    : filter.outside ? `${number(visible.length)}곡. 영상 올린 곳에서 다른 사이트 재생을 막아 둔 곡입니다.`
      : `${number(visible.length)}곡. 누르면 그 곡부터 이어 듣습니다.`;
  list.set(visible);
  showFindable();
  showSwitch();
}

function markCurrent(row, song) {
  const current = song.id === queue.current;
  row.classList.toggle('current', current);
  if (current) row.setAttribute('aria-current', 'true');
  else row.removeAttribute('aria-current');
}

function renderRow(song) {
  // 편성을 골라 보고 있으면 곡마다 같은 말이 되풀이되므로 적지 않는다.
  const form = (!filter.form && FORMS[song.form]) || '';
  const added = song.addedAt ? el('span', { className: 'row-added', textContent: addedText(song.addedAt) }) : '';
  const text = [
    el('span', { className: `row-composer${song.composer?.length ? '' : ' pending'}`, textContent: composerNames(song) }),
    el('span', { className: 'row-work' },
      el('span', { className: 'row-title', textContent: song.title }),
      el('span', { className: 'row-meta' }, form, form && added ? ' · ' : '', added)),
  ];
  const row = el('div', { className: 'row' });
  row.setAttribute('role', 'listitem');
  if (song.embeddable) {
    row.append(el('button', { type: 'button', onclick: () => listen('order', filter, { startId: song.id }) }, ...text));
  } else {
    row.append(el('div', {}, ...text), el('a', {
      href: `https://www.youtube.com/watch?v=${song.id}`, target: '_blank', rel: 'noopener', textContent: '유튜브에서 듣기',
    }));
  }
  markCurrent(row, song);
  return row;
}

/** 줄어들 수 있는 곡명 세 곳: 곡 목록, 플레이어, 듣던 곡 이어 듣기 */
function titleAt(target) {
  const row = target.closest('.row-title');
  if (row) return { area: row, box: row, text: row.textContent };
  const resumed = target.closest('#resume');
  if (resumed) return { area: resumed, box: resumed, text: $('resume-title').textContent, belowOnly: true };
  const now = target.closest('.now-name');
  if (!now) return null;
  const box = $('now-title');
  const hint = '목록에서 보기';
  box.title = isCut(box) ? '' : hint; // 쪽지와 브라우저의 풍선말이 겹치지 않게 한다.
  return { area: now, box, text: box.textContent, hint: box.disabled ? '' : hint, belowOnly: true };
}

async function share() {
  const url = location.href;
  if (navigator.share) {
    await navigator.share({ title: `${document.title} - ${describe(filter, data.composers)}`, url }).catch(() => {});
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    showNotice({ type: 'copied' });
  } catch {
    showNotice({ type: 'copy-failed' });
  }
}

// ---------- 시작 ----------

function showStats() {
  const review = songs.filter((s) => s.review).length;
  if (data.sample) {
    $('stats').textContent = '표본 시험판';
  } else {
    const day = lastAdded(data.songs);
    $('stats').replaceChildren(el('time', { dateTime: day, textContent: updatedText(day) }));
    $('deployed').dateTime = data.builtAt;
    $('deployed').textContent = deployedText(data.builtAt);
  }
  $('show-review').hidden = !review;
  $('show-review').textContent = `분류 대기 ${number(review)}곡 보기`;
}

/** 듣던 곡으로 돌아갈 수 있게 적어 둔다. at은 멈춘 자리(초)다. */
let earlier = null;
function remember(heard, f, at) {
  earlier = { queue: heard.save(), filter: f, id: heard.current, at };
  $('resume-title').textContent = byId.get(heard.current).title;
}

/** 접속하면 보고 있는 목록의 첫 곡을 건다. 지난번에 듣던 곡이 걸린 곡과 다르면 이어 듣는 단추를 남긴다. */
function welcome() {
  const saved = consented() ? load('queue') : null;
  const f = fromHash(toHash(saved?.filter ?? {}), songs);
  const before = new Queue();
  if (before.restore(saved, playableIds(f))) remember(before, f);
  hang();
}

function resume() {
  queueFilter = earlier.filter;
  queue.restore(earlier.queue, playableIds(queueFilter));
  playback.start(earlier.at);
}

async function main() {
  list = new VirtualList($('list'), renderRow);
  hideFullTitle = showFullTitles(titleAt);
  try {
    const res = await (window.playlistRequest ?? fetch('playlist.json', { cache: 'no-cache' })); // index.html이 먼저 받기 시작한다.
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
    data.composers = nameComposers(data.composers);
  } catch {
    $('total-playable').textContent = '곡 목록을 불러오지 못했습니다';
    $('result').textContent = '인터넷 연결을 확인하고 페이지를 새로 고쳐 주세요.';
    $('agree').disabled = true;
    return;
  }
  const all = data.songs.map((s) => ({ ...s, text: searchText(s, data.composers) }));
  songs = all.filter((s) => s.embeddable);
  outside = all.filter((s) => !s.embeddable);
  byId = new Map(all.map((s) => [s.id, s]));

  $('total-playable').textContent = `${number(songs.length)}곡`;
  $('shuffle-all').disabled = false;
  showStats();
  history.scrollRestoration = 'manual';
  drawDirectory();
  filter = fromHash(location.hash, songs);
  $('query').value = filter.find ?? '';
  openFind(Boolean(filter.find));
  showFilter();

  $('agree').onclick = agree;
  // 검색어를 적고 바로 눌러도 보이는 목록의 곡이 나오게, 먼저 건다.
  const control = (act) => () => {
    hangNow();
    act();
  };
  $('play').onclick = control(() => playback.toggle());
  $('now-title').onclick = () => goToRow(rowOf(queue.current));
  $('next').onclick = control(() => playback.next());
  $('prev').onclick = control(() => playback.prev());
  $('shuffle-all').onclick = () => {
    listen('shuffle', {});
    if (!isEmpty(filter)) location.hash = toHash({ all: true }); // 듣는 묶음과 보는 화면을 맞춘다.
  };
  $('all-shuffle').onclick = () => listen('shuffle', {}, { here: true });
  $('all-order').onclick = () => listen('order', {}, { here: true });
  // 핸드폰에서는 위에 붙어 있는 영상에서 떼어 내, 목록과 함께 올라가게 한다.
  const placeSwitch = () => (phone.matches ? document.querySelector('.browse') : $('notice')).before($('switch'));
  phone.addEventListener('change', placeSwitch);
  placeSwitch();
  $('switch-shuffle').onclick = () => listen('shuffle', filter, { here: true });
  $('switch-order').onclick = () => listen('order', filter, { here: true });
  $('switch-stay').onclick = () => {
    stayed = stayKey(filter);
    showSwitch();
  };
  $('all-share').onclick = share;
  $('category-shuffle').onclick = () => listen('shuffle', filter, { here: true });
  $('category-order').onclick = () => listen('order', filter, { here: true });
  $('share').onclick = share;
  $('show-review').onclick = () => { location.hash = toHash({ review: true }); };
  let timer;
  $('find-open').onclick = () => {
    openFind(true);
    $('query').focus();
  };
  $('find-close').onclick = () => {
    clearTimeout(timer);
    closeFind();
    $('find-open').focus();
  };
  $('query').onkeydown = (e) => {
    if (e.key === 'Escape') $('find-close').click();
  };
  // 아무것도 적지 않고 다른 곳을 누르면 도로 접는다.
  $('find-box').addEventListener('focusout', (e) => {
    if (!$('query').value && !$('find-box').contains(e.relatedTarget) && document.hasFocus()) openFind(false);
  });
  $('query').oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(onSearch, 150);
  };
  document.querySelector('.opening h1 a').onclick = () => { homeScroll = 0; };
  addEventListener('hashchange', onNavigate);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && playback.playing) keepScreenOn(true);
  });

  $('resume').onclick = resume;
  welcome(); // 플레이어가 들어서면 동의 버튼이 없어지므로 맨 나중에 한다.
}

main();
