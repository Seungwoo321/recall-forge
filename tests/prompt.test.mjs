import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {makePrompt,makeExampleDeck,MATERIAL_TYPES,DEFAULT_MATERIAL_TYPES} from "../prompt.mjs";
import {validateDeck} from "../engine.mjs";
import {test} from "node:test";

const types=MATERIAL_TYPES.map(item=>item.type);
const parseExample=prompt=>JSON.parse(prompt.slice(prompt.indexOf("{\n")));
const generate=opts=>makePrompt("실행 컨텍스트",13,"실무·심화",opts);
const exampleTypes=example=>(example.concepts[0].materials??[]).map(item=>item.type);

test("default includes all except image",()=>{
  assert.deepEqual(DEFAULT_MATERIAL_TYPES,["diagram","code","table","text"]);
  assert.deepEqual(exampleTypes(parseExample(generate())),DEFAULT_MATERIAL_TYPES);
});

test("all 31 nonempty subsets produce valid JSON and only selected rules/examples",()=>{
  for(let mask=1;mask<2**types.length;mask++){
    const selected=types.filter((_,index)=>mask&(1<<index));
    const prompt=generate({includeMaterials:true,materialTypes:[...selected].reverse()});
    const example=parseExample(prompt);
    assert.deepEqual(exampleTypes(example),selected);
    assert.deepEqual(validateDeck(example).concepts[0].materials,example.concepts[0].materials);
    for(const type of types)assert.equal(prompt.includes("\n   - "+type+":"),selected.includes(type),"rule for "+type);
    assert.match(prompt,/필요하지 않으면 materials를 생략/);
  }
});

test("off removes all type rules and materials example irrespective of previous selection",()=>{
  for(let mask=0;mask<2**types.length;mask++){
    const selected=types.filter((_,index)=>mask&(1<<index));
    const prompt=generate({includeMaterials:false,materialTypes:selected});
    assert.match(prompt,/materials 필드를 넣지 말고/);
    assert.ok(!Object.hasOwn(parseExample(prompt).concepts[0],"materials"));
    assert.deepEqual(validateDeck(parseExample(prompt)).concepts[0].materials,[]);
    for(const type of types)assert.ok(!prompt.includes("\n   - "+type+":"));
  }
});

test("invalid selections prevent prompt generation",()=>{
  for(const value of [[],["unknown"],["diagram","diagram"],null,"diagram"]){
    assert.throws(()=>generate({includeMaterials:true,materialTypes:value}));
  }
  assert.throws(()=>generate({includeMaterials:"yes"}));
});

test("repository examples and README match generated examples and remain valid",()=>{
  const basic=JSON.parse(readFileSync(new URL("../examples/basic.json",import.meta.url),"utf8"));
  const full=JSON.parse(readFileSync(new URL("../examples/materials.json",import.meta.url),"utf8"));
  assert.notEqual(basic.id,full.id);
  assert.deepEqual(basic,makeExampleDeck());
  assert.deepEqual(full,makeExampleDeck(types));
  assert.deepEqual(exampleTypes(validateDeck(full)),types);
  assert.deepEqual(validateDeck(basic).concepts[0].materials,[]);
  const readme=readFileSync(new URL("../README.md",import.meta.url),"utf8");
  const sample=readme.split("```json\n")[1].split("\n```")[0];
  assert.deepEqual(JSON.parse(sample),makeExampleDeck(["diagram"]));
});

test("example generation does not allow callers to mutate shared data",()=>{
  const example=makeExampleDeck(["diagram"]);
  example.concepts[0].materials[0].nodes[0].label="changed";
  assert.notEqual(makeExampleDeck(["diagram"]).concepts[0].materials[0].nodes[0].label,"changed");
});
