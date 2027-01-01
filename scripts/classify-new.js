// npm run classify: 분류표에 없는 새 곡을 Gemini에게 물어 data/에 적는다.
//   --retry   남는 자리에서 분류 대기로 남은 곡도 다시 묻는다
// 사람이나 AI Agent가 적은 줄은 고치지 않는다 (D2). 확인하지 못한 곡은 review로 적어 분류 대기로 남긴다 (D1).
// 오류로 묻지 못한 새 곡은 적지 않으므로 다음에 돌 때 다시 묻는다. 그래도 페이지에는 "작곡가 확인 전"으로 나온다.
import { findTargets, mergeSongs, pickTargets } from './lib/daily.js';
import { fail, loadCache, loadData, readJson, root, setOutput, writeComposers, writeSongs } from './lib/data.js';
import { createGemini, GeminiError } from './lib/gemini.js';
import { classifyVideo } from './lib/judge.js';
import { fetchComments, fetchDetails, searchTexts } from './lib/youtube.js';

const MAX_SONGS = 15; // 한 번에 묻는 곡 수. 무료 한도를 넘지 않게 한다.

const { GEMINI_API_KEY: key, YOUTUBE_API_KEY: youtubeKey } = process.env;
if (!youtubeKey) fail('YOUTUBE_API_KEY가 필요하다');
const { dict, songs, errors } = loadData();
if (errors.length) fail(`데이터 형식 오류 ${errors.length}건`, errors);
const source = loadCache();
if (!source) fail('곡 목록이 없다. 먼저 npm run fetch를 실행한다');

const targets = findTargets(source, songs);
// 분류가 모두 실패해도 새 곡은 페이지에 올린다.
if (targets.added.length) setOutput('deploy', 'true');
const ids = pickTargets(targets, { retry: process.argv.includes('--retry'), max: MAX_SONGS, day: Math.floor(Date.now() / 86_400_000) });
if (!ids.length) {
  console.log('새 곡 없음');
  process.exit(0);
}
// 키가 없어도 멈추지 않는다. 새 곡은 "작곡가 확인 전"으로 올라가고, 키를 넣은 뒤에 묻는다.
if (!key) {
  console.log(`GEMINI_API_KEY가 없어 분류하지 않음: 새 곡 ${targets.added.length}, 분류 대기 ${targets.waiting.length}`);
  process.exit(0);
}

const ask = createGemini({ key, model: readJson(root('config.json')).geminiModel });
const made = [];
const newComposers = [];
let failed = 0;
let details;
try {
  details = await fetchDetails(ids, youtubeKey);
} catch (e) {
  fail(e.message);
}
for (const [id, video] of details) {
  try {
    video.comments = await fetchComments(id, youtubeKey);
    const result = await classifyVideo(video, dict, ask, { find: (q) => searchTexts(q, id, youtubeKey) });
    if (!result.song.review || targets.added.includes(id)) { // 적지 않을 줄의 작곡가는 더하지 않는다
      dict.composers.push(...result.newComposers);
      newComposers.push(...result.newComposers);
    }
    made.push(result.song);
    console.log(`${id}: ${result.song.review ? `분류 대기 (${result.why.join(', ')})` : '분류함'}`);
  } catch (e) {
    if (!(e instanceof GeminiError) && !/^YouTube API/.test(e.message)) throw e;
    failed += 1;
    console.log(`${id}: 다음에 다시 물음 (${e.message})`);
    if (e.kind === 'day') break;
  }
}

if (newComposers.length) writeComposers(dict);
const merged = mergeSongs(songs, made);
if (merged.added || merged.resolved) writeSongs(merged.songs);
if (merged.resolved) setOutput('deploy', 'true');
const held = made.filter((s) => s.review).length;
console.log(`새 곡 ${targets.added.length} 가운데 ${merged.added}곡을 적음, 분류 대기에서 새로 분류 ${merged.resolved}, 확인하지 못함 ${held}, 새 작곡가 ${newComposers.length}, 오류 ${failed}`);
if (failed && !made.length) fail('한 곡도 묻지 못했다');
