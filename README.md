# Recall Forge

개념과 설명을 JSON으로 가져와 양방향 타이핑 반복 학습을 하는 브라우저 기반 앱입니다.

- [제품 To-Be](docs/TO-BE.md)
- [예제 데이터](data/scope.json)
- 학습 세트 및 진행 중 세션은 브라우저에 저장됩니다. 전체 백업 다운로드/복원 지원.
- 100/150/200/300%는 반복 강도입니다. 각 출제 방향의 목표는 올림(기본 정답 횟수 × 강도/100)입니다.
- 채점은 정규화한 문자열 일치입니다. 의미 판단은 하지 않습니다.

## 실행
Node.js 20+에서 `node --test tests/engine.test.mjs`. 앱은 의존성 없는 정적 ES 모듈입니다. 로컬 브라우저에서 실행하려면 `python3 -m http.server 8000` 후 http://localhost:8000 에 접속합니다.
Vercel은 Framework Preset Other로 루트의 정적 파일을 배포합니다. 서버/API/계정은 사용하지 않습니다.
