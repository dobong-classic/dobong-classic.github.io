# 도봉 클래식 동아리 홈페이지

**https://dobong-classic.github.io**

동아리에서 추천받은 유튜브 재생목록의 곡을 작곡가, 편성, 시대로 나누고, 전체에서 고르게 섞어 들려주는 페이지다. 서버 없이 GitHub Pages로 연다.

## 고치기 전에 읽을 문서

- [요구 사항](docs/product-requirements.md): 지금 지켜야 하는 것과 넣지 않기로 한 것. 여기 적힌 것은 운영자에게 묻지 않고 바꾸지 않는다.
- [스펙](docs/spec.md): 요구 사항을 지키는 자세한 동작과 데이터의 형식
- [퍼블리싱](docs/publishing.md): 매일 아침 새 곡이 올라가는 과정을 그린 데이터 흐름도와 시퀀스 다이어그램, 올리기 전에 확인할 것
- [Gemini의 분류 기준을 다듬은 방법](docs/gemini-classification-tuning.md): 새 곡을 분류하는 기준을 시험하고 고친 과정과 그 결과

## 폴더

| 자리 | 들어 있는 것 |
|---|---|
| `src/` | 페이지의 화면과 동작, 그림, 글꼴 |
| `data/` | 곡 분류표 `songs.jsonl`, 작곡가 `composers.json` |
| `scripts/` | 곡 목록 받기, 새 곡 분류, 페이지 빌드, 검사 |
| `test/` | 자동 테스트 |
| `docs/` | 요구 사항, 스펙, 퍼블리싱, 분류 기준을 다듬은 방법 |
| `.github/workflows/` | 새 곡 분류, 빌드, 배포를 하는 GitHub Actions 워크플로 |
| `config.json` | 이름, 공개 주소, 검색 엔진 노출 여부, 나라, 목록이 줄었을 때 멈추는 기준, 새 곡을 분류하는 모델 |

## 내 컴퓨터에서 열기

Node 22.9 이상이 필요하다. `npm install`은 하지 않아도 된다.

1. `.env.example`을 `.env.local`로 복사해 YouTube Data API 키와 재생목록 ID를 채운다. `.env.local`은 커밋되지 않는다.
2. `npm run full`을 실행하고 `http://localhost:5173`을 연다.

| 명령 | 하는 일 |
|---|---|
| `npm run full` | 아래의 `fetch`, `build`, `serve`를 이어서 한다 |
| `npm run fetch` | 유튜브에서 곡 목록을 새로 받아 `.cache/`에 둔다. 29일이 지난 목록은 쓰지 않고 지운다 |
| `npm run build` | 받아 둔 목록과 분류를 합쳐 `dist/`에 페이지를 만든다 |
| `npm run serve` | 만들어 둔 페이지를 연다. `npm run serve -- --lan`이면 같은 와이파이의 휴대폰에서도 열린다 |
| `npm run check` | `data/`의 형식을 검사한다 |
| `npm test` | 자동 테스트를 돌린다 |
| `npm run privacy` | 공개될 파일에 넣지 말아야 할 말이 있는지 찾는다. 찾을 말을 적은 `.private-words.txt`가 있어야 한다 |
| `npm run suggest -- <영상ID>` | 한 곡의 분류 초안을 보여 준다. 파일은 고치지 않는다 |
| `npm run draft` | 분류가 없는 곡 모두의 초안을 `data/`에 적는다. 규칙으로 만든 초안이므로 확인한 뒤 올린다 |
| `npm run review` | 사람이 봐야 할 곡을 보여 준다 |
| `npm run classify` | 분류가 없는 새 곡을 Gemini에게 물어 `data/`에 적는다. 확인하지 못한 곡은 분류 대기로 남긴다. `-- --retry`를 붙이면 분류 대기 곡도 다시 묻는다 |
| `npm run check-live` | 지금 올라가 있는 페이지에서 빼야 할 삭제되거나 막힌 영상이 있는지 본다 |

`npm run sample`은 처음 만들 때 쓰던 것으로, 이 저장소에 없는 표본 파일이 있어야 돌아간다.

## 공개와 매일 갱신

`main`에 push하면 [워크플로](.github/workflows/publish.yml)가 곡 목록을 새로 받아 페이지를 빌드하고 GitHub Pages에 배포한다. 매일 아침에는 AI Agent가 재생목록에 곡을 넣은 뒤 워크플로를 시작한다. 그때는 새 곡과 분류 대기 곡을 분류해 분류표에 적고, 삭제되거나 막힌 영상을 찾고, 바뀐 것이 있을 때만 배포한다. 시퀀스 다이어그램과 AI Agent가 직접 올리지 않는 까닭은 [퍼블리싱](docs/publishing.md)에 있다. AI Agent가 시작하지 못한 날을 위해 10시 37분(한국 시각)에 예비로 한 번 더 돈다. Actions 화면에서 직접 돌려도 똑같이 돈다. 중간에 실패하면 앞서 올린 페이지가 그대로 남고, 이유는 실행 결과의 요약에 나온다.

저장소를 새로 만들어 옮길 때는 다음을 먼저 정한다.

1. Settings > Pages의 Source를 GitHub Actions로 바꾼다.
2. Settings > Secrets and variables > Actions에 `YOUTUBE_API_KEY`와 `YOUTUBE_PLAYLIST_ID`를 넣는다. 새 곡 분류에 쓰는 `GEMINI_API_KEY`도 넣는다. 이 키가 없으면 새 곡은 분류하지 않은 채 "작곡가 확인 전"으로 올라간다.
3. `config.json`의 `address`에 공개 주소를 적는다. 그래야 링크를 보냈을 때 미리보기 그림이 나온다.
