# 퍼블리싱

매일 아침 새 추천곡이 홈페이지에 올라가기까지의 순서다.

```mermaid
sequenceDiagram
  autonumber
  participant K as «카카오톡 단체방»<br/>도봉 클래식 동아리
  participant D as «AI Agent»<br/>클로드 듀엣
  participant Y as «YouTube»<br/>도봉 클래식 동아리 재생목록
  participant G as «GitHub repo»<br/>곡 분류표
  participant A as «GitHub Actions»<br/>CI/CD
  participant H as «GitHub Pages»<br/>도봉 클래식 동아리 홈페이지

  Note over D: 매일 아침 9시 5분에 시작
  activate D
  D->>+K: 새로 추천된 영상이 있는지 확인
  K-->>-D: 추천 영상
  alt 새 추천곡이 있을 때
    D->>+Y: 재생목록에 추가
    deactivate Y
    D->>D: 작곡가와 편성 분류, 형식 검사
    D->>+G: 분류표에 새 곡을 적어 Push
    deactivate D
    G->>+A: 워크플로 트리거 (push 이벤트)
    deactivate G
    A->>+Y: 전체 곡 목록 요청
    Y-->>-A: 제목, 길이, 재생 가능 여부
    A->>A: 분류표와 합치고 검사한 뒤 페이지 빌드
    alt 검사 통과
      A->>+H: 새 페이지 배포 (약 1분)
      A->>H: 잘 열리는지 확인
      deactivate H
      Note over H: 퍼블리싱 완료
    else 문제 발견
      Note over H: 어제까지의 페이지를 그대로 유지
    end
    deactivate A
  else 새 추천곡이 없을 때
    Note over D: 할 일 없이 마침
  end
  Note over A,H: 매일 10시 17분에는 새 곡이 없어도<br/>목록을 다시 읽어 한 번 더 올림 (안전장치)
```

[sequencediagram.org에서 크게 보기](https://sequencediagram.org/index.html#initialData=C4S2BsFMAJBPOwfceoEVHAWc9QEwPUIc1gXceoCTXAM5Z0AHJwBdHpAaMcB92wABrAGOsBk6kgKAEMBXYAewDsOAtgCNIAJxYAHNqNABjEFN7BoAIgDVgFzmNgEjHAhYvRAF02AWmcCUPQG6AOr0AjzYEhe6IBcFwBntgXaHogTeakgGs6V0NgGdoAGlJaTkFNiVVNQBBAEloGIBzSCVLXgdAHQ7AHZboQAGWwGPR3wDoABFQmRB5RWV1AE1uDgAVDhF0u0dXD29oQBrxwF2BwEquwF0O4sC6ivCa6IBxMAAJVuhRSAludKxoQBDewA1OwB0VsegZyaqIqPU54EWhRNlQPn90gGE4gHon0sOYk+rI2rVLtdoAAFNgpR5WDrONyeLwEYgkQ7zFgsXjcYAwbgANzEZQAXHBEKhoABOQA7Q9AAKxbChkwCJ4+w7iAsWwMWUWKUALQAPiCBPQmWggBTZwA5M4AcFuggEAxwCDA3hABHjgBSmkjQQCqa4APccZoBZbJCQU5PNKBNFUulLAAJpA2EztTAQmxwMpMKLcNA5YARceggBlWjk8uoEgYjChC2g+7mG6B0rC0QACY9BAB3LgEZB7Y7AA00EAqGtuQABNYAagdDMwJuz2FEwWA9gEAJwAtoyCOP4ABaa5msmDHC1WrXN9kzHkxAmAGbHADYLgBhVwWADqWvIAHGugAAoJLW69AcIASntHAEpGzbEubLdbO8cYr6CYAQCaM2GgI2ggBSxwC1MxvOxM6vrub3oIAcCcGacAHHU4NMDaC0QBSpugQAb0cAAN7t3bJs2QmA9n0LfZY0AS1XAA05wADmugXNAB1V6BABKW6AEWgQAZPuydgHQwnNoEAVsXAB+alhYPmfl8NIaBAAYewAb5ZnQBfUegABGLZ10gzdkXoglAAzx6BABfRrwlVVDU213NlkTRNlsVxBjoEAH2XABQ+rxAEeh6BABExwAZjpYSBwH8GBAA5u19oEAHB7ABqa1F0UxHFRGgdTK1fZhAA1xpiSEAH07oEAD9rAABmwVAAJx1hUjNCCFJgb4zIsjBhRFF1ADHRj1vWUlzcXDQADVegRA0rwQAJzpQUzeBi7LoFUtyYhTdSEF4gAGCkeIAdhpBVkvSytrCsEYPUAE6aKUAX3Hq2wwAInugQAVZqoQAezpnQAJUaPQBS8eQ1cgA)

그림을 고치면 이 링크도 새로 만들어 함께 바꾼다. 링크 안에 그림의 내용이 들어 있다.

GitHub의 예약 실행은 정한 시각보다 늦어질 수 있다. 공개 저장소에서 60일 동안 활동이 없으면 GitHub가 예약 실행을 끈다.

## 누가 무엇을 올리나

| 올리는 것 | 누가 | 먼저 물어야 하나 |
|---|---|---|
| 그날 추가한 새 곡의 분류, 새 작곡가 | 클로드 듀엣 | 아니다. `npm run check`를 통과하면 올린다 |
| 누가 작곡했는지 모르는 곡 | 클로드 듀엣 | 그렇다. 운영자에게 묻는다 |
| 이미 있는 분류, 화면, 기능 | 개발하는 사람이나 AI Agent | 그렇다. 시험판을 보이고 답을 받은 뒤 올린다 |
| 운영자가 말한 대로 고친 문서 | 개발하는 사람이나 AI Agent | 아니다. `npm run privacy`를 통과하면 올린다 |

- `main`에 push하면 곧바로 공개된다.
- 강제 push를 하지 않는다. 충돌하면 최신 내용을 받은 뒤 다시 올린다.
- 커밋 메시지에 곡 제목을 적지 않는다.

## 올리기 전에 확인할 것

1. [요구 사항](product-requirements.md)에 적힌 것이 바뀌거나 사라지지 않았다.
2. `npm run check`, `npm test`, `npm run privacy`를 통과했다.
3. 화면을 고쳤으면 컴퓨터와 휴대폰 폭에서 보았다.
4. 요구 사항이나 동작이 바뀌었으면 `docs/`와 README도 함께 고쳤고, 옛 이름이나 옛 설명이 남지 않았는지 찾아보았다.

## 잘못 올렸을 때

`git revert`로 그 커밋을 되돌려 push하면 앞의 상태로 다시 올라간다.
