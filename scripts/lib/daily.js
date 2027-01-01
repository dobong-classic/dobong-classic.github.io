// 매일의 실행이 무엇을 묻고, 어떻게 적고, 언제 배포할지 정한다.

/** 분류표에 없는 새 곡과, 지난 실행에서 확인하지 못해 분류 대기로 남긴 곡. 사람이나 AI Agent가 적은 줄은 다시 묻지 않는다. */
export function findTargets(source, songs) {
  const byId = new Map(songs.map((s) => [s.id, s]));
  return {
    added: source.items.filter((item) => !byId.has(item.id)).map((item) => item.id),
    waiting: source.items.filter((item) => byId.get(item.id)?.review && byId.get(item.id).by === 'gemini').map((item) => item.id),
  };
}

/** 이번에 물을 곡. 새 곡을 먼저 놓고, 남는 자리에서 분류 대기 곡을 날짜에 따라 돌아가며 고른다. */
export function pickTargets({ added, waiting }, { retry, max, day = 0 }) {
  const first = added.slice(0, max);
  const room = retry ? max - first.length : 0;
  if (waiting.length <= room) return [...first, ...waiting];
  const from = (day * room) % waiting.length;
  return [...first, ...[...waiting, ...waiting].slice(from, from + room)];
}

/**
 * 새로 받은 줄을 분류표에 넣는다. 새 곡은 끝에 더하고, 분류 대기 곡은 그 자리에서 바꾼다.
 * 다시 물었는데도 확인하지 못했으면 앞의 줄을 그대로 둔다.
 */
export function mergeSongs(songs, made) {
  const byId = new Map(made.map((s) => [s.id, s]));
  let resolved = 0;
  const kept = songs.map((old) => {
    const now = byId.get(old.id);
    byId.delete(old.id);
    if (!now || now.review || !old.review || old.by !== 'gemini') return old;
    resolved += 1;
    return now;
  });
  return { songs: [...kept, ...byId.values()], added: byId.size, resolved };
}

/** 지금 올라가 있는 페이지의 곡 가운데 재생목록에서 사라졌거나 더는 재생할 수 없는 곡의 수 */
export function countGone(page, source) {
  const now = new Map(source.items.map((item) => [item.id, item]));
  return page.songs.filter((s) => !now.has(s.id) || (s.embeddable && !now.get(s.id).embeddable)).length;
}
