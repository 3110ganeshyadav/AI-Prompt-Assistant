/* Node 18+. No model downloads. Exercise routing using local test doubles. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=fs.existsSync(path.join(__dirname,'../dist/engine.js'))?'../dist':'..';
global.Engine=require(root+'/engine.js');
global.Templates=require(root+'/templates.js');
const Answers=require(root+'/answers.js');
const Offline=require(root+'/offline.js');

test('model choice prefers a ready model, respects selection and avoids unapproved downloads',()=>{
  const none={models:[],native:'downloadable',mini:false};
  assert.equal(Answers.autoProvider(none),null);
  assert.deepEqual(Answers.autoProvider({...none,cached:true}),{kind:'mini'});
  assert.deepEqual(Answers.autoProvider({...none,native:'available'}),{kind:'native'});
  assert.deepEqual(Answers.autoProvider({...none,models:['A','B']}),{kind:'ollama',model:'A'});
  assert.deepEqual(Answers.autoProvider({...none,models:['A'],mini:true},{kind:'mini'}),{kind:'mini'});
});
test('browser receives the exact rendered prompt and releases the session',async()=>{
  const value=Engine.compose(Templates.bank[1].fields).text;
  let received='',closed=false;
  global.LanguageModel={create:async()=>({prompt:async p=>{received=p;return 'Test result'},destroy:()=>{closed=true}})};
  try{
    const output=await Answers.run({kind:'native'},value,new AbortController().signal);
    assert.equal(output.prompt,value);
    assert.equal(received,value);
    assert.equal(output.text,'Test result');
    assert.equal(closed,true);
  }finally{delete global.LanguageModel}
});
test('Ollama posts the entire selected prompt only to the local application',async()=>{
  const value='Explain inheritance in Java.\nInclude తెలుగు.';
  const old=global.fetch;
  let call;
  global.LOCAL_PROMPT_SERVER=true;
  global.location={hostname:'127.0.0.1'};
  global.fetch=async(url,opt)=>{call={url,payload:JSON.parse(opt.body)};return {ok:true,json:async()=>({response:'Model reply'})}};
  try{
    const output=await Answers.run({kind:'ollama',model:'local:1'},value,new AbortController().signal);
    assert.equal(output.text,'Model reply');
    assert.deepEqual(call,{url:'/api/generate',payload:{prompt:value,model:'local:1'}});
  }finally{global.fetch=old;delete global.LOCAL_PROMPT_SERVER;delete global.location}
});
test('hosted edition does not send prompts to an arbitrary local Ollama service', async()=>{
  await assert.rejects(Answers.run({kind:'ollama',model:'local:1'},'Example',new AbortController().signal),/launcher/);
});
test('empty output and cancellation are handled explicitly',async()=>{
  const c=new AbortController();
  await assert.rejects(Answers.run({kind:'native'},'   ',c.signal),/prompt first/);
  global.LanguageModel={create:async()=>({prompt:async()=>''})};
  try{
    await assert.rejects(Answers.run({kind:'native'},'Go',c.signal),/no text/);
    c.abort();
    await assert.rejects(Answers.run({kind:'native'},'Go',c.signal),{name:'AbortError'});
  }finally{delete global.LanguageModel}
});
test('web worker sends an intact prompt and yields streamed text',async()=>{
  let input,closed=false;
  global.Worker=class {
    terminate(){closed=true;}
    postMessage(data){
      input=data;
      queueMicrotask(()=>{
        this.onmessage({data:{kind:'ready'}});
        this.onmessage({data:{kind:'text',value:'Partial'}});
        this.onmessage({data:{kind:'done',value:'Final reply'}});
      });
    }
  };
  try{
    const chunks=[];
    const prompt=Engine.compose({task:'Define a queue'}).text;
    const answer=await Answers.run({kind:'mini'},prompt,new AbortController().signal,()=>{},s=>chunks.push(s));
    assert.equal(input.prompt,prompt);
    assert.equal(answer.text,'Final reply');
    assert.deepEqual(chunks,['Partial']);
    assert.equal((await Answers.inspect()).mini,true);
    Answers.destroyMini();
    assert.ok(closed);
  }finally{delete global.Worker}
});
test('stop interrupts a long worker job and drops the stale model',async()=>{
  let terminated=false;
  global.Worker=class {terminate(){terminated=true}postMessage(){}};
  try{
    const c=new AbortController();
    const pending=Answers.run({kind:'mini'},'Some prompt',c.signal);
    c.abort();
    await assert.rejects(pending,{name:'AbortError'});
    assert.equal(terminated,true);
    assert.equal((await Answers.inspect()).mini,false);
  }finally{delete global.Worker}
});
test('all twelve starter templates have a labeled offline result',()=>{
  for(const t of Templates.bank){
    const result={...Engine.compose(t.fields),form:t.fields};
    const answer=Offline.answer(result.text,result);
    assert.ok(answer?.text?.length>30,t.name);
    assert.ok(['example','extract'].includes(answer.kind));
    assert.equal(answer.prompt,result.text);
  }
});
test('modified prompts never receive unrelated prewritten replies',()=>{
  const f={...Templates.bank[0].fields,task:'Explain operating systems'};
  const r={...Engine.compose(f),form:f};
  assert.equal(Offline.answer(r.text,r),null);
  assert.equal(Offline.answer(f.task,r),null);
  assert.equal(Offline.answer('Another prompt',r),null);
});
test('extractive summary depends on the learner’s passage and requested count',()=>{
  const f={...Templates.bank[3].fields,context:'Bees collect pollen. Pollen helps plants reproduce. Bees also make honey. Honey is stored in a hive.'};
  const r={...Engine.compose(f),form:f};
  const result=Offline.answer(r.text,r);
  assert.equal(result.kind,'extract');
  assert.equal(result.text.split('\n').length,2);
  for(const line of result.text.split('\n'))assert.ok(f.context.includes(line.slice(2)));
  assert.equal(Offline.extract('A single sentence.','Pick three points','Auto'),'');
});
test('common Roman Telugu study questions are normalized without changing original input',()=>{
  const f={task:'Java lo inheritance ante enti?'};
  const result=Engine.compose(f);
  assert.equal(result.intent,'Explain');
  assert.match(result.text,/Task: Explain inheritance in Java\./);
  assert.equal(f.task,'Java lo inheritance ante enti?');
  assert.match(Engine.compose({task:'OS lo deadlock gurinchi cheppu'}).text,/deadlock in operating systems/);
  assert.equal(Engine.compose({...f,type:'Write code'}).intent,'Write code');
  assert.match(Engine.compose({task:'Java lo inheritance ante enti? 10 marks ki ivvu'}).text,/10-mark exam/);
});
test('contradictory language, format and word limits are flagged',()=>{
  assert.equal(Engine.conflicts({task:'Explain in 50 words',constraints:'Write at least 300 words.'}).length,1);
  assert.equal(Engine.conflicts({task:'Answer in English only',language:'Telugu'}).length,1);
  assert.equal(Engine.conflicts({task:'Write in one paragraph',format:'Table'}).length,1);
  assert.deepEqual(Engine.conflicts({task:'Write at least 50 words',length:'Under 100 words'}),[]);
});
