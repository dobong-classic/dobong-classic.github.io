// 저장소에 두는 데이터(songs.jsonl, composers.json)를 읽고 검사하고 쓴다.
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const root = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export const SONGS = root('data/songs.jsonl');
export const COMPOSERS = root('data/composers.json');
export const CACHE = root('.cache/youtube.json');
export const SAMPLE = root('sample/playlist.sample.json');

export const FORMS = ['orchestral', 'concerto', 'chamber', 'piano', 'solo', 'opera', 'song', 'korean-song', 'gugak', 'choral', 'crossover'];
export const ERAS = ['바로크와 그 이전', '고전', '낭만', '근현대'];
export const INSTRUMENTS = ['piano', 'violin', 'viola', 'cello', 'double-bass', 'flute', 'oboe', 'clarinet', 'bassoon', 'recorder', 'horn', 'trumpet', 'trombone', 'guitar', 'lute', 'harp', 'harpsichord', 'organ', 'accordion', 'percussion', 'gugak', 'voice'];
const BY = ['rule', 'duet', 'gemini', 'person'];
const FIELDS = ['id', 'composer', 'form', 'instruments', 'era', 'review', 'hide', 'by'];

export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

export function validateComposers(dict) {
  const errors = [];
  const ids = new Set();
  for (const c of dict.composers ?? []) {
    const at = `composers.json의 ${c.id ?? '(id 없음)'}`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.id ?? '')) errors.push(`${at}: id는 영문 소문자, 숫자, 하이픈만 쓴다`);
    if (ids.has(c.id)) errors.push(`${at}: id가 중복된다`);
    ids.add(c.id);
    if (!c.ko || !c.en) errors.push(`${at}: ko와 en 이름이 모두 필요하다`);
    if (!ERAS.includes(c.era)) errors.push(`${at}: era는 ${ERAS.join(', ')} 중 하나여야 한다`);
    if (!Array.isArray(c.aliases) || !c.aliases.length || c.aliases.some((a) => typeof a !== 'string' || !a)) {
      errors.push(`${at}: aliases가 하나 이상 필요하다`);
    }
  }
  if (!ids.size) errors.push('composers.json에 작곡가가 없다');
  for (const w of dict.works ?? []) {
    if (!ids.has(w.composer)) errors.push(`composers.json의 works: 모르는 작곡가 "${w.composer}"`);
  }
  return errors;
}

export function parseSongs(text, dict) {
  const known = new Set(dict.composers.map((c) => c.id));
  const errors = [];
  const songs = [];
  const seen = new Map();
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const at = `songs.jsonl ${i + 1}번째 줄`;
    let s;
    try {
      s = JSON.parse(line);
    } catch {
      errors.push(`${at}: JSON 형식이 아니다`);
      return;
    }
    if (s === null || typeof s !== 'object' || Array.isArray(s)) {
      errors.push(`${at}: 한 줄에 객체 하나여야 한다`);
      return;
    }
    const bad = (message) => errors.push(`${at} (${s.id ?? 'id 없음'}): ${message}`);
    if (!/^[\w-]{11}$/.test(s.id ?? '')) bad('id는 유튜브 영상 ID 11자여야 한다');
    if (seen.has(s.id)) bad(`id가 ${seen.get(s.id)}번째 줄과 중복된다`);
    else seen.set(s.id, i + 1);
    for (const key of Object.keys(s)) if (!FIELDS.includes(key)) bad(`모르는 필드 "${key}"`);
    if (s.composer !== null && !Array.isArray(s.composer)) bad('composer는 배열이나 null이어야 한다');
    for (const c of Array.isArray(s.composer) ? s.composer : []) {
      if (!known.has(c)) bad(`composers.json에 없는 작곡가 "${c}"`);
    }
    if (s.form !== null && !FORMS.includes(s.form)) bad(`form은 null이거나 ${FORMS.join(', ')} 중 하나여야 한다`);
    if (!Array.isArray(s.instruments)) bad('instruments는 배열이어야 한다');
    else for (const x of s.instruments) if (!INSTRUMENTS.includes(x)) bad(`모르는 악기 "${x}"`);
    if ('era' in s && !ERAS.includes(s.era)) bad(`era는 ${ERAS.join(', ')} 중 하나여야 한다`);
    if ('review' in s && typeof s.review !== 'boolean') bad('review는 true나 false여야 한다');
    if ('hide' in s && typeof s.hide !== 'boolean') bad('hide는 true나 false여야 한다');
    if (!BY.includes(s.by)) bad(`by는 ${BY.join(', ')} 중 하나여야 한다`);
    songs.push(s);
  });
  return { songs, errors };
}

/** 저장소 데이터를 읽는다. 틀린 곳이 있으면 errors에 담는다. */
export function loadData() {
  const dict = readJson(COMPOSERS);
  const errors = validateComposers(dict);
  const parsed = parseSongs(existsSync(SONGS) ? readFileSync(SONGS, 'utf8') : '', dict);
  return { dict, songs: parsed.songs, errors: [...errors, ...parsed.errors] };
}

/** GitHub Actions의 다음 단계에 값을 넘긴다. 다른 곳에서는 아무것도 하지 않는다. */
export function setOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

export function songLine(s) {
  const ordered = {};
  for (const key of FIELDS) if (s[key] !== undefined) ordered[key] = s[key];
  return JSON.stringify(ordered);
}

export const writeSongs = (songs) => writeFileSync(SONGS, songs.map((s) => `${songLine(s)}\n`).join(''));

export function writeComposers(dict) {
  const list = (items) => items.map((x) => `    ${JSON.stringify(x)}`).join(',\n');
  writeFileSync(COMPOSERS, `{\n  "composers": [\n${list(dict.composers)}\n  ],\n  "works": [\n${list(dict.works)}\n  ]\n}\n`);
}

const DAY = 24 * 60 * 60 * 1000;

/** API에서 받아 둔 목록. 유튜브 정책의 30일 제한을 넘기기 전에 지운다. */
export function loadCache() {
  if (!existsSync(CACHE)) return null;
  const cache = readJson(CACHE);
  if (Date.now() - Date.parse(cache.fetchedAt) > 29 * DAY) {
    rmSync(CACHE);
    return null;
  }
  return cache;
}

/** 표본을 API에서 받은 목록과 같은 모양으로 바꾼다. 넣은 날은 표본에 없어 null로 둔다. */
export function loadSample() {
  const items = readJson(SAMPLE).songs.map((s) => ({
    id: s.id, title: s.title, channel: s.channel, sec: s.durationSec, addedAt: null, embeddable: true,
  }));
  return { fetchedAt: new Date().toISOString(), items, unavailable: 0, madeForKids: 0, sample: true };
}

export function fail(title, errors = []) {
  console.error(`실패: ${title}`);
  for (const e of errors.slice(0, 30)) console.error(`  - ${e}`);
  if (errors.length > 30) console.error(`  … 외 ${errors.length - 30}건`);
  process.exit(1);
}
