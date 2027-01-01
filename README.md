# 클래식 셔플 페이지

유튜브 재생목록의 곡을 작곡가, 편성, 시대로 나누고 전체에서 셔플해 듣는 정적 페이지. Node 22.9 이상만 있으면 되고 `npm install`은 필요 없다.

**고치기 전에 읽을 문서**

- [요구 사항](docs/product-requirements.md): 지금 지켜야 하는 것과 넣지 않기로 한 것. 여기 적힌 것은 운영자에게 묻지 않고 바꾸지 않는다.
- [스펙](docs/spec.md): 요구 사항을 지키는 자세한 동작
- [퍼블리싱](docs/publishing.md): 매일 아침 새 곡이 올라가는 순서와 올리기 전에 확인할 것

| 명령 | 하는 일 |
|---|---|
| `npm run sample` | 표본으로 빌드해 `http://localhost:5173`에서 연다 |
| `npm run full` | 유튜브에서 전체 목록을 받아 빌드하고 연다 |
| `npm run serve -- --lan` | 같은 와이파이의 핸드폰에서도 연다 |
| `npm run check` | `data/`의 형식을 검사한다 |
| `npm run suggest -- <영상ID>` | 한 곡의 분류 초안을 출력한다 |
| `npm run draft` | 분류가 없는 곡 전부의 초안을 `data/songs.jsonl`에 추가한다 |
| `npm run review` | 사람이 봐야 할 곡을 출력한다 |
| `npm run privacy` | 공개될 파일에 넣지 말아야 할 말이 있는지 찾는다 |
| `npm test` | 자동 테스트 |

전체 목록을 받으려면 `.env.example`을 `.env.local`로 복사해 값을 채운다.

## 데이터

- `data/songs.jsonl`: 한 줄에 한 곡. 유튜브 제목은 넣지 않는다.
  - `composer`: 작곡가 ID 배열. `[]`는 전통곡·작자 미상, `null`은 여러 작곡가의 메들리(`review`가 `true`면 아직 모름)
  - `form`: `orchestral` `concerto` `chamber` `piano` `solo` `opera` `song` `korean-song` `gugak` `choral` `crossover` 또는 `null`
  - `review`: 사람이 봐야 하면 `true`
  - `by`: `rule`, `duet`, `person`. 스크립트는 `rule`만 고친다
- `data/composers.json`: 작곡가의 이름과 시대, 제목에서 찾을 별칭, 작품명
- `.cache/youtube.json`: API에서 받은 목록. 커밋하지 않고, 29일이 지나면 지운다
## 공개와 매일 갱신

`.github/workflows/publish.yml`이 `main`에 push했을 때, 매일 10:17(한국 시각), 수동으로 실행했을 때 곡 목록을 새로 받아 GitHub Pages에 올린다. 중간에 실패하면 앞서 올린 페이지가 그대로 남고, 이유는 실행 결과의 요약에 나온다.

처음 한 번 저장소에서 정할 것:

1. Settings > Pages의 Source를 GitHub Actions로 바꾼다.
2. Settings > Secrets and variables > Actions에 `YOUTUBE_API_KEY`와 `YOUTUBE_PLAYLIST_ID`를 넣는다.
3. `config.json`의 `address`에 공개 주소를 적는다. 그래야 링크를 보냈을 때 미리보기 그림이 나온다.

분류가 없는 새 곡은 짐작해서 채우지 않고 분류 대기로 보인다. 공개 저장소에서 60일 동안 활동이 없으면 GitHub가 매일 실행을 끈다.
