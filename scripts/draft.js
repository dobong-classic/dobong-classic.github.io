// npm run draft: 분류가 없는 곡 전부의 초안을 songs.jsonl에 추가한다.
//   --sample   표본으로 만든다
//   --refresh  by가 rule인 줄도 다시 만든다 (사전을 고친 뒤에 쓴다). duet과 person은 건드리지 않는다
import { fail, loadCache, loadData, loadSample, writeComposers, writeSongs } from './lib/data.js';
import { suggest } from './lib/classify.js';

const { dict, songs, errors } = loadData();
if (errors.length) fail(`데이터 형식 오류 ${errors.length}건`, errors);
const source = process.argv.includes('--sample') ? loadSample() : loadCache();
if (!source) fail('곡 목록이 없다. 먼저 npm run fetch를 실행한다');

const refresh = process.argv.includes('--refresh');
const byId = new Map(songs.map((s) => [s.id, s]));
const how = {};
let added = 0;
let changed = 0;
let newComposers = 0;

for (const item of source.items) {
  const old = byId.get(item.id);
  if (old && !(refresh && old.by === 'rule')) continue;
  const s = suggest(item.id, item.title, dict);
  if (s.newComposer) {
    if (dict.composers.some((c) => c.id === s.newComposer.id)) {
      s.song.composer = null; // 로마자가 같은 다른 사람이므로 사람이 정한다
      s.song.review = true;
    } else {
      dict.composers.push(s.newComposer);
      newComposers += 1;
    }
  }
  if (!old) added += 1;
  else if (JSON.stringify(old) !== JSON.stringify(s.song)) changed += 1;
  how[s.how] = (how[s.how] ?? 0) + 1;
  byId.set(item.id, s.song);
}

if (newComposers) writeComposers(dict);
writeSongs([...byId.values()]);
console.log(`추가 ${added}곡, 바뀜 ${changed}곡, 새 작곡가 ${newComposers}명`);
console.log('작곡가 근거:', how);
