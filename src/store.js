// 이 브라우저에 저장하는 값. 저장이 막힌 브라우저에서도 페이지는 돌아가야 한다.

const PREFIX = 'classic-shuffle:';

export function load(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // 저장하지 못하면 이번 방문에만 기억한다.
  }
}

export function clearAll() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
