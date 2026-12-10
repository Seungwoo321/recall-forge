// Prompt instructions and examples share one definition per supported material type.
const MATERIALS = [
  {
    "type": "diagram",
    "label": "다이어그램",
    "description": "구조와 흐름",
    "rule": "nodes 1~12개: id(영숫자/하이픈/밑줄 1~80자), label 1~90자, row 0~5, col 0~3(정수), ID와 좌표 고유. edges 0~24개: from, to, 선택 label 1~60자; 등록된 서로 다른 노드를 연결. Mermaid나 SVG 대신 이 구조를 사용하며 노드가 겹치지 않도록 배치.",
    "example": {
      "type": "diagram",
      "title": "바인딩 관계",
      "nodes": [
        {
          "id": "name",
          "label": "식별자 count",
          "row": 0,
          "col": 0
        },
        {
          "id": "value",
          "label": "값 0",
          "row": 1,
          "col": 0
        }
      ],
      "edges": [
        {
          "from": "name",
          "to": "value",
          "label": "연결"
        }
      ]
    }
  },
  {
    "type": "image",
    "label": "이미지",
    "description": "사진과 실제 화면",
    "rule": "src: 실제 접근 가능함을 확인한 인증정보 없는 HTTPS 이미지 URL(2048자 이하) 또는 실제 PNG/JPEG/WebP base64 data URL(디코딩 후 512 KiB 이하, MIME과 파일 헤더 일치). alt 1~300자 필수, caption 1~1000자 선택. 확인되지 않은 URL·가짜 Base64를 만들지 말고 유효한 자료가 없으면 생략. 예시 이미지는 형식 시연용이므로 그대로 반복 사용하지 마세요. SVG data URL 및 HTTP 불가.",
    "example": {
      "type": "image",
      "title": "연결의 시각적 예시",
      "src": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAgCAIAAAAt/+nTAAAAuklEQVR42u2Yuw2AMAxEHZSV6JAYgBVYgWmyAiswABJdhgodcklsCxO46yjC3bMT5RNKKdSyOmpcAAAAABpX5B/9vNeOz+uoD1Hry00j/8uWBoG3kkHgy007TXoi2tIg6JuyatwUi/hXAJrJ9pYOmDM4TCFbBp81YMgQvQLpN5AvHiXEulnLq1EmtXfrgGF6BwDb9E8DmKf/0FEir+O0HILx03Jo6irz5aaBvwu1eKEJeNgCAAAAAACNTrR2TDuGa2S8AAAAAElFTkSuQmCC",
      "alt": "왼쪽 상자에서 오른쪽 상자로 향하는 화살표",
      "caption": "내장 PNG 형식 예시. 실제 학습에 적합한 이미지로 대체할 수 있습니다."
    }
  },
  {
    "type": "code",
    "label": "코드",
    "description": "실행 원리와 사례",
    "rule": "language 1~40자, code 1~4000자. 독립적으로 이해할 수 있는 짧고 정확한 코드 문자열을 작성. 코드는 실행하지 않으며 문자열 내부 줄바꿈은 JSON 이스케이프 처리.",
    "example": {
      "type": "code",
      "title": "바인딩 생성 및 변경",
      "language": "JavaScript",
      "code": "let count = 0;\ncount = 1; // 기존 바인딩의 값 변경"
    }
  },
  {
    "type": "table",
    "label": "표",
    "description": "차이와 비교",
    "rule": "headers 1~6열(각 1~120자), rows 1~30행(각 행의 열 수는 headers와 일치, 셀당 1~500자). 차이를 명확하게 비교.",
    "example": {
      "type": "table",
      "title": "식별자와 값",
      "headers": [
        "구분",
        "예"
      ],
      "rows": [
        [
          "식별자",
          "count"
        ],
        [
          "값",
          "0"
        ]
      ]
    }
  },
  {
    "type": "text",
    "label": "보충 설명",
    "description": "주의점과 추가 원리",
    "rule": "text 1~4000자. 일반 텍스트로 오해하기 쉬운 조건이나 추가 설명을 기술. 정의를 불필요하게 반복하지 않음.",
    "example": {
      "type": "text",
      "title": "주의할 표현",
      "text": "기존 바인딩의 값을 변경하는 것은 새로운 바인딩을 생성하는 것과 다르다."
    }
  }
];

