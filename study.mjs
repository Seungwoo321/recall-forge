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

export {makePrompt} from "./prompt.mjs";
