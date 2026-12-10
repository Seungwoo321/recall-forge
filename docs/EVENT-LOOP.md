# 브라우저 이벤트 루프 학습 자료

[data/event-loop.json](../data/event-loop.json)은 브라우저 실행 모델에 필요한 28개 개념을 학습하는 기본 세트입니다. Node.js 이벤트 루프 단계 및 런타임 전용 API는 범위에서 제외합니다. 정의는 암기용으로 작성했고 그림은 명세의 단순화된 설명이며 물리적인 엔진 구조를 의미하지 않습니다.

## 근거 자료

- [WHATWG HTML — Event loops](https://html.spec.whatwg.org/multipage/webappapis.html#event-loops): 태스크 소스/큐, 실행 가능한 태스크, 마이크로태스크 큐와 체크포인트 및 렌더링 갱신 모델.
- [WHATWG HTML — Timers](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timers): 타이머 예약과 중첩 수준에 따른 최소 지연.
- [WHATWG HTML — Microtask queuing](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#microtask-queuing): queueMicrotask.
- [WHATWG HTML — Animation frames](https://html.spec.whatwg.org/multipage/imagebitmap-and-animations.html#animation-frames): requestAnimationFrame.
- [ECMAScript 2026 — Executable Code and Execution Contexts](https://tc39.es/ecma262/2026/multipage/executable-code-and-execution-contexts.html): 실행 컨텍스트, 에이전트, 작업 스케줄링.
- [ECMAScript 2026 — Control Abstraction Objects](https://tc39.es/ecma262/2026/multipage/control-abstraction-objects.html): Promise 상태, executor, reaction jobs, async 및 await.
- [W3C Long Tasks API](https://w3c.github.io/longtasks/): 긴 작업의 관측 기준.

## 학습 범위와 해석

태스크 큐는 하나의 전역 FIFO로 가정하지 않는다. 일반 실행을 설명할 때 체크포인트는 마이크로태스크를 소진하고, 렌더링은 가능한 시점에 수행한다. Promise executor는 동기 호출되는 함수이고, then 후속 처리는 호스트에 등록된 작업이다. 해결(resolved)과 확정(settled)은 같은 상태 분류가 아니다. 비동기 재개와 실제 스레드 병렬 실행을 혼동하지 않는다. 코드 자료는 브라우저의 일반적인 실행 환경을 전제로 한다.
