// 셔플 순서와 현재 위치. 화면이나 유튜브와 상관없는 계산만 한다.

/** Fisher–Yates. 모든 순서가 같은 확률로 나온다. */
export function shuffle(ids, random = Math.random) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Queue {
  constructor(random = Math.random) {
    this.random = random;
    this.order = [];
    this.pos = 0;
    this.shuffled = false;
  }

  get current() {
    return this.order[this.pos] ?? null;
  }

  startShuffle(ids) {
    this.order = shuffle(ids, this.random);
    this.pos = 0;
    this.shuffled = true;
  }

  startInOrder(ids, startId = ids[0]) {
    this.order = [...ids];
    this.pos = Math.max(0, ids.indexOf(startId));
    this.shuffled = false;
  }

  /** 다음 곡. 한 바퀴를 다 돌면 셔플은 새로 섞고, 순서대로 듣기는 처음으로 간다. */
  next(blocked = new Set()) {
    for (let i = this.pos + 1; i < this.order.length; i += 1) {
      if (!blocked.has(this.order[i])) return this.#moveTo(i);
    }
    const last = this.current;
    if (this.shuffled) {
      this.order = shuffle(this.order, this.random);
      if (this.order.length > 1 && this.order[0] === last) this.order.push(this.order.shift());
    }
    const first = this.order.findIndex((id) => !blocked.has(id));
    return first < 0 ? null : this.#moveTo(first);
  }

  prev(blocked = new Set()) {
    for (let i = this.pos - 1; i >= 0; i -= 1) {
      if (!blocked.has(this.order[i])) return this.#moveTo(i);
    }
    return this.current;
  }

  #moveTo(i) {
    this.pos = i;
    return this.order[i];
  }

  save() {
    return { order: this.order, pos: this.pos, shuffled: this.shuffled };
  }

  /**
   * 저장한 순서를 되살린다. ids는 지금 그 묶음에 있는 곡이다.
   * 없어진 곡은 빼고, 새로 들어온 곡은 아직 듣지 않은 자리에 섞어 넣는다.
   */
  restore(saved, ids) {
    if (!Array.isArray(saved?.order) || !Number.isInteger(saved.pos)) return false;
    const now = new Set(ids);
    const currentId = saved.order[saved.pos];
    if (!saved.shuffled) {
      if (!now.has(currentId)) return false;
      this.startInOrder(ids, currentId);
      return true;
    }
    const heard = saved.order.slice(0, saved.pos).filter((id) => now.has(id));
    const rest = saved.order.slice(saved.pos).filter((id) => now.has(id));
    const known = new Set([...heard, ...rest]);
    const added = ids.filter((id) => !known.has(id));
    // 듣던 곡은 그대로 두고 그 뒤만 새 곡과 섞는다.
    const keep = rest[0] === currentId ? rest.splice(0, 1) : [];
    const upcoming = added.length ? shuffle([...rest, ...added], this.random) : rest;
    this.order = [...heard, ...keep, ...upcoming];
    this.pos = Math.min(heard.length, this.order.length - 1);
    this.shuffled = true;
    return this.order.length > 0;
  }
}
