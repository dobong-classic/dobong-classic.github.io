// 곡 목록과 분류를 합쳐 페이지가 읽는 playlist.json을 만든다.

export function buildPlaylist(source, songs, dict) {
  const byId = new Map(songs.map((s) => [s.id, s]));
  const composers = new Map(dict.composers.map((c) => [c.id, c]));
  const used = new Set();

  // hide: 음악이 아니어서 페이지에서만 빼기로 한 영상. 유튜브 재생목록에는 그대로 있다.
  const shown = source.items.filter((item) => !byId.get(item.id)?.hide);
  const merged = shown.map((item) => {
    const c = byId.get(item.id) ?? { composer: null, form: null, review: true };
    for (const id of c.composer ?? []) used.add(id);
    const eras = c.era ? [c.era] : [...new Set((c.composer ?? []).map((id) => composers.get(id).era))];
    // 방문자가 받을 양을 줄이려고 화면에 쓰는 값만 담는다.
    const { id, title, addedAt, embeddable } = item;
    return {
      id,
      title,
      addedAt,
      embeddable,
      composer: c.composer,
      form: c.form,
      era: eras,
      ...(c.review && { review: true }),
    };
  });

  const count = (test) => merged.filter(test).length;
  return {
    builtAt: source.fetchedAt,
    ...(source.sample && { sample: true }),
    ...(source.playlistId && { playlistId: source.playlistId }), // 분류 메뉴 끝의 재생목록 링크
    counts: {
      total: source.items.length + source.unavailable,
      playable: count((s) => s.embeddable),
      unavailable: source.unavailable,
      hidden: source.items.length - shown.length,
      notEmbeddable: count((s) => !s.embeddable),
      review: count((s) => s.review),
    },
    composers: Object.fromEntries([...used].map((id) => {
      const { ko, en, era, aliases } = composers.get(id);
      return [id, { ko, en, era, aliases }];
    })),
    songs: merged,
  };
}

/** 목록이 비었거나 분류해 둔 곡이 많이 사라졌으면 이유를 돌려준다. */
export function shrinkProblem(source, songs, minKnownRatio) {
  if (!source.items.length) return '재생할 곡이 하나도 없다';
  if (source.sample || !songs.length) return null;
  const listed = new Set(source.listedIds);
  const ratio = songs.filter((s) => listed.has(s.id)).length / songs.length;
  if (ratio >= minKnownRatio) return null;
  return `songs.jsonl의 곡 가운데 재생목록에 있는 비율이 ${(ratio * 100).toFixed(1)}%로 기준 ${minKnownRatio * 100}%보다 낮다. 정말 줄어든 것이면 config.json의 minKnownRatio를 고친다`;
}
