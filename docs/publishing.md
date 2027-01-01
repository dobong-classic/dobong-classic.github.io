# 퍼블리싱

매일 아침 새 추천곡이 홈페이지에 올라가기까지의 정상적인 프로세스의 순서다.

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
  deactivate D
  Note over K,H: 여기까지 듀엣, 여기부터 GitHub Actions
  Note over A: 타이머: 매일 9시 10분, 20분, 30분
  activate A
  A->>Y: 전체 곡 목록 요청
  activate Y
  Y-->>A: 제목, 길이, 재생 가능 여부
  deactivate Y
  A->>A: 분류표에 없는 새 곡 찾기
  opt 9시 10분일 때
    A->>G: 분류 대기로 남은 곡 요청
    activate G
    G-->>A: 분류 대기 곡
    deactivate G
  end
  opt 새 곡이나 분류 대기 곡이 있을 때
    loop 곡마다 (새 곡 먼저)
      A->>Y: 설명과 댓글 요청
      activate Y
      Y-->>A: 설명, 댓글
      deactivate Y
      Note over M: 무료 한도 안에서만 호출
      A->>M: 영상, 설명, 댓글을 보내 작곡가와 편성을 물음
      activate M
      M-->>A: 답과 근거
      deactivate M
      A->>A: 코드로 확인. 확인하지 못하면 분류 대기<br/>(다음 날 9시 10분에 다시 물음)
    end
    A->>G: 분류 결과를 분류표에 적어 Push
  end
  opt 9시 30분일 때
    A->>H: 지금 올라가 있는 곡 목록 요청
    activate H
    H-->>A: 곡 목록
    deactivate H
    A->>A: 그사이 유튜브에서 삭제되거나 막힌 영상 찾기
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
        Note over A: 실패로 기록하고<br/>다음 타이머에 다시 배포
      end
    else 문제 발견
      Note over H: 앞서 올린 페이지를 그대로 유지
    end
  end
  deactivate A
