// 줄어든 곡명에 마우스를 대면 전체 곡명을 적은 쪽지를 보여 준다.

const GAP = 4; // 곡명과 쪽지 사이
const WAIT = 120; // 지나가는 마우스에는 뜨지 않게 기다리는 시간

/** 글이 자리에 다 들어가지 않아 "…"로 줄었는지 */
export const isCut = (box) => box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight + 2;

/** 쪽지의 위쪽 자리. 곡명 바로 아래에 두고, 화면 아래로 넘치면 위에 둔다. 플레이어에서는 영상을 가리지 않게 늘 아래에 둔다. */
export function noteTop(title, height, screen, belowOnly = false) {
  const below = title.bottom + GAP;
  const above = title.top - GAP - height;
  return !belowOnly && below + height > screen && above >= 0 ? above : below;
}

/** find(element)는 마우스가 놓인 곳의 { area, box, text, hint, belowOnly }를, 곡명이 아니면 null을 준다. 쪽지를 치우는 함수를 돌려준다. */
export function showFullTitles(find) {
  const note = document.createElement('div');
  note.className = 'full-title';
  note.setAttribute('aria-hidden', 'true'); // 화면 낭독기는 줄어든 곡명도 끝까지 읽는다.
  note.hidden = true;
  document.body.append(note);
  let area = null;
  let timer;

  const hide = () => {
    clearTimeout(timer);
    area = null;
    note.hidden = true;
  };

  const show = ({ box, text, hint, belowOnly }) => {
    const small = document.createElement('small');
    small.textContent = hint ?? '';
    note.replaceChildren(text, ...(hint ? [small] : []));
    note.hidden = false;
    const place = box.getBoundingClientRect();
    const style = getComputedStyle(note);
    const edge = parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
    note.style.maxWidth = `${place.width + edge * 2}px`; // 옆 칸의 영상을 덮지 않는다.
    note.style.left = `${place.left - edge}px`; // 쪽지의 글이 곡명과 같은 줄에서 시작한다.
    note.style.top = `${noteTop(place, note.offsetHeight, innerHeight, belowOnly)}px`;
  };

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const found = find(e.target);
    if (found && found.area === area) return;
    hide();
    if (!found || !isCut(found.box)) return;
    area = found.area;
    timer = setTimeout(show, WAIT, found);
  });
  document.documentElement.addEventListener('pointerleave', hide);
  document.addEventListener('pointerdown', hide);
  document.addEventListener('keydown', hide);
  addEventListener('scroll', hide, { passive: true });
  addEventListener('resize', hide);
  return hide;
}
