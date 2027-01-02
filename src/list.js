// 화면에 보이는 줄만 그리는 목록. 줄 높이는 CSS의 --row가 정한다.

const MARGIN = 6; // 화면 위아래로 더 그려 두는 줄 수

/** 줄이 보이는 자리(area) 안에 조금이라도, 또는 whole이면 온전히 들어 있는지 */
export const inView = (row, area, whole = false) => (whole
  ? row.top >= area.top && row.bottom <= area.bottom
  : row.bottom > area.top && row.top < area.bottom);

/** 줄을 보이는 자리의 가운데에 놓으려면 얼마나 내려가야 하는지. 자리가 줄보다 좁으면 줄의 위를 맞춘다. */
export const toCenter = (row, area) => row.top - area.top - Math.max(0, (area.bottom - area.top - (row.bottom - row.top)) / 2);

export class VirtualList {
  constructor(element, renderRow) {
    this.element = element;
    this.renderRow = renderRow;
    this.items = [];
    this.rows = new Map();
    this.pending = false;
    const later = () => {
      if (this.pending) return;
      this.pending = true;
      requestAnimationFrame(() => {
        this.pending = false;
        this.draw();
      });
    };
    addEventListener('scroll', later, { passive: true });
    addEventListener('resize', () => {
      this.clear();
      later();
    });
  }

  set(items) {
    this.items = items;
    this.clear();
    this.draw();
  }

  clear() {
    for (const row of this.rows.values()) row.remove();
    this.rows.clear();
  }

  rowHeight() {
    return parseFloat(getComputedStyle(this.element).getPropertyValue('--row')) * parseFloat(getComputedStyle(document.documentElement).fontSize);
  }

  /** 그려져 있지 않은 줄도 화면의 어디쯤인지 안다. */
  place(i) {
    const height = this.rowHeight();
    const top = this.element.getBoundingClientRect().top + i * height;
    return { top, bottom: top + height };
  }

  draw() {
    const height = this.rowHeight();
    this.element.style.height = `${this.items.length * height}px`;
    const top = -this.element.getBoundingClientRect().top;
    const first = Math.max(0, Math.floor(top / height) - MARGIN);
    const last = Math.min(this.items.length - 1, Math.ceil((top + innerHeight) / height) + MARGIN);

    for (const [i, row] of this.rows) {
      if (i < first || i > last) {
        row.remove();
        this.rows.delete(i);
      }
    }
    for (let i = first; i <= last; i += 1) {
      if (this.rows.has(i)) continue;
      const row = this.renderRow(this.items[i]);
      row.style.top = `${i * height}px`;
      row.setAttribute('aria-posinset', i + 1);
      row.setAttribute('aria-setsize', this.items.length);
      // 키보드와 화면 낭독기가 순서대로 읽도록 자리를 지켜 넣는다.
      const after = [...this.rows.keys()].filter((k) => k > i);
      this.element.insertBefore(row, after.length ? this.rows.get(Math.min(...after)) : null);
      this.rows.set(i, row);
    }
  }

  eachRow(fn) {
    for (const [i, row] of this.rows) fn(row, this.items[i]);
  }
}
