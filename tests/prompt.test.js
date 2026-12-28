/* Run with node --test tests/prompt.test.js (Node 18+). No packages required. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const root = fs.existsSync(path.join(__dirname, '../dist/engine.js')) ? '../dist' : '..';
const Engine = require(root + '/engine.js');
global.Engine = Engine;
const Templates = require(root + '/templates.js');

test('refuses empty input and incomplete custom controls', () => {
  for (const task of ['', '  ', '\n\t']) assert.throws(()=>Engine.compose({task}), /Enter a task/);
  for (const key of ['role','audience','format','language']){
    assert.throws(()=>Engine.compose({task:'News', [key]:'Custom'}), /custom/);
  }
});
test('role, task, audience, context, limits and response structure are included', () => {
  const {text} = Engine.compose({
    task:'List project ideas',role:'Custom',roleCustom:'an engineering mentor',
    audience:'Custom',audienceCustom:'B.Tech students',context:'Campus club',constraints:'Avoid paid APIs.',
    tone:'Friendly',format:'Table',length:'Under 100 words', language:'Telugu in English letters'
  });
  for(const phrase of ['Act as an engineering mentor.', 'List project ideas','Campus club','Avoid paid APIs.',
    'B.Tech students','table','under 100 words','friendly','Telugu using English letters'])assert.ok(text.includes(phrase),phrase);
});
test('automatically infers the goal while honoring an explicit override', () => {
  const examples={
    'Explain the difference between SQL and NoSQL':'Explain', 'Compare TCP vs UDP':'Compare',
    'Write Java code to add numbers':'Write code', 'Fix this code error':'Debug',
    'Write an email':'Write an email','Give me practice questions':'Quiz',
    'Create a schedule':'Plan','Suggest project ideas':'Brainstorm','Summarize this':'Summarize',
    'Translate this to Telugu':'Translate','Name the planets':'General'
  };
  for (const [text,intent] of Object.entries(examples))assert.equal(Engine.infer(text)[0],intent);
  assert.equal(Engine.compose({task:'Explain an error',type:'Debug'}).intent,'Debug');
});
test('improvement rewrites vague requests and responds to selected refinements', () => {
  const input={task:'Could you please tell me about SQL'};
  const result=Engine.compose(input,['examples','verify'],true);
  assert.match(result.text,/Task: Explain SQL/);
  assert.match(result.text,/one concrete example/);
  assert.match(result.text,/Flag uncertain claims/);
  assert.equal(input.task,'Could you please tell me about SQL');
  assert.doesNotMatch(Engine.compose(input,[],true).text,/Flag uncertain claims/);
});
test('literal content, multilingual text and code are preserved',()=>{
  const code='def total(xs):\n    return sum(xs)\n\nprint(total([2,3]))';
  const text=Engine.compose({task:'Debug this code',context:code}).text;
  assert.ok(text.includes(code));
  for(const task of ['యంత్ర అభ్యాసం గురించి తెలుగులో వివరించు', 'if (left < right) return "x";', 'API v2.0', 'Use <p>tags</p>']) {
    assert.ok(Engine.compose({task},[],true).text.includes(task));
  }
});
test('recognizes an existing role, audience and format',()=>{
  const input={task:'Act as a tutor. Explain SQL for beginners in a table.'};
  const {text}=Engine.compose(input);
  assert.equal(text.match(/Act as/g).length,1);
  assert.doesNotMatch(text,/general audience|short sections/i);
});
test('does not add incompatible examples or formatting to simple explicit limits',()=>{
  assert.doesNotMatch(Engine.compose({task:'Explain AI in one sentence only'},['examples','steps'],true).text,/concrete example|actionable steps|Short sections/);
  assert.doesNotMatch(Engine.compose({task:'Explain AI without examples'},['examples'],true).text,/one concrete example/);
  assert.match(Engine.compose({task:'Explain data',format:'JSON'}).text,/valid JSON/);
});
test('all twelve templates have editable inputs, unique prompts and valid choices',()=>{
  assert.equal(Templates.bank.length,12);
  const outputs=new Set();
  for(const t of Templates.bank){
    for(const [key,choices] of Object.entries(Engine.options)) assert.ok(choices.includes(t.fields[key]),t.name+' '+key);
    const result=Engine.compose(t.fields);
    assert.ok(result.text.includes(t.fields.task));
    assert.ok(result.text.includes(t.fields.constraints));
    assert.doesNotMatch(result.text,/undefined|\[object Object\]/);
    outputs.add(result.text);
  }
  assert.equal(outputs.size,12);
});
test('matches the reference example and provides two labeled demo texts',()=>{
  const example=Engine.compose(Templates.bank[0].fields).text;
  assert.match(example,/computer science tutor/);
  assert.match(example,/three real-world examples/);
  assert.match(Templates.sampleB,/1\. Email/);
  assert.ok(Engine.wordCount(Templates.sampleB)>Engine.wordCount(Templates.sampleA));
});
test('text statistics handle whitespace and non-BMP characters',()=>{
  assert.deepEqual(Engine.stats(''),{words:0,characters:0,paragraphs:0});
  assert.deepEqual(Engine.stats('A\n\nB 😊'),{words:3,characters:6,paragraphs:2});
  assert.equal(Engine.stats('  ఒకటి రెండు  ').words,2);
});
test('review follow-up targets only the open criteria and user notes',()=>{
  const prompt=Engine.followUp([true,false,true,false,true],'Give a real application.');
  assert.match(prompt,/Recheck the claims/);
  assert.match(prompt,/missing requirements/);
  assert.doesNotMatch(prompt,/Simplify the wording|original task directly/);
  assert.match(prompt,/Give a real application/);
  assert.equal(Engine.followUp([true,true,true,true,true],''),'');
});

test('conflict checks flag JSON-only instructions with incompatible formatting', () => {
  for (const task of ['Return only JSON.', 'Return valid JSON only.', 'Return only a JSON array.']) {
    assert.ok(Engine.conflicts({task,format:'Table'}).some(w=>w.includes('JSON only')));
    assert.ok(!Engine.conflicts({task,format:'JSON'}).some(w=>w.includes('JSON only')));
    assert.ok(!Engine.conflicts({task,format:'Auto'}).some(w=>w.includes('JSON only')));
  }
  assert.ok(Engine.conflicts({task:'Return results', constraints:'Return only valid JSON.',format:'Bullet points'}).some(w=>w.includes('JSON only')));
  assert.ok(!Engine.conflicts({task:'Explain the JSON format.',format:'Study notes'}).some(w=>w.includes('JSON only')));
});
