# 퍼블리싱

매일 아침 새 추천곡이 홈페이지에 올라가기까지의 정상적인 프로세스를 두 그림으로 나타냈다.

## 데이터 흐름도(DFD)

데이터가 어디에서 어디로 흐르는지를 그린 그림이다. 시각, 조건, 순서는 아래의 시퀀스 다이어그램에 있다.

[![매일 아침 새 추천곡을 퍼블리싱하는 데이터 흐름도](publishing-dfd.svg)](publishing-dfd.svg)

- 점선 안이 퍼블리싱이고, 밖은 데이터를 주고받는 외부 엔터티다.
- 곡 분류표는 `data/` 폴더의 `songs.jsonl`(곡별 분류)과 `composers.json`(작곡가 사전)이다.
- 배포할지를 정하는 데만 쓰는 데이터, 곧 지금 올라가 있는 곡 목록과 앞 실행의 결과는 그리지 않았다.

그림은 `docs/publishing-dfd.svg`에 있다. 시퀀스 다이어그램에서 주고받는 데이터가 바뀌면 이 그림도 함께 고친다.

## 시퀀스 다이어그램

누가 언제 무엇을 하는지를 순서대로 그린 그림이다.

```mermaid
sequenceDiagram
  autonumber
  participant K as «카카오톡 단체방»<br/>도봉 클래식 동아리
  participant D as «AI Agent»<br/>클로드 듀엣
  participant Y as «YouTube»<br/>도봉 클래식 동아리 재생목록
  participant A as «GitHub Actions»<br/>CI/CD
  participant M as «Gemini API»<br/>Interactions API<br/>Gemini 3.5 Flash-Lite
  participant G as «GitHub repo»<br/>곡 분류표
  participant H as «GitHub Pages»<br/>도봉 클래식 동아리 홈페이지
  Note over D: 타이머: 매일 9시 5분
  activate D
  D->>K: 새로 추천된 영상이 있는지 확인
  activate K
  K-->>D: 추천 영상
  deactivate K
  opt 새 추천곡이 있을 때
    D->>Y: 재생목록에 추가
  end
  D->>A: 워크플로 시작 (새 추천곡이 없어도)
  activate A
  deactivate D
  A->>Y: 전체 곡 목록 요청
  activate Y
  Y-->>A: 제목, 채널, 추가된 날, 길이, 재생 가능 여부
  deactivate Y
  A->>H: 지금 올라가 있는 곡 목록 요청
  activate H
  H-->>A: 곡 목록
  deactivate H
  A->>A: 그사이 유튜브에서 삭제되거나 막힌 영상 찾기
  A->>G: 분류표 요청
  activate G
  G-->>A: 분류표
  deactivate G
  A->>A: 분류표에 없는 새 곡과 분류 대기로 남은 곡 찾기
  opt 새 곡이나 분류 대기 곡이 있을 때
    loop 곡마다 (새 곡 먼저)
      A->>Y: 설명과 댓글 요청
      activate Y
      Y-->>A: 설명, 댓글
      deactivate Y
      Note over M: 무료 한도 안에서만 호출
      A->>M: 영상, 제목, 채널, 설명, 댓글, 작곡가 사전을 보내<br/>작곡가와 편성을 물음
      activate M
      M-->>A: 답과 근거
      deactivate M
      opt 작곡가를 가리기 어려울 때
        A->>Y: 같은 곡의 다른 영상 찾기
        activate Y
        Y-->>A: 다른 영상들의 제목과 설명
        deactivate Y
      end
      A->>A: 코드로 확인. 확인하지 못하면 분류 대기<br/>(다음 날 다시 물음)
    end
    A->>G: 분류 결과를 분류표에 적어 Push
  end
  opt 새 곡, 새로 분류된 곡, 뺄 영상이 있거나<br/>앞 배포가 실패했을 때
    A->>A: 분류표와 합치고 검사한 뒤 페이지 빌드
    alt 검사 통과
      A->>H: 새 페이지 배포 (약 1분)
      activate H
      A->>H: 잘 열리는지 확인
      deactivate H
      alt 잘 열림
        Note over H: 퍼블리싱 완료<br/>분류 대기 곡은 "작곡가 확인 전"으로 표시
      else 열리지 않음
        Note over A: 실패로 기록하고<br/>다음 날 다시 배포
      end
    else 문제 발견
      Note over H: 앞서 올린 페이지를 그대로 유지
    end
  end
  deactivate A
```

