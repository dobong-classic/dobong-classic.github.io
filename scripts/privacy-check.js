// npm run privacy: 공개될 파일과 dist/에 넣지 말아야 할 말이 있는지 찾는다.
// 재생목록 ID는 분류 메뉴 끝의 링크에 쓰는 dist/playlist.json의 playlistId에만 둔다.
// 찾을 이름은 이 파일에 적지 않고, git에서 제외한 .private-words.txt에 한 줄에 하나씩 적는다.
// 앞에 ~를 붙인 말은 음악에서도 흔히 쓰는 말이라, dist/playlist.json에 담긴 유튜브 곡 제목과 채널 이름에서는 찾지 않는다.
// 공개하기로 한 설명 문서(docs/)에서도 ~를 붙인 말은 찾지 않는다. 나머지 말은 docs/에서도 모두 찾는다.
import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { fail, root } from './lib/data.js';

const words = existsSync(root('.private-words.txt'))
  ? readFileSync(root('.private-words.txt'), 'utf8').split(/\r?\n/).map((w) => w.trim()).filter((w) => w && !w.startsWith('#'))
  : [];
if (!words.length) fail('.private-words.txt에 찾을 말이 없다');

const PATTERNS = [
  ['API 키', /AIza[\w-]{30,}/],
  ['Gemini API 키', /\bAQ\.[\w-]{20,}/],
  ['메일 주소', /[\w.+-]+@(?!users\.noreply\.github\.com)[\w-]+\.[a-z]{2,}/i],
  ['재생목록 ID', /\bPL[\w-]{16,}\b/],
];

// .gitignore로 빠지는 것을 뺀 나머지가 공개될 파일이다. dist/는 배포되므로 함께 본다.
const ignored = readFileSync(root('.gitignore'), 'utf8').split(/\r?\n/).filter((l) => l && !/^[#!]/.test(l)).map((l) => l.replace(/\/$/, ''));
const isIgnored = (f) => f !== '.env.example' && ignored.some((p) => (p === '.env*' ? f.startsWith('.env') : f === p || f.startsWith(`${p}/`)));
const all = globSync('**/*', { cwd: root('.'), exclude: (f) => f === 'node_modules' || f === '.git' })
  .concat(globSync('.*', { cwd: root('.') }), globSync('.github/**/*', { cwd: root('.') }))
  .map((f) => f.replaceAll('\\', '/'));
const files = [...new Set(all)].filter((f) => (f.startsWith('dist/') || !isIgnored(f)) && statSync(root(f)).isFile()).sort();

/** 곡 제목과 채널 이름을 비운 playlist.json. 나머지 값은 그대로 찾는다. */
const withoutTitles = (json) => JSON.stringify(JSON.parse(json), (key, v) => (key === 'title' || key === 'channel' ? '' : v));

const found = [];
for (const file of files) {
  const raw = readFileSync(root(file), 'utf8');
  const text = `${file}\n${file === 'dist/playlist.json' ? raw.replace(/"playlistId":"[\w-]+"/, '"playlistId":""') : raw}`;
  const lower = text.toLowerCase();
  const own = file === 'dist/playlist.json' ? withoutTitles(text.slice(file.length + 1)).toLowerCase() : lower;
  words.forEach((w, i) => {
    const common = w.startsWith('~');
    if (common && file.startsWith('docs/')) return;
    const word = (common ? w.slice(1) : w).toLowerCase();
    if ((common ? own : lower).includes(word)) found.push(`${file}: 목록의 ${i + 1}번째 말`);
  });
  for (const [name, re] of PATTERNS) if (re.test(text)) found.push(`${file}: ${name}`);
}
console.log(files.map((f) => `  ${f}`).join('\n'));
if (found.length) fail(`넣지 말아야 할 내용 ${found.length}건`, found);
console.log(`통과: 파일 ${files.length}개에서 찾을 말 ${words.length}개와 메일, 키, 정한 자리 밖의 재생목록 ID가 나오지 않음`);
