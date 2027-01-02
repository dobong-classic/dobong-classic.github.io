// 분류로 고르기, 검색, 주소(#composer=mozart) 읽고 쓰기.

export const FORMS = {
  orchestral: '관현악', concerto: '협주곡', chamber: '실내악', piano: '피아노', solo: '독주(그 밖의 악기)',
  opera: '오페라', song: '가곡', 'korean-song': '한국 가곡', gugak: '국악', choral: '합창·종교음악', crossover: '영화·크로스오버',
};
export const ERAS = { baroque: '바로크와 그 이전', classical: '고전', romantic: '낭만', modern: '근현대' };
const ERA_ID = Object.fromEntries(Object.entries(ERAS).map(([id, ko]) => [ko, id]));

export const FACETS = ['composer', 'form', 'era', 'year'];
export const NO_COMPOSER = 'none'; // 전통곡·작자 미상

/** 한 곡이 어떤 기준에서 가지는 값들 */
export const VALUES = {
  composer: (s) => (s.composer?.length === 0 ? [NO_COMPOSER] : s.composer ?? []),
  form: (s) => (s.form ? [s.form] : []),
  era: (s) => s.era.map((e) => ERA_ID[e]),
  year: (s) => (s.addedAt ? [s.addedAt.slice(0, 4)] : []),
};

export const isEmpty = (filter) => !filter.all && !filter.find && !filter.review && !filter.outside && FACETS.every((f) => !filter[f]);

export function matches(song, filter, except) {
  if (filter.review && !song.review) return false;
  if (filter.outside && song.embeddable) return false;
  return FACETS.every((f) => f === except || !filter[f] || VALUES[f](song).includes(filter[f]));
}

