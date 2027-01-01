// npm run fetch: 유튜브에서 곡 목록 전체를 받아 .cache/youtube.json에 둔다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { CACHE, fail, readJson, root } from './lib/data.js';
import { fetchPlaylist } from './lib/youtube.js';

const { YOUTUBE_API_KEY: key, YOUTUBE_PLAYLIST_ID: playlistId } = process.env;
if (!key || !playlistId) fail('YOUTUBE_API_KEY와 YOUTUBE_PLAYLIST_ID가 필요하다. 로컬에서는 .env.local에 넣는다');

try {
  const result = await fetchPlaylist({ key, playlistId, region: readJson(root('config.json')).region });
  mkdirSync(root('.cache'), { recursive: true });
  writeFileSync(CACHE, JSON.stringify({ ...result, playlistId }));
  console.log(`받음: ${result.items.length}곡, 삭제·비공개 ${result.unavailable}, 아동용이라 뺀 곡 ${result.madeForKids}`);
} catch (e) {
  fail(e.message);
}
