// 화면에 보이는 줄만 그리는 목록. 줄 높이는 CSS의 --row가 정한다.

const MARGIN = 6; // 화면 위아래로 더 그려 두는 줄 수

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

  draw() {
    const probe = parseFloat(getComputedStyle(this.element).getPropertyValue('--row'));
    const height = probe * parseFloat(getComputedStyle(document.documentElement).fontSize);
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
