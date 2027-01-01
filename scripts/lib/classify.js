// 제목으로 작곡가, 편성, 악기의 초안을 만든다. 확신이 없으면 비우고 review로 남긴다.

const HANGUL = /[가-힣]/;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 별칭이 낱말로 들어 있는지 본다. "오펜바흐" 안의 "바흐", "Mozartwoche" 안의 "Mozart"는 세지 않는다. */
export function contains(alias, text) {
  const pattern = HANGUL.test(alias)
    ? `(?<![가-힣])${escape(alias)}`
    : `(?<!\\p{L})${escape(alias)}(?!\\p{L})`;
  return new RegExp(pattern, 'u').test(text);
}

// 작곡가나 작품 이름이 든 단체, 행사, 연주자
const GROUPS = new RegExp([
  'bach[- ](society|festival|collegium|choir|consort|akademie|ensemble|orchestra)',
  'johann[- ]strauss[- ]orchest\\S*',
  'unheard beethoven',
  'aida garifullina',
  'beethoven[- ](orchest\\S*|festival)',
  '(gustav )?mahler (chamber orchestra|jugendorchester|youth orchestra)',
  '(orchestra mozart|mozart orchestra)',
  '(schumann|smetana|borodin) quartett?',
  'concerto (köln|koln|copenhagen|italiano)',
].join('|'), 'g');

export const normalize = (title) => title.normalize('NFC').toLowerCase().replace(/[’‘]/g, "'").replace(GROUPS, ' ');

const CREDITS = [
  /작[시사][ ,·./]*작곡 ?([가-힣]{2,4})/,
  /([가-힣]{3}) ?작곡(?!가)/,
  /(?<![가-힣])([가-힣]{3}) 곡(?![가-힣])/,
];

export function guessComposer(title, dict) {
  const t = normalize(title);
  let ids = dict.composers.filter((c) => c.aliases.some((a) => contains(a, t))).map((c) => c.id);
  if (ids.includes('cpe-bach')) ids = ids.filter((id) => id !== 'bach');
  if (ids.length) return { composer: ids, how: ids.length > 1 ? 'multi' : 'name' };

  for (const pattern of CREDITS) {
    const name = t.match(pattern)?.[1];
    if (name) return { composer: null, how: 'credit', name };
  }

  const works = dict.works.filter((w) => w.aliases.some((a) => contains(a, t)));
  if (new Set(works.map((w) => w.composer)).size === 1) return { composer: [works[0].composer], how: 'work' };
  return { composer: null, how: 'unknown' };
}

const STRINGS_AND_WINDS = 'violin|viola|cello|flute|oboe|clarinet|horn|bassoon';
const WALTZ_COMPOSERS = ['johann-strauss', 'josef-strauss', 'waldteufel'];

export function guessForm(title, composer, how, dict) {
  const t = normalize(title);
  const has = (re) => re.test(t);
  const overture = has(/overture|ouvert[uü]re|서곡/);
  const opera = dict.works.some((w) => w.form === 'opera' && w.aliases.some((a) => contains(a, t)));

  if (how === 'credit' || has(/(한국|우리) ?가곡|korean (lyric|art) song/)) return 'korean-song';
  if (has(/판소리|산조|국악/) && !has(/국악기/)) return 'gugak';
  if (has(/\bost\b|soundtrack|영화 ?음악/)) return 'crossover';
  if (has(/(?<!\p{L})concerto(?!\p{L})|협주곡|(violin|klavier|horn|cello|flöten|oboen|klarinetten)konzert|konzert für/u)) return 'concerto';
  if (overture || (opera && has(/prelude|전주곡|intermezzo|간주곡/))) return 'orchestral';
  if (opera || has(/오페라|\bopera\b(?! house)/)) return 'opera';
  if (has(/\bsymphony\b(?! (orchestra|hall|cent))|sinfonie nr|교향곡|orchestral suite|suite for strings|serenade for strings|divertimento|디베르티멘토|\bpolka\b|nutcracker|호두까기/)) return 'orchestral';
  if (composer?.some((c) => WALTZ_COMPOSERS.includes(c)) && has(/waltz|walzer|valse|왈츠/)) return 'orchestral';

  const bwv = Number(t.match(/\bbwv ?(\d+)/)?.[1]);
  if (bwv >= 1 && bwv <= 249) return 'choral';
  if (has(/oratorio|오라토리오|cantata|칸타타|passion(?!\p{L})|수난곡|\bchoir\b|\bchorus\b|합창|\bmass in\b|requiem|레퀴엠|miserere/u)) return 'choral';

  if (has(/quartet|quintet|sextet|\bduo\b|사중주|삼중주|오중주|\btrio,? (op|no|in)\b|piano trio/)) return 'chamber';
  if (has(new RegExp(`(${STRINGS_AND_WINDS}) sonata|sonata.* for (${STRINGS_AND_WINDS})|(for|para) (${STRINGS_AND_WINDS}) (&|and|y) (piano|harp)|(바이올린|첼로|플루트) 소나타`))) return 'chamber';
  if (has(/piano sonata|피아노 소나타|nocturne|녹턴|ballade|발라드|[eé]tude|mazurka|polonaise|impromptu|즉흥곡|piano solo/)) return 'piano';
  if (has(/\bguitar\b|cello suite|무반주|harpsichord|solo (violin|flute|cello|guitar)|(flute|violin|cello) solo/) || composer?.includes('tarrega')) return 'solo';
  if (has(/가곡|\blied\b|\blieder\b/)) return 'song';
  return null;
}