export const MATERIAL_TYPES = Object.freeze(MATERIALS.map(({type,label,description})=>Object.freeze({type,label,description})));
export const DEFAULT_MATERIAL_TYPES = Object.freeze(MATERIAL_TYPES.filter(item=>item.type!=="image").map(item=>item.type));

function selectedMaterials(types) {
  if (!Array.isArray(types) || new Set(types).size!==types.length || types.some(type=>!MATERIALS.some(item=>item.type===type))) {
    throw Error("지원하는 참고 자료 유형을 선택해 주세요.");
  }
  return MATERIALS.filter(item=>types.includes(item.type));
}

export function makeExampleDeck(types=[]) {
  const materials=selectedMaterials(types);
  return {
    schemaVersion:1,id:materials.length?"example-materials":"example-basic",title:materials.length?"참고 자료 포함 예시":"텍스트 전용 예시",
    concepts:[{
      id:"binding",term:"바인딩",definition:"식별자와 값을 연결하는 관계이다.",
      aliases:["Binding"],acceptedDefinitions:["식별자와 값의 연결 관계이다."],
      ...(materials.length?{materials:materials.map(item=>structuredClone(item.example))}:{})
    }]
  };
}

export function makePrompt(topic, count, level, {includeMaterials=true, materialTypes=DEFAULT_MATERIAL_TYPES}={}) {
  if (typeof topic !== "string" || !topic.trim() || topic.length > 200) throw Error("주제를 1~200자로 입력해 주세요.");
  if (!Number.isInteger(count) || count < 1 || count > 1000) throw Error("개념 수는 1~1000개로 입력해 주세요.");
  if (!["입문", "중급", "실무·심화"].includes(level)) throw Error("학습 수준을 선택해 주세요.");
  if (typeof includeMaterials!=="boolean") throw Error("참고 자료 포함 여부를 선택해 주세요.");
  const selected=includeMaterials?selectedMaterials(materialTypes):[];
  if(includeMaterials&&!selected.length) throw Error("참고 자료 유형을 하나 이상 선택하거나 참고 자료 포함을 꺼 주세요.");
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
    ...(includeMaterials?[
      "6. 참고 자료(materials)는 다음에 선택된 유형만 사용하세요: "+selected.map(item=>item.type+" ("+item.label+")").join(", ")+". 개념마다 실제 이해에 필요한 자료만 포함하고, 필요하지 않으면 materials를 생략하세요. materials는 선택 항목이며 최대 10개입니다. 각 자료는 type과 title(1~120자)이 필수이고 채점과 분리됩니다. 선택하지 않은 유형, 원시 HTML, 임의 SVG, 스크립트 실행 및 Mermaid를 사용하지 마세요.",
      ...selected.map(item=>"   - "+item.type+": "+item.rule)
    ]:["6. 참고 자료 포함 설정이 꺼져 있습니다. 각 concept에 materials 필드를 넣지 말고 용어, 정의 및 허용 답안만 생성하세요."]),
    "7. concepts 배열은 요청된 개수만큼 생성하세요. 예시의 id, title, 개념을 주제에 맞게 바꾸고 2 MiB 이하 UTF-8 JSON 객체 하나만 반환하세요. 마크다운 코드 펜스, 주석, 설명문 또는 문제/선택지 필드를 넣지 마세요.",
    "",
    JSON.stringify(makeExampleDeck(selected.map(item=>item.type)),null,2)
  ].join("\n");
}
