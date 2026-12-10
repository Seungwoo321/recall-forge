<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/brand/wordmark-dark.svg">
    <img src="./assets/brand/wordmark-light.svg" alt="Recall Forge" width="300">
  </picture>
</p>
<p align="center">개념과 정의를 정확하게 익히는 양방향 회상 학습 도구</p>
<p align="center"><a href="https://recall-forge-nu.vercel.app">웹앱</a> · <a href="docs/TO-BE.md">제품 설계</a> · <a href="data/scope.json">예제 JSON</a></p>

## 주요 기능

- **개념 학습** — 용어·정의 전체 보기, 집중 보기, 검색, 개별 확인 기록 및 다이어그램·이미지·코드·표·보충 설명
- **퀴즈** — 개념 ↔ 설명 양방향 타이핑, 누적/연속 정답 목표, 오답 재출제
- **집중 확대** — 집중 보기와 퀴즈에서 학습 영역만 크게 표시, Esc로 복귀
- **테마** — 시스템/라이트/다크 선택과 브라우저 내 설정 유지
- **데이터 관리** — AI용 JSON 생성 프롬프트, 규격 검사, JSON 가져오기 및 백업 복원

개념 학습과 퀴즈는 독립 모드입니다. 100/150/200/300% 반복 강도는 정확도가 아니라 방향별 목표 횟수를 조절합니다. 채점은 정규화된 문자열과 등록된 허용 답안을 비교하며 의미 판단은 하지 않습니다.

## 데이터 형식

```json
{
  "schemaVersion": 1,
  "id": "example",
  "title": "예제 세트",
  "concepts": [
    {
      "id": "binding",
      "term": "바인딩",
      "definition": "식별자와 값을 연결하는 관계이다.",
      "aliases": ["Binding"],
      "acceptedDefinitions": ["식별자와 값의 연결 관계이다."]
    }
  ]
}
```

각 개념에 선택적 `materials` 배열을 포함하면 다이어그램, 이미지, 코드, 표, 보충 설명을 표시할 수 있습니다. 다이어그램은 `nodes`와 `edges` 구조로 정의하고, 이미지는 HTTPS URL 또는 제한된 래스터 이미지 data URL을 사용합니다. 외부 이미지 요청은 사용자 클릭 시에만 발생합니다. 퀴즈에서는 채점 이후에만 참고 자료를 표시합니다. 앱의 데이터 관리 화면에서 예제 및 AI 생성 프롬프트를 받을 수 있습니다. 데이터 계약의 세부 사항은 [제품 설계](docs/TO-BE.md)를 참조하세요.

## 실행 및 검증

Node.js 20 이상, Python 3 기준입니다. 외부 런타임 의존성이 없는 HTML/CSS/JavaScript ES 모듈 앱입니다.

```sh
node --test tests/*.test.mjs
node scripts/build.mjs
python3 -m http.server 8000 --directory dist
```

http://localhost:8000 에 접속합니다. Vercel은 `dist/`의 정적 파일만 배포하며, GitHub Actions에서 단위 테스트와 Playwright 브라우저 테스트를 실행합니다.

## 개인정보 및 저장

가져온 학습 세트, 확인 기록, 입력 답안 및 진행 중 퀴즈는 브라우저의 localStorage에 저장됩니다. 별도 계정·DB·AI API는 사용하지 않습니다. 데이터 관리에서 전체 백업을 내보내거나 복원할 수 있습니다.