```

[sequencediagram.org에서 크게 보기](https://sequencediagram.org/index.html#initialData=C4S2BsFMAJBPOwfceoEVHAWc9QEwPUIc1gXceoCTXAM5Z0AHJwBdHpAaMcB92wABrAGOsBk6kgKAEMBXYAewDsOAtgCNIAJxYAHNqNABjEFN7BoAIgDVgFzmNgEjHAhYvRAF02AWmcCUPQG6AOr0AjzYEhe6IBcFwBntgXaHogTeakgGs6V0NgGdoAGlJaTkFNiVVNQBBAEloGIBzSCVLXgdAHQ7AHZboQAGWwGPR3wDoABFQmRB5RWV1AE1uDgAVDhF0u0dXD29oQBrxwF2BwEquwF0O4sC6ivCa6IBxMAAJVsTZUD5-dIBhOIB6DdKxxMmqiKj1GcgBEF4QRIAFOPS4pTE2FZA1u7irc8vr6ABmAB0AFZoAAxcABAAWAFoADJgSAHACyR2qkVqajmwEWQmgokgEm46Sw0EAIb2ADU7ADorBxmaJOmOxuOgtzYKXWVg6zjcni8BGIJAO8xYLF43GAMG4ADcxGUAFzQQADCzhABxdCoQ0AAnIAdoegwLJ7DeUrYErKLFKMIAfEEFehMtBACmzgByZwA4LdBAIBjgEGBvCACPHAClNJGggFU1wAe44bQMbTSEgjCraUFc6PZ6WAATSCvCMmmAhbgSZSYZ24aA+wAi49BADKt5qtdQVAxGFAdtBYqRTqfTRqzZoAvF3ADejTEDhQANNB+4AA3sADIvQJlLGJvNY90XiyUy0SJBXKtVwRA66AARgADGSRwAmI8j-5H8MgSMwGIsGLVhWAEAmjNhoCNoIAUscAtTPX2-QBMdSxpaMQKoAOBODCOgAcdTgI4DNAtCAKVNo5jm2GY3p2EyPqBCqUlSFCAGOjfoYO+gB8M-QLC5sou6HmSiCVjhMx4RS0CAADN9D2oAFQ2AALj76-v+nZ0jMIFgeSrEcdg6EdqadItlReakbggAZDeJ7H0NgvplpW4DcLm2CABOdgAnTdAAAUmCkoAPF2AAATACUD5PtAgAkg4AoV2AD810CAMjNgAAdd+f4YQBQGiQqrkjj50mZqaExiqa0qysiCqACzdgAzHdAgA6q9Y0CABKjZCADiDgAzndAgAca4AObMOZaCVJiOoVed5ZaAC89gAtDdAgCJ41gtCAAJj0CAB3LgCMg2WgA83YAMuOCaaqLIsF0CAK9NHmAD+1gAONRFmFjeVYmACrz2T2qGgLBiGgAaq4GgDdXXtgAuXWpHFWKZRlDdAgAFDVqup0RQRm6sN9nyUxLHQIADTVuYAPp3iQR0CAIATgAtoyyHD+FCza8K21EPQCR4MeV8wKiQgAQdVQdDFiRpKfgJAWdsK8yTXjwxLQBwo4WJgAftYANQN4IABOOADlLgAwfXl0CALUD4GABgt82qYAk52ADHrSbQBRMNw4pFkjna4lulgI6ACF9Sa+vzViAHqj0CAAw9gA3y7Q0CACdDgAUy4AEavaatLFUl1gCWq4AGnOAAc10CAAE1dNpdAgAlLdAArQIAMn3ZOw4DKC70CAK2Lbko7aXukNrOtmYAvqP7mS9mE6aVNWqj0CABnj0CAC+jXgBrtFNEwHyjZzngA9nUusWrtAGeAD7LgAofV4gCPQ9AgAiY8lViUup2B8SobX66G0DPiogA84-aVLas24D+DAeeBoAUqMjTFK6ymJxv2vQwx7fbVjXUqqrPbqusS9Ps-QIAHN3gdAgA4PYANTVV6va4Z+ruVUIADZ1RyQAM02x9qM6weS8k0wpzvEAA)

그림을 고치면 이 링크도 새로 만들어 함께 바꾼다. 링크 안에 그림의 내용이 들어 있다.

듀엣과 GitHub Actions는 서로 신호를 주고받지 않고 각자 타이머로 시작한다. 그래서 GitHub Actions가 10분 간격으로 세 번 확인한다. 먼저 확인할 때 새 곡이 다 들어오지 않았어도 다음 확인에서 찾는다.

새 곡이 없으면 배포하지 않는다. 다만 분류 대기로 남은 곡이 새로 분류되었거나 앞 배포가 실패했으면 배포하고, 9시 30분에는 유튜브에서 새로 삭제되거나 막힌 영상이 있는지 보고, 있으면 그 영상을 빼고 배포한다.

새 곡 분류가 실패해도 페이지는 올린다. 그 곡은 모든 곡과 전체 셔플에 "작곡가 확인 전"으로 나온다. 한도나 오류로 묻지 못한 곡은 다음에 돌 때 묻고, 답을 확인하지 못해 분류 대기로 남은 곡은 분류될 때까지 매일 9시 10분에 다시 묻는다.

배포한 뒤 페이지가 열리지 않으면 실패로 기록하고 다음 타이머에 다시 배포한다.

GitHub의 예약 실행은 정한 시각보다 늦어지거나 빠질 수 있다. 공개 저장소에서 60일 동안 활동이 없으면 GitHub가 예약 실행을 끈다.

## 왜 듀엣과 GitHub Actions가 일을 나눠 맡나

매일 아침의 일을 둘로 나눴다.

| 맡은 쪽 | 하는 일 |
|---|---|
| 클로드 듀엣 (AI Agent) | 추천된 곡을 재생목록에 추가 |
| GitHub Actions (CI/CD) | 새 곡의 작곡가와 편성을 Gemini API로 분류하고, 홈페이지에 배포 |

이 구조를 처음 보면 이런 의문이 든다. 듀엣도 AI인데, 곡을 넣는 김에 분류와 배포까지 하면 되지 않나? 왜 GitHub Actions에서 다른 AI인 Gemini를 또 부르나?

### 까닭: 듀엣에게는 제약이 있다

> [!IMPORTANT]
> **클로드 듀엣은 스스로 판단한 내용을 사람의 확인 없이 공개하지 않는다.**
> 운영자가 만든 기준이 아니다. **Anthropic이 만든 AI Agent인 클로드 듀엣에 처음부터 들어 있는 제약이고**, 운영자가 설정으로 끌 수 없다.

곡의 작곡가와 편성을 정하는 것은 판단이다. 그리고 이 저장소의 `main`에 push하면 곧바로 홈페이지가 바뀐다. 그래서 듀엣이 분류하면 공개하기 전에 날마다 사람의 확인을 받아야 한다. 미리 "앞으로는 묻지 말라"고 정해 두어도 이 확인은 생략할 수 없다.

그런데 운영자가 바란 것은 아무도 승인하지 않아도 매일 아침 새 곡이 올라가는 것이다. 이 제약과 바람이 부딪쳐서 일을 나누게 되었다.

### 그러면 재생목록에는 어떻게 넣나

재생목록에 넣은 곡도 결국 홈페이지에 올라간다. 그래도 이 일은 날마다 확인받지 않는다. 무엇이 공개되는지가 아니라, 공개되는 내용을 누가 정했는지가 다르기 때문이다.

| 하는 일 | 내용을 정한 쪽 | 날마다 사람의 확인 |
|---|---|---|
| 추천된 곡을 재생목록에 추가 | 추천한 사람. 듀엣은 운영자가 시킨 대로 옮긴다 | 필요 없음 |
| 듀엣이 작곡가와 편성을 정해 분류표에 적기 | 듀엣 | **필요함** |
| GitHub Actions가 분류하고 배포 | 운영자가 확인하고 켠 정해진 순서. 값은 Gemini가 답하고 코드가 확인한다 | 필요 없음 |

### 이 제약이 없었다면

구조는 훨씬 단순했을 것이다. 바로 다음 장인 ["잘못된 분류를 바로잡는 프로세스의 순서"](#잘못된-분류를-바로잡는-프로세스의-순서)의 그림에서 "공개된 곳에 올리기 전에 사람이 확인하는 단계"만 뺀 모양이면 됐다.

듀엣이 영상의 설명과 댓글을 보고 분류해서 바로 push하고, GitHub Actions는 그 push를 받아 배포만 하면 된다. Gemini API도, 새 곡을 찾으려고 10분 간격으로 세 번 도는 타이머도 필요 없었을 것이다.

### 제약을 지키면서 자동화할 방법을 찾았다

제약을 돌아가는 방법은 쓰지 않기로 하고, 지키면서 다음 세 가지를 모두 이룰 방법을 견주어 보았다. 매일 아침 아무도 승인하지 않아도 새 곡이 올라가고(O1), 돈이 들지 않고(O5), 제목만 보고 짐작하지 않는 것(D1)이다.

| 방법 | 결과 |
|---|---|
| 듀엣이 분류하고 `main`에 push | 듀엣의 제약 때문에 할 수 없다 |
| 듀엣이 분류하고 운영자가 매일 승인 | 할 수 있지만 날마다 사람 손이 든다. 승인이 늦으면 새 곡도 늦게 분류된다 |
| 듀엣이 비공개 저장소에 적고 GitHub Actions가 가져와 배포 | 사람의 확인 없이 공개되는 것은 똑같다. 제약을 돌아가는 것이라 쓰지 않는다 |
| 스크립트의 규칙으로 제목만 보고 분류 | 제목에 작곡가가 없거나 틀린 영상이 있어 D1을 지킬 수 없다 |
| GitHub Actions가 유료 AI API로 분류 | 돈이 들어 O5에 어긋난다 |
| **GitHub Actions가 Gemini API의 무료 한도 안에서 분류** | **고른 방법.** 세 가지를 모두 지킨다 |

### 사람은 무엇을 확인하나

날마다 곡 하나하나를 승인하는 대신, 무엇을 어떻게 올릴지 정한 코드를 운영자가 한 번 확인하고 켠다. 그 뒤로 도는 것은 AI Agent가 그때그때 내리는 판단이 아니라 정해진 순서다.

- Gemini는 작곡가와 편성의 값만 답한다. 저장소에 쓰거나 배포할 권한이 없다.
- 그 값은 코드의 확인을 모두 통과해야 분류표에 적힌다. 통과하지 못하면 "작곡가 확인 전"으로 나온다.
- 화면, 기능, 분류 방법을 바꾸는 push는 지금처럼 운영자에게 먼저 묻는다. (O4)

### 그 대신 떠안은 것

- 부품이 늘었다. Gemini API 키를 관리해야 하고, 무료 한도와 모델이 바뀌면 영향을 받는다.
- 듀엣과 GitHub Actions가 서로 신호를 주고받지 않으므로 타이머를 세 번 돌린다.
- 틀린 분류가 사람 눈을 거치지 않고 올라갈 수 있다. 켜기 전에 이미 분류된 곡으로 시험했고, 오답이 5%쯤 나왔다([시험 결과](#시험-결과)). 그래서 클로드 듀엣이 매일 아침 10시쯤 새로 올라간 분류를 확인해 운영자에게 알린다. 틀린 것은 ["잘못된 분류를 바로잡는 프로세스의 순서"](#잘못된-분류를-바로잡는-프로세스의-순서) 장의 순서대로 고친다.

### 언제 다시 볼까

이 제약이 없어지면, 곧 듀엣이 예약 실행에서도 공개된 곳에 올릴 수 있게 되면 이 구조를 다시 본다. 그때는 위의 "이 제약이 없었다면"에 적은 단순한 구조로 바꿀 수 있다.

### 제약의 근거

이 제약은 두 가지로 확인했다.

- **Anthropic의 공개 문서:** 클로드 듀엣은 중요한 행동을 하기 전에 사람의 승인을 받도록 만들어졌고, 규칙을 정해 두어도 위험이 큰 행동은 승인을 받는다.
- **클로드 듀엣의 답:** 공개된 곳에 올리는 일이 그런 행동에 들어간다. "공개되는 내용을 누가 정했는지"는 듀엣이 이 제약을 이 프로젝트에 맞춰 설명한 말이다.

| 근거 | 내용 | 어디까지 말해 주나 |
|---|---|---|
| [Claude Duet 시작하기](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet.md) (Anthropic 도움말) | 중요한 행동을 하기 전에는 무엇을 할지 보여 주고 승인을 기다리도록 만들었다. 규칙을 정해 두어도 위험이 큰 행동은 승인을 받는다 | 승인을 받는 원칙. 공개된 곳에 올리는 일을 따로 적지는 않았다 |
| [Claude Duet 소개](https://claude.com/resources/articles/claude-duet) (Anthropic) | 공개 글의 예로, 채용 공고를 사용자가 고치고 승인하면 LinkedIn에 올린다고 적었다 | 공개 글은 사람이 승인한 뒤 올린다는 예 |
| [안전하고 믿을 수 있는 에이전트를 만드는 원칙](https://www.anthropic.com/news/our-framework-for-developing-safe-and-trustworthy-agents) (Anthropic) | 특히 영향이 큰 결정을 하기 전에는 사람이 통제권을 가져야 한다 | 위의 동작이 나온 까닭 |
| 클로드 듀엣의 답 (2027년 1월 1일) | 예약 실행에서는 공개 저장소에 push할 수 없다. 비공개 저장소를 거쳐 저절로 공개되게 하는 것도 같은 일이라 할 수 없다 | 이 프로젝트에 직접 적용되는 제약 |

앞의 세 문서는 2027년 1월 1일에 확인했다. 도움말에는 예약 작업이 언제나 먼저 묻지는 않는다는 말도 있다. 공개된 곳에 올리는 일은 예약 실행에서 하지 않는다고 똑같이 적힌 공개 문서는 찾지 못했다. 그 부분의 근거는 듀엣의 답이다.

## 잘못된 분류를 바로잡는 프로세스의 순서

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
    Note over D: 듀엣의 판단<br/>(운영자의 승인 없이는 공개하지 않음)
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

[sequencediagram.org에서 크게 보기](https://sequencediagram.org/index.html#initialData=C4S2BsFMAJAzxxursDgt1AhvYDU7A+ndQNQOBj2wGuPSAIy4BdNgPOOA6HdICg9FgheOAMdYDJ1gA5MBQAhgK7AD2AdlwC2AI0gAnNgAcO40AGMQM-sGgAiANWAXOa2ASMcCFi9BKAWmcCUPQG6AOv0AjzYEhe6IBcFwBntgXaHogTebAIqOAazrXQOAGdoAGlpWQUlDhV1DTwrfkAWscBAMcAE8f8g6AAFcLkQRWVVTQBBAEloYoBzSBUExwpAHZboQAGWwGPRjOCAEVzIwtiATV4uABUuMQTkwEGB6EASQcBQrsAfmuhAZGbAADqO6H6e-KiYzQBxMAAJMYr5UAFAhIBhUoB6a86N4u2C6KKNQ+ATkWhxSCkvASgEOa1BoQA6Kxt9q9dh8vj9shxqldrPYnG5PL5oIAJNcAGcuAF3GWBsjmw2PxeMAYLwAG4SUIALjBgAAa6CAAaXABwdgAcawAZDdY1IBE8eBLMAqmuAD3HoIAQCbU4uBgBFx6CAHB7ADU1bBCAFoAHxZRn46DAwAC48zoPjJoANVcAJ02AA5roIAZUcAPZ2cc4gakcSnZNhZTWdRnApYmwA6q9BAAgT8olgBumx2gF1u7oAE0gHCd0ZgOU6mv2jJYgAg66CAQAnADHrYOggBSxwC1M5Hna6YND9mqvYzBUyADTQQAdy4BGQbY8cTUar0GhaY1-UZ8yWaxL5Z7lbdW36dY13tmcxbay7CaTfa2lXEQykLVahFI0AA2ilUoRAJ1D4sAY6P4wApTdBAK81gBwa00saCAKVHADLjAF02IPF3QLBLUADTnrTUPBdUAVAnAAtVtRKDzL9oAACi8QBByeyLhAgAC2gQAJUegGCAEo2BqWN-3raBAFQ19xAACa7BAAEx6BABlFwASocADqWKK1RlLUAHTnoEbJiOxbQAf2s5Ft6OgQAGmoWLBABeewAb0egQAYSYrZN3U9Si1EAGjHABIOtQ1yndScnJN0aTpbUn2fZBAGeawAF0egbSfAYSU7OsSDoDFU0HxIQARmoAOmsc1AA9O6B8CVeVAB+JwAXLugAB2QAInsAAN7AAZF6BzUAHaGuIzaAr0AbB7DSAzCcLUvtoW7DcYzJCkqVpcR+0ZDyoMDA1rH2SAhBAfgQBZTKaEADvr32-Nhaw1YpGSyLDsJZQAZscAGwXABhVigsAy-lSrdF4Kt7N1oWKTVxugejA0AEpboAJd9ABk+hpOHAVRJMAVsWFjYPaNSORlAAmBs7CWgQAGHsAG+WUMAX1HoAARhQEijL7EkXreuBoEAF9GfDvd8xUMyqYBJUzarpWG+LBKg5MAEPHSPAQIYEADm7ABwJxUVSx6BzPq2HAD1RwAcQccwAGzq+lgsEAD9rAABmqhAAJx9gyLR7aYBeIA)

## 분류 기준을 다듬은 방법

**Anthropic이 클로드 듀엣에 넣어 둔 제약 때문에, 매일 아침의 분류를 듀엣에게 자동으로 맡길 수 없었다. 그래서 GitHub Actions에서 Gemini를 불러 분류할 수밖에 없었다.** 이 제약은 앞의 ["왜 듀엣과 GitHub Actions가 일을 나눠 맡나"](#왜-듀엣과-github-actions가-일을-나눠-맡나) 장에 적었다.

이렇게 하면 Gemini가 틀리게 분류한 곡도 사람의 확인 없이 바로 공개된다. 게다가 여기서 쓰는 것은 무료 한도 안에서 쓸 수 있는 작은 모델(Gemini 3.5 Flash-Lite)이라, 한 번 시켜서는 바라는 대로 답하지 않는 곡이 나온다. 그래서 매일의 실행을 켜기 전에 분류 기준부터 다듬어야 했다. 이 장은 그 방법을 적은 것이다.

답을 아는 곡으로 시험하고, 틀린 까닭을 찾아 지시를 고치고, 안 써 본 곡으로 다시 시험하는 일을 되풀이했다.

### 이 과정을 부르는 이름

| 이름 | 뜻 | 여기서는 |
|---|---|---|
| 프롬프트 엔지니어링 (prompt engineering) | 모델이 바라는 답을 내도록 지시를 쓰고 고치는 일 | 작곡가와 편성을 정하는 기준을 고친 것 |
| eval | 정답을 아는 문제로 모델의 답을 채점하는 시험 | 이미 분류된 곡을 15곡씩 물어 채점한 것 |
| [평가 주도 개발](https://web.dev/learn/ai/evaluation-driven-development) (evaluation-driven development, eval-driven development) | 시험으로 점수를 재면서 조금씩 고쳐 나가는 개발 방식. 테스트 주도 개발(TDD)을 AI에 맞춘 것 | 아래의 되풀이 전체 |

모델 자체를 다시 학습시키지는 않았다. 그래서 파인 튜닝(fine-tuning)은 아니다.

### 되풀이한 순서

1. 이미 분류된 곡 가운데 안 써 본 15곡을 고른다.
2. 모델에게 분류를 묻고, 코드의 확인까지 거친 결과를 분류표와 견준다.
3. 서로 다르면 영상의 설명과 댓글에서 어느 쪽이 맞는지 확인한다. 분류표가 틀린 곡도 있었다.
4. 틀린 까닭을 찾아 지시나 코드의 확인을 고친다.
5. 1번으로 돌아간다. 한 번 쓴 곡은 성공률에 다시 넣지 않는다. 그 곡에만 맞춘 기준이 되지 않게 하려는 것이다.

### 채점 기준

- 작곡가와 편성을 **둘 다** 맞혀야 성공이다.
- "분류 대기"도 실패로 센다.
- 실패는 분류 대기와 오답으로 나누어 적는다. 분류 대기는 "작곡가 확인 전"으로 보이지만, 오답은 틀린 채 공개된다.

### 시험 결과

2027년 1월 1일까지의 결과다. 이 결과를 보고 그날 매일의 실행을 켰고, 시험은 이어서 한다. 시험에 쓴 코드는 이 저장소에 두지 않았다.

시험이 끝난 뒤, 작곡가의 이름이 제목에만 있는 곡은 두 번 물은 답이 같아도 분류 대기로 남기게 했다(D1). 그래서 분류 대기는 이 표보다 늘 수 있다.

새 곡:

| 회 | 성공 | 분류 대기 | 오답 | 이 결과를 보고 고친 것 |
|---|---|---|---|---|
| 1 | 15곡 중 9 (60%) | 3 | 3 | 성악가가 부른 노래를 실내악으로 적지 않게 편성 기준을 고침 |
| 2 | 15곡 중 14 (93%) | 0 | 1 | 음악회 순서에서 다른 곡의 작곡가를 가져오지 않게 하고, 작곡가를 두 번 묻게 함 |
| 3 | 15곡 중 13 (87%) | 2 | 0 | |
| 4 | 15곡 중 12 (80%) | 3 | 0 | 두 답이 다르면 그 곡에 이름이 적힌 쪽을 따르게 함 |
| 5 | 15곡 중 11 (73%) | 2 | 2 | 편성도 두 번 묻고, 같은 곡의 다른 영상에 적힌 작곡가도 확인하게 함 |
| 6 | 15곡 중 12 (80%) | 3 | 0 | 맞는 답을 코드가 못 알아본 것을 고침 |
| 7 | 15곡 중 12 (80%) | 1 | 2 | 편성의 두 답이 다르면 영상을 다시 보내 한 번 더 묻게 함 |
| 8 | 4곡 중 4 | 0 | 0 | 하루 한도에 닿아 4곡에서 멈춤 |

처음 기준을 고친 뒤(2~8회) 94곡의 성공률은 83%(78곡)이고, 분류 대기 11곡, 오답 5곡이다. 오답 5곡 가운데 4곡은 편성이, 1곡은 작곡가가 틀렸다.

목록에 없는 새 작곡가의 곡:

| 회 | 성공 | 분류 대기 | 오답 |
|---|---|---|---|
| 1 | 15곡 중 10 (67%) | 5 | 0 |
| 2 | 15곡 중 9 (60%) | 5 | 1 |
| 3 | 15곡 중 5 (33%) | 6 | 4 |
| 4 | 15곡 중 6 (40%) | 8 | 1 |
| 5 | 15곡 중 10 (67%) | 5 | 0 |
| 6 | 3곡 중 3 | 0 | 0 |

78곡의 성공률은 55%(43곡)이고, 분류 대기 29곡, 오답 6곡이다.

### 배운 것

- 고친다고 늘 나아지지는 않는다. 분류 대기를 줄이려고 "두 번 물은 답이 같으면 믿는다"를 넣었더니 오답이 생겨서 되돌렸다. 그래서 고칠 때마다 안 써 본 곡으로 다시 시험한다.
- 15곡은 적어서 회마다 성공률이 오르내린다. 한 회의 숫자만 보지 않고 모두 더한 숫자로 판단한다.

## 누가 무엇을 올리나

| 올리는 것 | 누가 | 먼저 물어야 하나 |
|---|---|---|
| 그날 추가한 새 곡의 분류, 새 작곡가 | GitHub Actions | 아니다. 확인을 모두 통과한 것만 적는다 |
| 분류 대기로 남은 곡 | GitHub Actions | 아니다. 매일 다시 묻고 확인을 모두 통과하면 적는다 |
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
