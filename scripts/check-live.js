// npm run check-live: 지금 올라가 있는 페이지와 방금 받은 곡 목록을 견주어, 그사이 유튜브에서 삭제되거나 막힌 영상이 있는지 본다.
import { fail, loadCache, readJson, root, setOutput } from './lib/data.js';
import { countGone } from './lib/daily.js';

const source = loadCache();
if (!source) fail('곡 목록이 없다. 먼저 npm run fetch를 실행한다');
const { address } = readJson(root('config.json'));
if (!address) fail('config.json의 address가 비어 있다');

let gone;
try {
  const res = await fetch(new URL('playlist.json', address), { cache: 'no-store', signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  gone = countGone(await res.json(), source);
} catch (e) {
  // 페이지를 읽을 수 없으면 다시 배포해 본다.
  console.log(`올라가 있는 곡 목록을 읽지 못해 다시 배포한다 (${e.message})`);
  setOutput('deploy', 'true');
  process.exit(0);
}
console.log(gone ? `뺄 영상 ${gone}` : '뺄 영상 없음');
if (gone) setOutput('deploy', 'true');
