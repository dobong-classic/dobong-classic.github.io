// npm run check: songs.jsonl과 composers.json의 형식을 검사한다.
import { fail, loadData } from './lib/data.js';

const { dict, songs, errors } = loadData();
if (errors.length) fail(`데이터 형식 오류 ${errors.length}건`, errors);
console.log(`통과: 곡 ${songs.length}줄, 작곡가 ${dict.composers.length}명`);