/** 다른 기준은 그대로 두고 이 기준만 바꿨을 때의 곡 수 */
export function facetCounts(songs, filter, facet) {
  const counts = new Map();
  for (const s of songs) {
    if (matches(s, filter, facet)) for (const v of VALUES[facet](s)) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return counts;
}

/**
 * 고른 분류를 작곡가로 나눈 곡 수. 시대를 골랐으면 그 시대의 작곡가만 센다.
 * 바흐의 선율에 구노가 쓴 곡은 낭만에도 들지만, 낭만의 작곡가에 바흐가 나오면 안 된다.
 * 곡에만 시대를 따로 적었으면 그 곡의 작곡가를 그대로 센다.
 */
export function composerCounts(songs, filter, composers) {
  const ofEra = (id) => composers[id]?.era === ERAS[filter.era];
  const counts = new Map();
  for (const s of songs) {
    if (!matches(s, filter, 'composer')) continue;
    const ids = VALUES.composer(s);
    const own = filter.era && ids.some(ofEra) ? ids.filter(ofEra) : ids;
    for (const id of own) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** 대소문자와 악센트를 무시한다. "Dvořák"을 "dvorak"으로도 찾는다. */
export const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase();

export function searchText(song, composers) {
  const names = (song.composer ?? []).flatMap((id) => [composers[id].ko, composers[id].en, ...composers[id].aliases]);
  return fold([song.title, ...names].join(' '));
}

export function search(songs, query, textOf) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return words.length ? songs.filter((s) => words.every((w) => textOf(s).includes(w))) : songs;
}

/** 검색어의 앞뒤와 사이의 빈칸을 가지런히 한다. */
export const cleanQuery = (text) => text.trim().replace(/\s+/g, ' ').slice(0, 100);

export function toHash(filter) {
  const p = new URLSearchParams();
  for (const f of FACETS) if (filter[f]) p.set(f, filter[f]);
  if (filter.find) p.set('find', filter.find);
  if (filter.all) p.set('all', '1');
  if (filter.review) p.set('review', '1');
  if (filter.outside) p.set('outside', '1');
  return p.size ? `#${p}` : '';
}

/** 주소에서 고른 분류를 읽는다. 없는 값은 버린다. */
export function fromHash(hash, songs) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const filter = {};
  for (const f of FACETS) {
    const v = p.get(f);
    if (v && songs.some((s) => VALUES[f](s).includes(v))) filter[f] = v;
  }
  const words = cleanQuery(p.get('find') ?? '');
  if (words) return { find: words }; // 검색은 늘 전체에서 한다.
  if (p.get('all') === '1') filter.all = true; // 모든 곡 페이지
  if (p.get('review') === '1') filter.review = true;
  if (p.get('outside') === '1') filter.outside = true;
  return filter;
}

export function describe(filter, composers) {
  if (filter.find) return `‘${filter.find}’ 검색 결과`;
  const parts = [
    filter.composer && (filter.composer === NO_COMPOSER ? '전통곡·작자 미상' : composers[filter.composer].name),
    FORMS[filter.form],
    ERAS[filter.era],
    filter.year && `${filter.year}년에 추가된 곡`,
    filter.review && '분류 대기',
    filter.outside && '유튜브에서만 들을 수 있는 곡',
  ].filter(Boolean);
  return parts.join(' · ') || '모든 곡';
}

const HANGUL = /[가-힣]/;

/** "L. van Beethoven"에서 "Beethoven"만 남긴다. 머리글자와 소문자 전치사를 뗀다. */
export const surname = (en) => en.replace(/^(?:\S+\.\s+)+/, '').replace(/^(?:[a-z]+\s+)+(?=\S)/, '');

/** 화면에 쓸 이름과 정렬용 성을 붙인다. 외국 작곡가는 영어 성, 우리나라 작곡가는 한글. 성이 겹치면 이름까지 쓴다. */
export function nameComposers(composers) {
  const last = (c) => (c.en.includes('.') ? surname(c.en) : c.en.split(' ').at(-1)); // "Johann Strauss"처럼 이름을 다 쓴 것은 끝말
  const seen = new Map();
  for (const c of Object.values(composers)) seen.set(last(c), (seen.get(last(c)) ?? 0) + 1);
  return Object.fromEntries(Object.entries(composers).map(([id, c]) => {
    const sortKey = last(c);
    return [id, { ...c, sortKey, name: seen.get(sortKey) > 1 ? c.en : sortKey }];
  }));
}

/** 알파벳순, 우리나라 작곡가는 그 뒤에 가나다순 */
export function compareComposers(a, b) {
  const korean = HANGUL.test(a.sortKey) - HANGUL.test(b.sortKey);
  return korean || a.sortKey.localeCompare(b.sortKey, 'ko') || a.en.localeCompare(b.en, 'ko');
}

/** 첫 글자로 묶는다. 우리나라 작곡가는 한 묶음이다. */
export function byLetter(ids, composers) {
  const groups = new Map();
  for (const id of [...ids].sort((a, b) => compareComposers(composers[a], composers[b]))) {
    const { sortKey } = composers[id];
    const key = HANGUL.test(sortKey) ? '우리나라 작곡가' : fold(sortKey)[0].toUpperCase();
    groups.set(key, [...(groups.get(key) ?? []), id]);
  }
  return [...groups];
}

/** 마지막 곡이 재생목록에 추가된 날(한국 날짜). 예: 2027-01-01 */
export const lastAdded = (songs) => songs.reduce((last, s) => (s.addedAt > last ? s.addedAt : last), '');

/** 대문에 적는 업데이트 날짜. 예: 1월 1일 금요일 업데이트 */
export function updatedText(date) {
  // 이미 한국 날짜라서, 보는 곳의 시간대에 따라 하루가 밀리지 않게 UTC로 읽고 쓴다.
  return `${new Date(date).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'UTC' })} 업데이트`;
}

/** 곡마다 적는, 재생목록에 추가된 날. 예: 2027년 1월 1일 */
export function addedText(date) {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

/** 페이지 맨 아래에 적는 배포 시각. 어느 나라에서 보아도 한국 시각이다. 예: (1월 1일 20:15 배포) */
export function deployedText(iso) {
  const options = { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' };
  return `(${new Date(iso).toLocaleString('ko-KR', options)} 배포)`;
}
