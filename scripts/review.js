// npm run review: 사람이 봐야 할 곡을 출력한다.
import { existsSync } from 'node:fs';
import { fail, loadCache, loadData, loadSample, SAMPLE } from './lib/data.js';

const { songs, errors } = loadData();
if (errors.length) fail(`데이터 형식 오류 ${errors.length}건`, errors);

const cache = loadCache();
const items = (cache ?? (existsSync(SAMPLE) ? loadSample() : { items: [] })).items;
const titles = new Map(items.map((s) => [s.id, s.title]));
const known = new Set(songs.map((s) => s.id));

const waiting = songs.filter((s) => s.review);
const missing = items.filter((s) => !known.has(s.id));
for (const s of waiting) {
  const need = [!s.composer && '작곡가', !s.form && '편성'].filter(Boolean).join('·') || '확인';
  console.log(`${s.id}\t${need}\t${titles.get(s.id) ?? '(제목 없음)'}`);
}
for (const s of missing) console.log(`${s.id}\t분류 없음\t${s.title}`);
console.log(`남은 곡: ${waiting.length + missing.length}`);
