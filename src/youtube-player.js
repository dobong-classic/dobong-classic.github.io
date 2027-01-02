// 유튜브 IFrame Player API를 불러와 Playback이 쓰는 모양으로 감싼다.
// 동의를 받기 전에는 이 함수를 부르지 않으므로 유튜브에 아무 요청도 가지 않는다.

const LOAD_TIMEOUT = 15000;

function loadApi() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => reject(new Error('timeout')), LOAD_TIMEOUT);
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve();
    };
    script.onerror = () => {
      clearTimeout(timer);
      script.remove();
      reject(new Error('script'));
    };
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.append(script);
  });
}

export async function createPlayer(element, { videoId, autoplay, onState, onError, onAutoplayBlocked }) {
  if (!window.YT?.Player) await loadApi();
  return new Promise((resolve) => {
    const yt = new window.YT.Player(element, {
      width: '100%',
      height: '100%',
      videoId,
      playerVars: { autoplay: autoplay ? 1 : 0, playsinline: 1, rel: 0, hl: 'ko', origin: location.origin },
      events: {
        onReady: () => resolve({
          load: (id, at) => (at ? yt.loadVideoById(id, at) : yt.loadVideoById(id)),
          cue: (id) => yt.cueVideoById(id),
          play: () => yt.playVideo(),
          pause: () => yt.pauseVideo(),
          time: () => yt.getCurrentTime(),
        }),
        onStateChange: (e) => onState(e.data),
        onError: (e) => onError(e.data),
        onAutoplayBlocked,
      },
    });
  });
}
