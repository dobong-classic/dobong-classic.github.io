// YouTube Data API v3에서 곡 목록을 받는다.
// 키는 주소가 아니라 헤더로 보내 로그나 오류 메시지에 남지 않게 한다.
// 재생목록 주인 이름(snippet.channelTitle)과 통계(statistics)는 받거나 저장하지 않는다.

const API = 'https://www.googleapis.com/youtube/v3';

async function call(path, params, key, fetchFn) {
  const res = await fetchFn(`${API}/${path}?${new URLSearchParams(params)}`, { headers: { 'X-Goog-Api-Key': key } });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const reason = body.error?.errors?.[0]?.reason ?? body.error?.status ?? '이유 없음';
    throw new Error(`YouTube API ${path} 오류: HTTP ${res.status} (${reason})`);
  }
  return res.json();
}

export function seconds(iso) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso ?? '');
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0;
}

/** UTC 시각을 한국 날짜(YYYY-MM-DD)로 바꾼다. */
export const koreanDate = (iso) => new Date(Date.parse(iso) + 9 * 3600 * 1000).toISOString().slice(0, 10);

const blockedIn = (region, r) => Boolean(r && (r.blocked?.includes(region) || (r.allowed && !r.allowed.includes(region))));

export async function fetchVideos(ids, key, fetchFn = fetch) {
  const videos = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const page = await call('videos', {
      part: 'snippet,contentDetails,status',
      fields: 'items(id,snippet(title,channelTitle),contentDetails(duration,regionRestriction),status(embeddable,madeForKids))',
      id: ids.slice(i, i + 50).join(','),
      maxResults: '50',
    }, key, fetchFn);
    for (const v of page.items ?? []) videos.set(v.id, v);
  }
  return videos;
}

const clip = (text, max) => (text ?? '').normalize('NFC').slice(0, max);

/** 분류의 근거로 쓸 설명과 댓글을 받는다. 어디에도 저장하지 않는다. 댓글을 쓴 사람의 이름은 받지 않는다. */
export async function fetchDetails(ids, key, fetchFn = fetch) {
  const details = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const page = await call('videos', {
      part: 'snippet,contentDetails,status',
      fields: 'items(id,snippet(title,channelTitle,description),contentDetails(duration),status(privacyStatus))',
      id: ids.slice(i, i + 50).join(','),
      maxResults: '50',
    }, key, fetchFn);
    for (const v of page.items ?? []) {
      details.set(v.id, {
        id: v.id,
        title: clip(v.snippet.title, 300),
        channel: clip(v.snippet.channelTitle, 100),
        description: clip(v.snippet.description, 5000),
        comments: [],
        sec: seconds(v.contentDetails?.duration),
        public: v.status?.privacyStatus === 'public',
      });
    }
  }
  return details;
}

/** 댓글 가운데 위의 20개. 댓글을 막아 둔 영상이면 빈 배열이다. */
export async function fetchComments(id, key, fetchFn = fetch) {
  try {
    const page = await call('commentThreads', {
      part: 'snippet',
      fields: 'items(snippet(topLevelComment(snippet(textDisplay))))',
      videoId: id,
      order: 'relevance',
      textFormat: 'plainText',
      maxResults: '20',
    }, key, fetchFn);
    return (page.items ?? []).map((t) => clip(t.snippet.topLevelComment.snippet.textDisplay, 400));
  } catch (e) {
    if (/commentsDisabled|videoNotFound/.test(e.message)) return [];
    throw e;
  }
}

/** 같은 곡의 다른 영상들의 제목과 설명 첫머리. 한 번에 하루 한도 10,000 가운데 100을 쓴다. 실패하면 빈 배열이다. */
export async function searchTexts(query, id, key, fetchFn = fetch) {
  try {
    const page = await call('search', {
      part: 'snippet', type: 'video', maxResults: '25', q: query.slice(0, 100),
      fields: 'items(id/videoId,snippet(title,description))',
    }, key, fetchFn);
    const plain = (t) => clip(t, 300).replace(/&(amp|quot|#39);/g, (_, x) => ({ amp: '&', quot: '"', '#39': "'" })[x]);
    return (page.items ?? []).filter((x) => x.id?.videoId !== id).map((x) => `${plain(x.snippet.title)} ${plain(x.snippet.description)}`);
  } catch {
    return [];
  }
}

export async function fetchPlaylist({ key, playlistId, region = 'KR', fetchFn = fetch }) {
  const entries = new Map(); // 같은 영상이 두 번 들어 있으면 먼저 나온 것만 쓴다.
  let pageToken;
  do {
    const page = await call('playlistItems', {
      part: 'snippet',
      fields: 'nextPageToken,items(snippet(publishedAt,title,videoOwnerChannelTitle,resourceId/videoId))',
      playlistId,
      maxResults: '50',
      ...(pageToken && { pageToken }),
    }, key, fetchFn);
    for (const { snippet } of page.items ?? []) {
      const id = snippet.resourceId.videoId;
      if (!entries.has(id)) entries.set(id, snippet);
    }
    pageToken = page.nextPageToken;
  } while (pageToken);

  const videos = await fetchVideos([...entries.keys()], key, fetchFn);
  const items = [];
  const unavailableIds = [];
  let madeForKids = 0;
  for (const [id, s] of entries) {
    const v = videos.get(id);
    // 이 나라에서 막힌 영상은 유튜브에 가도 볼 수 없으므로 없는 영상과 같이 다룬다.
    const gone = !v || s.title === 'Deleted video' || s.title === 'Private video';
    if (gone || blockedIn(region, v.contentDetails?.regionRestriction)) {
      unavailableIds.push(id);
    } else if (v.status?.madeForKids) {
      madeForKids += 1;
    } else {
      items.push({
        id,
        title: s.title,
        channel: s.videoOwnerChannelTitle ?? '',
        sec: seconds(v.contentDetails?.duration),
        addedAt: koreanDate(s.publishedAt),
        embeddable: v.status?.embeddable !== false,
      });
    }
  }
  return { fetchedAt: new Date().toISOString(), items, listedIds: [...entries.keys()], unavailable: unavailableIds.length, madeForKids };
}
