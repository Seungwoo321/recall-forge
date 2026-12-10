export function learningFor(state, deckId) {
  return state.learning.find(record => record.deckId === deckId) ?? {deckId, reviewed: [], current: null};
}

export function updateLearning(state, deckId, patch) {
  const deck = state.decks.find(item => item.id === deckId);
  if (!deck) throw Error("존재하지 않는 학습 세트입니다.");
  const previous = learningFor(state, deckId);
  const next = {...previous, ...patch, deckId};
  const ids = new Set(deck.concepts.map(concept => concept.id));
  if (!Array.isArray(next.reviewed) || new Set(next.reviewed).size !== next.reviewed.length || next.reviewed.some(id => !ids.has(id)) || (next.current !== null && !ids.has(next.current))) {
    throw Error("잘못된 개념 학습 기록입니다.");
  }
  return {...state, learning: [...state.learning.filter(record => record.deckId !== deckId), next]};
}

export function toggleReviewed(state, deckId, conceptId) {
  const {reviewed} = learningFor(state, deckId);
  return updateLearning(state, deckId, {reviewed: reviewed.includes(conceptId) ? reviewed.filter(id => id !== conceptId) : [...reviewed, conceptId]});
}

export function filterConcepts(deck, record, query, filter) {
  const key = query.normalize("NFC").trim().toLowerCase();
  const reviewed = new Set(record.reviewed);
  return deck.concepts.filter(concept => {
    if (filter === "unread" && reviewed.has(concept.id)) return false;
    if (filter === "reviewed" && !reviewed.has(concept.id)) return false;
    return !key || [concept.term, concept.definition, ...concept.aliases, ...concept.acceptedDefinitions].some(value => value.normalize("NFC").toLowerCase().includes(key));
  });
}

export function makePrompt(topic, count, level) {
  if (typeof topic !== "string" || !topic.trim() || topic.length > 200) throw Error("주제를 1~200자로 입력해 주세요.");
  if (!Number.isInteger(count) || count < 1 || count > 1000) throw Error("개념 수는 1~1000개로 입력해 주세요.");
  if (!["입문", "중급", "실무·심화"].includes(level)) throw Error("학습 수준을 선택해 주세요.");
  return [
    "다음 주제에 관한 개념 암기용 Recall Forge 학습 데이터를 만들어 주세요.",
    "주제: " + topic.trim(),
    "개념 수: 정확히 " + count + "개",
    "학습 수준: " + level,
    "",
    "학습 목표는 용어의 뜻을 정확한 문장으로 표현할 수 있을 만큼 숙달하여, 이후 실전 문제에서 동작 원리와 개념 간 관계를 설명할 때 이 용어들을 정확히 사용하는 것입니다. 각 개념은 용어와 독립적으로 이해 가능한 정확한 정의의 쌍이어야 합니다. 용어를 보고 정의를 타이핑하거나 정의를 보고 용어를 맞히는 양방향 학습에 사용합니다.",
    "1. 신뢰할 수 있는 공식 문서 또는 표준 자료를 우선 검토하고 사실이 확인되는 개념만 작성하세요. 핵심 개념을 설명하는 데 필요한 선수 용어를 포함하고, 서로 혼동하기 쉬운 개념은 차이가 명확하게 드러나도록 정의하세요.",
    "2. 정의는 불필요한 수식어나 문제형 표현 없이 간결한 완결 문장으로 작성하세요. 정답을 직접 드러내는 용어 반복은 피하세요. 주체, 적용 조건, 핵심 동작 또는 의미가 모호하지 않도록 해당 수준에 필요한 깊이를 유지하세요. 단순히 유사한 표현을 반복하여 개념 수를 채우지 마세요.",
    "3. 아래 예시와 동일한 JSON 구조를 사용하세요. schemaVersion은 숫자 1이며 id는 세트 및 각 개념에 필요한 안정적인 영숫자/하이픈/밑줄 1~80자입니다. 세트 내 개념 id는 고유해야 합니다.",
    "4. title, term, definition은 빈 문자열이 아닌 4000자 이하 문자열입니다. aliases와 acceptedDefinitions는 선택 항목이며 각각 최대 50개의 비어 있지 않은 4000자 이하 문자열을 담습니다. 실제로 동등한 답안만 포함하세요.",
    "5. 채점은 Unicode NFC 및 앞뒤·연속 공백 정규화 후 문자열 일치이며 문장부호를 유지합니다. 의미가 같은 표현을 허용하려면 acceptedDefinitions에 완전한 문장으로 등록하고, 다른 용어 표기는 aliases에 등록하세요. 서로 다른 개념의 용어·별칭 집합 및 정의·허용 정의 집합은 대소문자를 무시하고 정규화해도 중복되지 않아야 합니다.",
    "6. 선택적 materials 배열(최대 10개)로 학습에 실제로 도움이 되는 자료를 포함할 수 있습니다. 각 자료에는 type과 title(1~120자)이 필요합니다. 자료는 채점과 분리됩니다. diagram: nodes 1~12개(id, label 1~90자, row 0~5, col 0~3, ID와 위치 고유), edges 0~24개(from, to, 선택 label 1~60자; 등록된 서로 다른 노드 연결). image: src(실제 확인한 인증정보 없는 HTTPS URL 2048자 이하 또는 PNG/JPEG/WebP base64 data URL 512 KiB 이하), alt 1~300자, 선택 caption 1~1000자. 이미지 URL이나 Base64를 임의로 만들어내지 마세요. code: language 1~40자, code 1~4000자. table: headers 1~6열(각 1~120자), rows 1~30행(열 수 일치, 각 셀 1~500자). text: text 1~4000자. 원시 HTML, SVG, 스크립트 또는 Mermaid 대신 선언적 노드/연결 자료를 사용하세요.",
    "7. concepts 배열은 요청된 개수만큼 생성하세요. 예시의 id, title, 개념을 주제에 맞게 바꾸고 2 MiB 이하 UTF-8 JSON 객체 하나만 반환하세요. 마크다운 코드 펜스, 주석, 설명문 또는 문제/선택지 필드를 넣지 마세요.",
    "",
    JSON.stringify({schemaVersion:1,id:"example-deck",title:"예시 학습 세트",concepts:[{id:"binding",term:"바인딩",definition:"식별자와 값을 연결하는 관계이다.",aliases:["Binding"],acceptedDefinitions:["식별자와 값의 연결 관계이다."],materials:[{"type":"diagram","title":"바인딩 관계","nodes":[{"id":"name","label":"식별자 count","row":0,"col":0},{"id":"value","label":"값 0","row":1,"col":0}],"edges":[{"from":"name","to":"value","label":"연결"}]}]}]},null,2)
  ].join("\n");
}