const INSTRUMENT_WORDS = {
  piano: /\bpiano\b|\bpf\b|피아노/,
  violin: /\bviolin\b|\bvn\b|바이올린/,
  viola: /\bviola\b|\bvla\b|비올라/,
  cello: /\bcello\b|첼로/,
  flute: /\bflute\b|플루트|플룻/,
  oboe: /\boboe\b|오보에/,
  clarinet: /\bclarinet\b|클라리넷/,
  horn: /\bhorn\b|호른/,
  trumpet: /\btrumpet\b|트럼펫/,
  guitar: /\bguitar\b|클래식 ?기타/,
  harp: /\bharp\b|하프(?!시코드)/,
  harpsichord: /\bharpsichord\b|하프시코드|쳄발로/,
  organ: /\borgan\b|오르간/,
  gugak: /국악기|가야금|해금|대금|거문고/,
  voice: /\bsings\b|\bsoprano\b|\btenor\b|\bbaritone\b|\bmezzo\b|소프라노|테너|바리톤|메조/,
};

export function guessInstruments(title) {
  const t = normalize(title).replace(/하프너/g, '');
  return Object.keys(INSTRUMENT_WORDS).filter((k) => INSTRUMENT_WORDS[k].test(t));
}

const INITIALS = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const VOWELS = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const FINALS = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
const SURNAMES = { 김: 'kim', 이: 'lee', 박: 'park', 최: 'choi', 정: 'jung', 조: 'cho', 오: 'oh', 우: 'woo', 노: 'noh', 유: 'yoo', 임: 'lim', 신: 'shin' };

const roman = (ch) => {
  const n = ch.charCodeAt(0) - 0xac00;
  return INITIALS[Math.floor(n / 588)] + VOWELS[Math.floor((n % 588) / 28)] + FINALS[n % 28];
};

/** 사전에 없는 한국 작곡가의 항목을 만든다. 예: 오병희 → oh-byeonghui */
export function koreanComposer(name) {
  const [surname, ...given] = name;
  const id = `${SURNAMES[surname] ?? roman(surname)}-${given.map(roman).join('')}`;
  return { id, ko: name, en: name, era: '근현대', aliases: [name] };
}

/** 한 곡의 분류 초안. 사전에 새로 넣을 작곡가가 있으면 newComposer로 함께 돌려준다. */
export function suggest(id, title, dict) {
  const guess = guessComposer(title, dict);
  let newComposer;
  if (guess.how === 'credit') {
    const found = dict.composers.find((c) => c.ko === guess.name);
    if (!found) newComposer = koreanComposer(guess.name);
    guess.composer = [(found ?? newComposer).id];
  }
  const form = guessForm(title, guess.composer, guess.how, dict);
  const song = { id, composer: guess.composer, form, instruments: guessInstruments(title) };
  if (!guess.composer || !form || guess.how === 'multi') song.review = true;
  song.by = 'rule';
  return { song, newComposer, how: guess.how };
}
