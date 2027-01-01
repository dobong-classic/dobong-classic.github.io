// 재생 제어. 오류가 나면 규칙에 따라 다시 시도하거나, 다음 곡으로 가거나, 멈춘다.
// player는 load(id), cue(id), play(), pause()를 가진 객체다.

const MAX_FAILS = 5;
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;

export class Playback {
  constructor({ player, queue, onChange = () => {}, onNotice = () => {} }) {
    Object.assign(this, { player, queue, onChange, onNotice });
    this.blocked = new Set(); // 이번 방문 동안 건너뛸 곡
    this.fails = 0;
    this.retried = false;
    this.playing = false;
    this.started = false; // 사용자가 재생을 시작했는지
    this.halted = false;
    this.heard = false; // 지금 곡이 한 번이라도 재생됐는지
  }

  /** 지금 곡을 재생한다. 사용자가 누른 동작에서 부른다. */
  start() {
    this.fails = 0;
    this.halted = false;
    this.started = true;
    this.onNotice(null);
    this.#open(this.queue.current);
  }

  /** 지난번에 듣던 곡을 재생하지 않고 준비만 한다. */
  prepare() {
    this.started = false;
    this.#open(this.queue.current);
  }

  toggle() {
    if (this.halted) this.start();
    else if (this.playing) this.player.pause();
    else {
      this.started = true;
      this.player.play();
    }
  }

  next() {
    this.#skip(this.queue.next(this.blocked));
  }

  prev() {
    this.#skip(this.queue.prev(this.blocked));
  }

  #skip(id) {
    this.fails = 0;
    this.halted = false;
    this.started = true;
    this.onNotice(null);
    this.#open(id);
  }

  #open(id) {
    this.retried = false;
    this.playing = false;
    this.heard = false;
    if (!id) {
      this.#halt('all-failed');
      return;
    }
    if (this.started) this.player.load(id);
    else this.player.cue(id);
    this.onChange();
  }

  #halt(type) {
    this.halted = true;
    this.playing = false;
    this.onNotice({ type });
    this.onChange();
  }

  onState(state) {
    if (state === PLAYING) {
      this.fails = 0;
      this.retried = false;
      this.halted = false;
      this.started = true;
      this.playing = true;
      this.heard = true;
      this.onNotice(null, { keepSkipped: true });
      this.onChange();
    } else if (state === PAUSED) {
      this.playing = false;
      this.onChange();
    } else if (state === ENDED) {
      // 영상 끝의 광고 때문에 끝났다는 신호가 두 번 와도 다음 곡을 건너뛰지 않는다.
      if (!this.heard) return;
      this.onNotice(null);
      this.#open(this.queue.next(this.blocked));
    }
  }

  onAutoplayBlocked() {
    this.playing = false;
    this.onNotice({ type: 'press-play' });
    this.onChange();
  }

  onError(code) {
    if (this.halted) return;
    if (code === 153) {
      this.#halt('referrer'); // 모든 곡에서 나는 설정 문제라 건너뛰지 않는다.
      return;
    }
    const id = this.queue.current;
    if (code === 5 && !this.retried) {
      this.retried = true;
      if (this.started) this.player.load(id);
      else this.player.cue(id);
      return;
    }
    if (code !== 5) this.blocked.add(id);
    this.fails += 1;
    if (this.fails >= MAX_FAILS) {
      this.#halt('all-failed');
      return;
    }
    this.onNotice({ type: 'skipped', id, code });
    this.#open(this.queue.next(this.blocked));
  }
}
