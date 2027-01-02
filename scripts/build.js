// npm run build: 분류를 합쳐 dist/에 페이지를 만든다. --sample이면 표본으로 만든다.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fail, loadCache, loadData, loadSample, readJson, root } from './lib/data.js';
import { lastAdded, updatedText } from '../src/catalog.js';
import { buildPlaylist, shrinkProblem } from './lib/playlist.js';

const config = readJson(root('config.json'));
const { dict, songs, errors } = loadData();
if (errors.length) fail(`데이터 형식 오류 ${errors.length}건`, errors);

const source = process.argv.includes('--sample') ? loadSample() : loadCache();
if (!source) fail('곡 목록이 없다. 먼저 npm run fetch를 실행한다');
const problem = shrinkProblem(source, songs, config.minKnownRatio);
if (problem) fail(problem);

const playlist = buildPlaylist(source, songs, dict);

// 카카오톡 같은 곳의 미리보기 그림은 완전한 주소여야 나온다. 주소를 정하기 전에는 넣지 않는다.
const address = config.address && new URL(config.address.replace(/\/*$/, '/')).href;
const card = address ? [
  `<meta property="og:url" content="${address}">`,
  `<meta property="og:image" content="${address}card.jpg?v=3">`,
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  `<meta property="og:image:alt" content="${config.title}">`,
  '<meta name="twitter:card" content="summary_large_image">',
].join('\n  ') : '';

// 곡 목록이 온 뒤에 적으면 단추와 제목이 움직이므로, 대문의 곡 수와 날짜는 처음부터 넣어 둔다.
const day = lastAdded(playlist.songs);
const updated = playlist.sample ? '표본 시험판' : `<time datetime="${day}">${updatedText(day)}</time>`;

rmSync(root('dist'), { recursive: true, force: true });
cpSync(root('src'), root('dist'), { recursive: true });
for (const page of ['index.html', 'privacy.html']) {
  const html = readFileSync(root(`src/${page}`), 'utf8')
    .replaceAll('{{TITLE}}', config.title)
    .replace('{{CARD}}', card)
    .replace('{{COUNT}}', `${playlist.counts.playable.toLocaleString('ko-KR')}곡`)
    .replace('{{UPDATED}}', updated)
    .replace('{{ROBOTS}}', config.noindex ? '<meta name="robots" content="noindex">' : '');
  writeFileSync(root(`dist/${page}`), html);
}
writeFileSync(root('dist/playlist.json'), JSON.stringify(playlist));

const c = playlist.counts;
console.log(`빌드 완료${source.sample ? ' (표본)' : ''}: 전체 ${c.total}곡, 재생 가능 ${c.playable}, 삭제·비공개·국내 차단 ${c.unavailable}, 페이지에서 뺌 ${c.hidden}, 외부 재생 불가 ${c.notEmbeddable}, 분류 대기 ${c.review}`);
if (!address) console.log('config.json의 address가 비어 있어 공유 미리보기 그림은 아직 넣지 않았다');