[sequencediagram.org에서 크게 보기](https://sequencediagram.org/index.html#initialData=C4S2BsFMAJBPOwfceoEVHAWc9QEwPUIc1gXceoCTXAM5Z0AHJwBdHpAaMcB92wABrAGOsBk6kgKAEMBXYAewDsOAtgCNIAJxYAHNqNABjEFN7BoAIgDVgFzmNgEjHAhYvRAF02AWmcCUPQG6AOr0AjzYEhe6IBcFwBntgXaHogTeakgGs6V0NgGdoAGlJaTkFNiVVNQBBAEloGIBzSCVLXgdAHQ7AHZboQAGWwGPR3wDoABFQmRB5RWV1AE1uDgAVDhF0u0dXD29oQBrxwF2BwEquwF0O4sC6ivCa6IBxMAAJVsTZUD5-dIBhOIB6DdKxxMmqiKj1GcgBEF4QRIAFOPS4pTE2FZA1u7irc8vr6ABmAB0AFZoAAxcABAAWAFoADJgSAHACyR2qkVqajmwEWQmgokgEm46Sw0EAIb2ADU7ADorBxmaJOmOxuOgtzYKXWVg6zjcni8BGIJAO8xYLF43GAMG4ADcxGUAFzQQADCzhABxdCoQ0AAnIAdoegwLJ7DeUrYErKLFKMIAfEEFehMtBACmzgByZwA4LdBAIBjgEGBvCACPHAClNJGggFU1wAe44bQMbTSEgjCraUFc6PZ6WAATSCvCMmmAhbgSZSYZ24aA+wAi49BADKt5qtdQVAxGFAdtBYqRTVctMQVgBmxwA2C4AYVft2sAiePQAAUBadRcAY6OAFtHrABKcMgSMwGKp9NGrNmmLVhWAEAmjNhoCNoIAUscAtTOL5fQCZ1WPthWAHAnBgAaaCAERnAAiNr8bbsABQ2vwAOOpwV8BmgWhAFKm6BABvRwAA3rXDMl03CZt0teYFRIQAIOqoOhiz9Q9j3PS9N2FeY7w7fDhngjdTWFFDyMAD9rABqBvBAAJxwAcpcAGD6yEAHEHoEAWoGH0ADBbAAcawAMhugQBJzsAGPWk2gQA+GfoFgUJmBVKSpU8LwQq86RmMjVOpKjM1NOk6P0qkKEnPDMCwQAfmvJCloEAAGb6HtQAKhsAAXHDwUlhc3zbAcHEyknPofzizLStwG4XNsEACc7ABOm0drOgQAeLsAAAmFxQmtoEAEkHAFCuuzAGRmwAAOo0ojTRvPScty19isMxDytFcVJRlURoGRBVABZuwAZjugQAdVesaBAAlRnjABnO6BAA41wAc2aUq12qTV8n1fT9XzymqitfQcsFoaBGN3MtABeewAWhqsTbaEAATHoEADuXAEZBstAB5uwAZcbKmBUWRSrAFemuzAB-a4S6qvVFfOgU7AB9OsCvBC6dABIOwAOsYrGbLSywBMGs8rBAA1x6A4sAD07ZO8rSkJYW8rXIrGk0AE5b0afOy8r+-GW3h8jABV57J7VDQFgxDQANVcDQBuro5wAXLvs4KrBHOKHugX8Md1R6Fzp5T9OgQAGmps0G1IoQBACenFkOH8KFm14VtAes187Xst0sFfQAQvqTX0xKsQA9UegQAGHsAG+XtsAE6HAAplwAI1fC+mzIuwBLVcADTnAAOa6BAACaxjeugQASlugAVoEAGT7snYcBlEj6BAFbFmz4bQjB49IJ3ndHQBfUegABGMkFzxmjc4VQAM8egQAX0a8AN2Zp2u2DT6BG6bwAezsa01pVlPPAB9lwAUPq8QBHoegQARMa6qwguc7BPJUU72egXcVEAHnH7SpbVm3AfwYBbwNAClRp6xSHlrEgVT37XoYYOZDqxRfFyWi711tICPmBAA5uh80BAA4PYAGprB7NRHgqO2vFKCAAbOguJBQb0UcvaFirA6Z0zTDXFcQA)

그림을 고치면 이 링크도 새로 만들어 함께 바꾼다. 링크 안에 그림의 내용이 들어 있다.

정상적인 프로세스의 타이머는 듀엣에게만 있다. 듀엣이 새 추천곡을 재생목록에 넣고 이어서 워크플로를 시작한다. 새 추천곡이 없는 날에도 시작한다. 분류 대기로 남은 곡을 다시 묻고, 유튜브에서 삭제되거나 막힌 영상을 찾아야 하기 때문이다.

새 곡이 없으면 배포하지 않는다. 다만 분류 대기로 남은 곡이 새로 분류되었거나 앞 배포가 실패했으면 배포하고, 유튜브에서 새로 삭제되거나 막힌 영상이 있으면 그 영상을 빼고 배포한다.

새 곡 분류가 실패해도 페이지는 올린다. 그 곡은 모든 곡과 전체 셔플에 "작곡가 확인 전"으로 나온다. 한도나 오류로 묻지 못한 곡은 다음에 돌 때 묻고, 답을 확인하지 못해 분류 대기로 남은 곡은 분류될 때까지 매일 다시 묻는다.

배포한 뒤 페이지가 열리지 않으면 실패로 기록하고 다음 실행에서 다시 배포한다.

Actions 화면의 "페이지 갱신"에서 Run workflow를 눌러도 똑같이 돈다.

GitHub의 예약 실행은 예비로 하나만 둔다. 듀엣이 시작하지 못한 날을 위해 매일 10시 37분에 같은 일을 한다. 듀엣이 먼저 돌린 날에는 대개 바뀐 것이 없어 배포하지 않고 끝난다. 예약은 정한 시각보다 늦어지거나 빠질 수 있고, 공개 저장소에서 60일 동안 활동이 없으면 GitHub가 끈다.

처음에는 예약이 9시 10분, 20분, 30분에 도는 것이 정상적인 프로세스였다. 첫 아침인 2027년 1월 2일에 세 번 모두 시작되지 않았고, 까닭은 찾지 못했다. 그래서 그날 운영자가 그 예약을 없애고 듀엣이 시작하게 했다.

## 왜 듀엣과 GitHub Actions가 일을 나눠 맡나

매일 아침의 일을 둘로 나눴다.

| 맡은 쪽 | 하는 일 |
|---|---|
| 클로드 듀엣 (AI Agent) | 추천된 곡을 재생목록에 추가하고, GitHub Actions의 워크플로를 시작 |
| GitHub Actions (CI/CD) | 새 곡의 작곡가와 편성을 Gemini API로 분류하고, 홈페이지에 배포 |

이 구조를 처음 보면 이런 의문이 든다. 듀엣도 AI인데, 곡을 넣는 김에 분류와 배포까지 하면 되지 않나? 왜 GitHub Actions에서 다른 AI인 Gemini를 또 부르나?

### 까닭: 듀엣이 사람 없이는 올릴 수 없다고 답했다

운영자가 바란 것은 아무도 승인하지 않아도 매일 아침 새 곡이 올라가는 것이다. 처음에는 듀엣이 분류해서 `main`에 push하려고 했다. 그런데 2027년 1월 1일에 듀엣이 사람이 없는 실행에서는 공개 저장소에 push할 수 없고, 미리 받은 승인으로도 안 된다고 답했다. 그 답에 따라 분류와 배포를 GitHub Actions와 Gemini에게 맡겼다.

> [!IMPORTANT]
> **듀엣이 정말 못 하는지는 확인되지 않았다.** 사람 없는 실행에서 push를 시험한 적이 없고, 듀엣의 답에는 해석이 섞여 있었다.

### 지금까지 확인한 것

| 듀엣이 사람 없이 하는 일 | 할 수 있나 | 무엇으로 확인했나 |
|---|---|---|
| 재생목록에 곡 추가 | **할 수 있다** | 매일 아침 하고 있다 |
| 워크플로 시작 | **할 수 있다** | 2027년 1월 2일에 한 번 했고 성공했다. 예약 실행에는 저장소가 연결되어 있지 않아, 연결된 다른 듀엣 작업을 깨워서 시작했다. 새 곡이 없는 날이라 배포까지 이어지는 것은 보지 못했다 |
| 분류를 `main`에 push | **모른다** | 시험한 적이 없다. 듀엣은 안 된다고 답했다 |

앞의 두 가지는 운영자가 매일 하도록 승인했다. 그래서 날마다 승인받지 않는다.

듀엣은 워크플로 시작도 처음에는 맡기 어렵다고 했다. 그것도 공개된 곳에 올리는 일로 보았기 때문이다. 그러나 재생목록에 곡을 넣는 것도 공개인데 이미 매일 하고 있었다. 운영자가 이 모순을 지적했고, 듀엣은 둘을 다르게 볼 까닭이 없다고 인정하고 시작했다.

### 지시, 해석, 모르는 것

| 구분 | 내용 |
|---|---|
| 듀엣이 전한 지시 | 공개된 곳에 올리는 일은 매번 승인을 받고, 사람이 없는 실행에서는 승인을 받을 수 없다. 원문은 공개할 수 없다고 해서 보지 못했다 |
| 지시에 없는 것 | 워크플로 시작을 막는 말, 재생목록은 예외라는 말. 듀엣이 없다고 답했다 |
| 듀엣의 해석이었고 거둔 것 | 재생목록은 듀엣의 판단이 들어가지 않아서 된다. 워크플로 시작은 공개된 곳에 올리는 일이다 |
| 듀엣의 해석이고 남아 있는 것 | 이 저장소에 push하는 것은 공개된 곳에 올리는 일이다. 비공개 저장소를 거쳐 저절로 공개되게 하는 것도 같다 |
| 모르는 것 | 사람 없는 실행에서 push하면 실제로 되는지. 사람과 대화하는 중에는 한 번 막힌 적이 있고, 막히지 않은 적도 있다 |

Anthropic의 공개 문서에서는 중요한 행동을 하기 전에 승인을 받는다는 말을 찾았다. 공개된 곳에 올릴 때마다 승인을 받아야 한다고 똑같이 적힌 곳은 찾지 못했다. 2027년 1월 1일에 본 문서는 [Claude Duet 시작하기](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet.md), [Claude Duet 소개](https://claude.com/resources/articles/claude-duet), [안전하고 믿을 수 있는 에이전트를 만드는 원칙](https://www.anthropic.com/news/our-framework-for-developing-safe-and-trustworthy-agents)이다.

### 듀엣이 직접 올릴 수 있다면

구조는 훨씬 단순했을 것이다. 듀엣이 영상의 설명과 댓글을 보고 분류해서 바로 push하고, GitHub Actions는 그 push를 받아 배포만 하면 된다. Gemini API는 필요 없었을 것이다.

### 그때 견주어 본 방법

듀엣의 답을 그대로 받아들이고, 다음 세 가지를 모두 이룰 방법을 견주어 보았다. 매일 아침 아무도 승인하지 않아도 새 곡이 올라가고(O1), 돈이 들지 않고(O5), 제목만 보고 짐작하지 않는 것(D1)이다.

| 방법 | 결과 |
|---|---|
| 듀엣이 분류하고 `main`에 push | 듀엣이 사람 없이는 할 수 없다고 답해서 고르지 않았다. 시험하지는 않았다 |
| 듀엣이 분류하고 운영자가 매일 승인 | 할 수 있지만 날마다 사람 손이 든다. 승인이 늦으면 새 곡도 늦게 분류된다 |
| 듀엣이 비공개 저장소에 적고 GitHub Actions가 가져와 배포 | 듀엣이 이것도 승인 없이 올리는 일이라고 답해서 고르지 않았다 |
| 스크립트의 규칙으로 제목만 보고 분류 | 제목에 작곡가가 없거나 틀린 영상이 있어 D1을 지킬 수 없다 |
| GitHub Actions가 유료 AI API로 분류 | 돈이 들어 O5에 어긋난다 |
| **GitHub Actions가 Gemini API의 무료 한도 안에서 분류** | **고른 방법.** 세 가지를 모두 지킨다 |

### 사람은 무엇을 확인하나

날마다 곡 하나하나를 승인하는 대신, 무엇을 어떻게 올릴지 정한 코드를 운영자가 한 번 확인하고 켠다. 그 뒤로는 날마다 정해진 절차대로 돈다. 분류하는 값은 Gemini가 정하고, 코드가 확인한다.

- Gemini는 작곡가와 편성의 값만 답한다. 저장소에 쓰거나 배포할 권한이 없다.
- 그 값은 코드의 확인을 모두 통과해야 분류표에 적힌다. 통과하지 못하면 "작곡가 확인 전"으로 나온다.
- 화면, 기능, 분류 방법을 바꾸는 push는 지금처럼 운영자에게 먼저 묻는다. (O4)

### 그 대신 떠안은 것

- 부품이 늘었다. Gemini API 키를 관리해야 하고, 무료 한도와 모델이 바뀌면 영향을 받는다.
- 듀엣이 쉬는 날에는 단체방의 새 추천곡이 재생목록에 들어가지 않는다. 재생목록에 이미 들어간 곡은 예비 예약이 올리지만, 예약까지 빠지면 다음 실행 때 올라간다.
- 틀린 분류가 사람 눈을 거치지 않고 올라갈 수 있다. 켜기 전에 이미 분류된 곡으로 시험했고, 오답이 5%쯤, 목록에 없는 새 작곡가의 곡에서는 8%쯤 나왔다([시험 결과](gemini-classification-tuning.md#시험-결과)). 그래서 클로드 듀엣이 매일 아침 10시쯤 새로 올라간 분류를 확인해 운영자에게 알린다. 틀린 것은 ["잘못된 분류를 바로잡는 프로세스의 시퀀스"](#잘못된-분류를-바로잡는-프로세스의-시퀀스) 장의 시퀀스대로 고친다.

### 언제 다시 볼까

듀엣이 사람 없는 실행에서 push할 수 있다고 확인되면 이 구조를 다시 본다. 그때는 위의 "듀엣이 직접 올릴 수 있다면"에 적은 단순한 구조로 바꿀 수 있다.

## Gemini의 분류 기준을 다듬은 방법

매일 아침의 분류는 GitHub Actions에서 Gemini가 한다. 틀린 분류도 사람의 확인 없이 바로 공개되므로, 켜기 전에 분류 기준을 다듬고 시험했다.

다듬은 과정과 채점 기준, 시험 결과, 그 결과의 한계는 [Gemini의 분류 기준을 다듬은 방법](gemini-classification-tuning.md) 문서에 있다.

## 잘못된 분류를 바로잡는 프로세스의 시퀀스

```mermaid
sequenceDiagram
  autonumber
  participant K as «카카오톡 단체방»<br/>도봉 클래식 동아리
  participant P as «사람»<br/>운영자
  participant D as «AI Agent»<br/>클로드 듀엣
  participant Y as «YouTube»<br/>영상 설명과 댓글
  participant A as «GitHub Actions»<br/>CI/CD
  participant G as «GitHub repo»<br/>곡 분류표
  participant H as «GitHub Pages»<br/>도봉 클래식 동아리 홈페이지
  Note over K: 분류가 틀렸거나<br/>"작곡가 확인 전"인 곡을 발견
  K->>P: 이 곡은 분류가 이상하다고 알림
  activate P
  P->>D: 곡과 이상한 점을 전달
  activate D
  deactivate P
  D->>G: 지금 적힌 분류 요청
  activate G
  G-->>D: 작곡가, 편성
  deactivate G
  D->>Y: 설명과 댓글 요청
  activate Y
  Y-->>D: 설명, 댓글
  deactivate Y
  rect rgba(255, 193, 7, 0.2)
    Note over D: 듀엣이 분류를 고침<br/>(운영자의 승인을 받기 전에는 올리지 않음)
    D->>D: 분류를 고치고 "사람이 정함"으로 적음 (아직 Push 안 함)
  end
  D->>D: 형식 검사와 테스트
  D->>P: 고친 작곡가와 편성, 근거, 검사 결과를 보여 줌
  activate P
  P-->>D: "올려"
  deactivate P
  Note over P: 공개된 곳에 올리기 전에<br/>사람이 확인하는 단계.<br/>다른 의견을 주면 7번부터 다시
  D->>G: 승인받은 분류를 Push
  activate G
  deactivate D
  Note over G: 사람이 정한 곡은<br/>Gemini가 다시 바꾸지 않음
  G->>A: Push가 워크플로를 시작
  activate A
  deactivate G
  A->>A: 검사한 뒤 페이지 빌드
  alt 검사 통과
    A->>H: 새 페이지 배포 (약 1분)
    activate H
    A->>H: 잘 열리는지 확인
    deactivate H
    Note over H: 고친 분류로 보임
  else 문제 발견
    Note over H: 앞서 올린 페이지를 그대로 유지
  end
  deactivate A
```

[sequencediagram.org에서 크게 보기](https://sequencediagram.org/index.html#initialData=C4S2BsFMAJAzxxursDgt1AhvYDU7A+ndQNQOBj2wGuPSAIy4BdNgPOOA6HdICg9FgheOAMdYDJ1gA5MBQAhgK7AD2AdlwC2AI0gAnNgAcO40AGMQM-sGgAiANWAXOa2ASMcCFi9BKAWmcCUPQG6AOv0AjzYEhe6IBcFwBntgXaHogTebAIqOAazrXQOAGdoAGlpWQUlDhV1DTwrfkAWscBAMcAE8f8g6AAFcLkQRWVVTQBBAEloYoBzSBUExwpAHZboQAGWwGPRjOCAEVzIwtiATV4uABUuMQTkwEGB6EASQcBQrsAfmuhAZGbAADqO6H6e-KiYzQBxMAAJMYr5UAFAhIBhUoB6a86N4u2C6KKNQ+ATkWhxSCkvASgEOa1BoQA6Kxt9q9dh8vj9shxqldrPYnG5PL5oIAJNcAGcuAF3GWBsjmw2PxeMAYLwAG4SUIALjBgAAa6CAAaXABwdgAcawAZDdY1IBE8eBLMAqmuAD3HoIAQCbU4uBgBFx6CAHB7ADU1bBCAFoAHxZRn46DAwAC48zoPjJoANVcAJ02AA5roIAZUcAPZ2cc4gakcSnZNhZTWdRnApYmwA6q9BAAgT8olgBumx2gF1u7oAE0gHCd0ZgOU6mv2jJYgAg66CAQAnADHrYOggBSxwC1M5Hna6YND9mqvYzBUyADTQQAdy4BGQbY8cTUar0GhaY1-UZ8yWaxL5Z7lbdW36dY13tmcxbay7CaTfa2lXEQykLVauvQWEtgAs56AAbRSqUIgE6h0XywDYPQxJYAF0cAKU3QQA0Yz4WNBAFKjgAy4wAumwg6Lke0CWoAGnPWmoeC6oAqBOABaraiUHmAHQAAFF4gCDk9kXCBAAFtAgASo9ASEAJRsDUsagfW0CAKhr7iAAE12CAAJj0CADKLgAlQ4AHUt0VqjKWoAOnPQI2HEdi2gA-tZyLasdAgANNQsWCAC89gA3o9AgAwkxWybup69FqJ+gAkHWoa5TrpOTkm6NJ0tq0CAK81gA4NcggDPNS+X4+M+EovtY8HQGKpofiQgAjNQAdNY5qAB6d0D4Eq8qAD8TgAuXdAADsgARPYAAb2AAyL0DmoAO0MCRm0B3g+hoQVkBGETpfbQt2G4xmSFJUrS4j9oyfkIYGBrWPskBCCA-AgCy+U0IAHfW-oBbC1hqxSMhVREsoAM2OADYLgAwqxQWB5fy1Vui8dW9m60LFJqs3QKxgaACUt0AEr+gAyfQ0nDgKo8mAK2LCxsMdGpHIygATA9dhLQIADD2ADfLWGAL6j0AAIwoFR5l9iSn3fXA0CAC+jPhvr+YpmfVMAklZzV0kjIlglQKmACHj1HgIEMCABzdgA4E4qKr49ANmtUjgB6o4AOINfoADZ3-SwWCAB+1gAAzVQgAE4+wNHYwdMDFEAA)

## 누가 무엇을 올리나

| 올리는 것 | 누가 | 먼저 물어야 하나 |
|---|---|---|
| 그날 추가한 새 곡의 분류, 새 작곡가 | GitHub Actions | 아니다. 확인을 모두 통과한 분류만 적고, 나머지는 분류 대기로 적는다 |
| 분류 대기로 남은 곡 | GitHub Actions | 아니다. 매일 다시 묻고 확인을 모두 통과하면 적는다 |
| 이미 있는 분류 | 개발하는 사람이나 AI Agent | 그렇다. 고칠 값과 근거를 보이고 답을 받은 뒤 올린다 |
| 화면, 기능 | 개발하는 사람이나 AI Agent | 그렇다. 시험판을 보이고 답을 받은 뒤 올린다 |
| 운영자가 말한 대로 고친 문서 | 개발하는 사람이나 AI Agent | 아니다. `npm run privacy`를 통과하면 올린다. 클로드 듀엣은 승인을 받은 뒤 올린다 |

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
