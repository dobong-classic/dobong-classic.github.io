// npm run suggest -- <영상ID>: 한 곡의 분류 초안을 출력한다. 파일은 고치지 않는다.
import { existsSync } from 'node:fs';
import { fail, loadCache, loadData, loadSample, SAMPLE, songLine } from './lib/data.js';
import { suggest } from './lib/classify.js';
import { fetchVideos } from './lib/youtube.js';

const id = process.argv.slice(2).find((a) => /^[\w-]{11}$/.test(a));
if (!id) fail('영상 ID 11자가 필요하다. 예: npm run suggest -- EqRcI3NmoQQ');

const { dict, songs, errors } = loadData();
if (errors.length) fail(`데이터 형식 오류 ${errors.length}건`, errors);

const known = [loadCache(), existsSync(SAMPLE) ? loadSample() : null].flatMap((s) => s?.items ?? []);
let title = known.find((s) => s.id === id)?.title;
if (!title && process.env.YOUTUBE_API_KEY) {
  try {
    title = (await fetchVideos([id], process.env.YOUTUBE_API_KEY)).get(id)?.snippet.title;
  } catch (e) {
    fail(e.message);
  }
}
if (!title) fail('제목을 찾지 못했다. 영상 ID와 .env.local의 API 키를 확인한다');

const { song, newComposer, how } = suggest(id, title, dict);
const reasons = { name: '제목의 이름', multi: '이름이 여럿', credit: '"작곡" 표기', work: '작품명', unknown: '찾지 못함' };
console.log(`제목: ${title}`);
console.log(`작곡가 근거: ${reasons[how]}`);
if (songs.some((s) => s.id === id)) console.log('주의: songs.jsonl에 이미 있는 곡이다');
if (newComposer) console.log(`composers.json에 추가할 항목:\n${JSON.stringify(newComposer)}`);
console.log(`songs.jsonl에 추가할 줄:\n${songLine(song)}`);
