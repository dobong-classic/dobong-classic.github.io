// Gemini API(Interactions API)에 영상 한 편을 묻고 JSON 답을 받는다.
// 키는 주소가 아니라 헤더로 보낸다. 오류에는 상태 코드와 종류만 남기고, API가 보낸 문장은 옮기지 않는다.

const API = 'https://generativelanguage.googleapis.com/v1beta/interactions';

/** 물어볼 수 있는 모델과 1분에 보내는 요청 수. 무료 한도(각각 15회와 5회로 알려져 있다)보다 조금 느리게 보낸다. */
export const MODELS = { 'gemini-3.5-flash-lite': 10, 'gemini-3.8-flash': 4 };

/** kind: day(하루 한도), rate(분당 한도), request(요청 거절), server(서버 오류), network, answer(답의 형식) */
export class GeminiError extends Error {
  constructor(kind, detail) {
    super(`Gemini API 오류: ${kind} (${detail})`);
    this.kind = kind;
    this.detail = detail;
  }
}

/** 오류 본문에서 기다리라는 초와, 하루 한도인지를 읽는다. */
function readLimit(body) {
  const text = JSON.stringify(body ?? {});
  const delay = /"retryDelay":"(\d+(?:\.\d+)?)s"/.exec(text)?.[1];
  return { day: /per[ _-]?day/i.test(text), delay: delay ? Math.ceil(Number(delay)) : null };
}

async function callOnce(body, key, fetchFn) {
  let res;
  try {
    res = await fetchFn(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(180_000),
    });
  } catch {
    throw new GeminiError('network', '응답 없음');
  }
  const data = await res.json().catch(() => null);
  if (res.status === 429) {
    const limit = readLimit(data);
    throw Object.assign(new GeminiError(limit.day ? 'day' : 'rate', 'HTTP 429'), { delay: limit.delay });
  }
  if (!res.ok) throw new GeminiError(res.status >= 500 ? 'server' : 'request', `HTTP ${res.status}`);
  return data;
}

function readAnswer(data) {
  if (data?.status !== 'completed') throw new GeminiError('answer', '끝나지 않은 답');
  const text = (data.steps ?? [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content ?? [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('');
  try {
    return { answer: JSON.parse(text), tokens: data.usage?.total_tokens ?? 0 };
  } catch {
    throw new GeminiError('answer', 'JSON이 아닌 답');
  }
}

const wait = (sec) => new Promise((resolve) => { setTimeout(resolve, sec * 1000); });

/**
 * 한 번에 하나씩 묻는 창구. 앞 요청이 쓴 토큰만큼 쉬어 분당 한도를 넘지 않게 한다.
 * 하루 한도에 닿으면 다시 묻지 않고 kind가 day인 오류를 던진다.
 */
export function createGemini({ key, model, perMinute = MODELS[model], tokensPerMinute = 200_000, fetchFn = fetch, sleep = wait }) {
  let pause = 0;
  return async function ask({ system, input, schema }) {
    const body = {
      model,
      store: false,
      system_instruction: system,
      input,
      response_format: { type: 'text', mime_type: 'application/json', schema },
    };
    for (let attempt = 1; ; attempt += 1) {
      if (pause) await sleep(pause);
      pause = 60 / perMinute;
      try {
        const result = readAnswer(await callOnce(body, key, fetchFn));
        pause = Math.max(pause, (result.tokens / tokensPerMinute) * 60);
        return result;
      } catch (e) {
        if (!['rate', 'server', 'network'].includes(e.kind) || attempt === 3) throw e;
        pause = Math.max(pause, e.delay ?? 30 * attempt);
      }
    }
  };
}
