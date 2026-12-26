/* AI Prompt Assistant. Uses classic scripts to run from a folder or a static host. */
(() => {
  'use strict';
  const $ = id=>document.getElementById(id);
  const esc = text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const main=$('main'), modal=$('modal');
  const pages={
    builder:['Prompt Builder','pen','Turn your ideas into clear, structured AI prompts.'],
    improve:['Improve Prompt','wand','Refine an existing prompt and compare both versions.'],
    templates:['Prompt Templates','grid','Choose a starting point, then adapt the details to your task.'],
    review:['Response Review','review','Check an answer or compare two responses side by side.'],
    saved:['Saved Prompts','save','Reopen a prompt to reuse it or change its details.'],
    history:['History','history','Your last 60 distinct prompts from this browser.']
  };
  const improvements={clarity:'Improve clarity',examples:'Ask for an example',verify:'Check accuracy',concise:'Make it concise',steps:'Break into steps'};
  const storageKey='csp.promptAssistant.v1';
  let local=true;
  const record = item=>item && typeof item.id==='string' && typeof item.text==='string' && item.form && typeof item.form.task==='string' && ['builder','improve'].includes(item.mode) && Array.isArray(item.changes);
  function readStorage(){
    try{
      const x=JSON.parse(localStorage.getItem(storageKey)||'{}');
      return {saved:(x.saved||[]).filter(record),history:(x.history||[]).filter(record).slice(0,60),dark:x.dark===true,remember:x.remember!==false};
    }catch(e){ local=false;return {saved:[],history:[],dark:false,remember:true} }
  }
  const data=readStorage();
  function persist(){
    try{localStorage.setItem(storageKey,JSON.stringify(data));local=true;}
    catch(e){local=false;notify('Storage is unavailable. Changes will last for this tab only.',true);}
    $('storageNote')?.toggleAttribute('hidden',local);
  }
  const newDraft=(mode='builder')=>({form:Engine.defaults(),changes:mode==='improve'?['clarity','verify']:[],result:null,showOriginal:false,more:false});
  const blankAnswer=()=>({text:'',checks:[],notes:'',origin:''});
  const blankReview=()=>({prompt:'',answers:[blankAnswer(),blankAnswer()],compare:false});
  const drafts={builder:newDraft(),improve:newDraft('improve')};
  const pageFromAddress=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'builder';
  let page=pageFromAddress(), review=blankReview(), category='All', query='', timer;
  const draft=()=>drafts[page];
  const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
  const controls=(action,key,text,cls='btn',extra='')=>`<button type="button" class="${cls}" data-action="${action}" ${extra}>${key?icon(key,18):''}${esc(text)}</button>`;
  const mini=(action,key,title,extra='',filled=false)=>`<button type="button" class="iconBtn" data-action="${action}" aria-label="${esc(title)}" title="${esc(title)}" ${extra}>${icon(key,19,filled)}</button>`;
  const badge=(i,color='blue')=>`<span class="badge ${color}">${icon(i,21)}</span>`;
  const brand=`<a href="#builder" class="brand" aria-label="AI Prompt Assistant home"><img src="assets/mark.svg" width="40" height="40" alt="">Prompt Assistant</a>`;
  function notify(text,warning=false){
    clearTimeout(timer);
    const t=$('toast');
    t.innerHTML=icon(warning?'info':'check',18)+esc(text);
    t.hidden=false;
    timer=setTimeout(()=>{t.hidden=true},warning?5200:2700);
  }
  function wave(){
    let paths='';
    for(let n=0;n<26;n++) paths+=`<path d="M-10 ${74+n*3.5}C86 ${70+n*5} 115 ${216-n*3.7} 259 ${63-n*2.3}" stroke="currentColor" stroke-width=".9" opacity="${(1-n/44)*.48}"/>`;
    return `<svg class="wave" aria-hidden="true" viewBox="0 0 248 213" fill="none" preserveAspectRatio="none"><defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".07"/><stop offset="1" stop-color="currentColor" stop-opacity=".26"/></linearGradient></defs><path d="M0 74C88 74 120 216 248 74V213H0Z" fill="url(#wash)"/><path d="M0 166C119 140 120 47 248 30V213H0Z" fill="url(#wash)"/>${paths}<path fill="currentColor" d="M88 37Q89 46 97 47Q89 48 88 57Q87 48 79 47Q87 46 88 37M125 21Q126 26 130 27Q126 28 125 33Q124 28 120 27Q124 26 125 21M173 60Q174 66 180 67Q174 68 173 74Q172 68 166 67Q172 66 173 60"/></svg>`;
  }
  function renderRail(){
    const nav=key=>`<a class="navItem" href="#${key}" ${page===key?'aria-current="page"':''}>${icon(pages[key][1],20)}${pages[key][0]}${key==='saved'&&data.saved.length?`<span class="count">${data.saved.length}</span>`:''}</a>`;
    document.documentElement.dataset.theme=data.dark?'dark':'light';
    $('mobileBar').innerHTML=mini('nav','menu','Open menu','aria-controls="rail" aria-expanded="false"')+brand+mini('theme',data.dark?'sun':'moon','Switch theme');
    $('rail').innerHTML=`<div class="railBrand">${brand}${mini('closeNav','close','Close menu')}</div>
    <nav aria-label="Workspace">
      <p class="overline">Workspace</p>${['builder','improve','templates','review'].map(nav).join('')}
      <p class="overline">Library</p>${nav('saved')}${nav('history')}
    </nav>
    <div class="railBottom">
      ${controls('help','help','Help & guide','navItem')}
      ${controls('settings','settings','Settings','navItem')}
    </div>${wave()}`;
  }
  function closeNav(){
    document.body.classList.remove('open');
    $('shade').hidden=true;
    $('mobileBar').querySelector('[data-action="nav"]')?.setAttribute('aria-expanded','false');
    main.inert=false;
    $('mobileBar').inert=false;
    $('rail').inert=matchMedia('(max-width: 900px)').matches;
  }
  function go(key,keep=false){
    if(!Object.hasOwn(pages,key))key='builder';
    if(location.hash!=='#'+key)history.pushState(null,'','#'+key);
    if(key!==page){category='All';query='';}
    page=key;render();
    if(!keep){window.scrollTo(0,0);main.focus({preventScroll:true});}
  }
  function render(){
    cancelAnswer();
    renderRail();closeNav();
    const [title,,sub]=pages[page];
    document.title=title+' · AI Prompt Assistant';
    const example=!!draft()||page==='review';
    main.innerHTML=`<div class="wrap">
      <div class="pageHead">
        <div><h1>${title}</h1><p>${sub}</p></div>
        <div class="tools">
          ${example?controls('example','dice','Try example','btn try'):controls('new','plus','New prompt','btn')}
          ${mini('theme',data.dark?'sun':'moon',data.dark?'Light mode':'Dark mode')}
        </div>
      </div>
      <p class="notice" id="storageNote" ${local?'hidden':''}>Device storage is unavailable. Copy or download anything you want to keep.</p>
      <section id="view" aria-label="${title}"></section>
    </div>`;
    if(draft()) renderWorkspace();
    else if(page==='review') renderReview();
    else renderCollection();
  }
  function selectCaption(value){
    const short={'General audience':'Everyone','Clear & simple':'Simple','Computer science tutor':'CS tutor','Software developer':'Developer'};
    if(!Object.hasOwn(short,value))return esc(value);
    return '<span class="wideValue">'+esc(value)+'</span><span class="shortValue">'+esc(short[value])+'</span>';
  }
  function select(key,label,symbol=''){
    const f=draft().form;
    const custom=Engine.options[key].includes('Custom');
    return `<div class="field"><label for="f-${key}">${label}</label>
      <div class="selectWrap nativeSelect ${symbol?'hasSymbol':''}">${symbol?icon(symbol,17):''}
        <span class="caption" aria-hidden="true">${selectCaption(f[key])}</span><select name="${key}" id="f-${key}">${Engine.options[key].map(o=>`<option ${f[key]===o?'selected':''}>${esc(o)}</option>`).join('')}</select>${icon('chevron',16)}
      </div>
      ${custom?`<input type="text" id="custom-${key}" name="${key}Custom" value="${esc(f[key+'Custom'])}" aria-label="Custom ${label}" maxlength="100" placeholder="Enter ${label.toLowerCase()}" ${f[key]==='Custom'?'required':'hidden'}>`:''}
    </div>`;
  }
  function renderWorkspace(){
    cancelAnswer();
    const d=draft(),f=d.form,improve=page==='improve';
    const baseFields=Engine.defaults();
    const activeCount=()=>['type','length','language','constraints',...(improve?['role','format','tone','audience']:[])].filter(k=>f[k]!==baseFields[k]).length;
    const opts=`<div class="fieldGrid">${select('role','Role','user')}${select('audience','Audience','users')}${select('tone','Tone','bubble')}${select('format','Output format','list')}</div>`;
    $('view').innerHTML=`<div class="workspace">
      <form id="promptForm" class="panel editPanel">
        <div class="row panelHead"><h2>${badge(improve?'wand':'sliders')}${improve?'Original prompt':'Prompt details'}</h2>
          ${controls('reset','reset','Reset','textBtn muted')}
        </div>
        <div class="field">
          <label for="task">${improve?'Prompt to improve':'What do you want the AI to do?'} <span class="required">*</span></label>
          <div class="counted"><textarea name="task" id="task" required maxlength="4000" aria-describedby="taskCount" placeholder="${improve?'Paste a prompt here, or start with a topic like machine learning…':'e.g. Explain how machine learning works with real-world examples…'}">${esc(f.task)}</textarea>
          <span id="taskCount">${f.task.length.toLocaleString('en-US')} / 4,000</span></div>
        </div>
        ${improve?`<fieldset><legend>What should change?</legend><div class="choices">${Object.entries(improvements).map(([k,v])=>`<label class="choice"><input type="checkbox" name="changes" value="${k}" ${d.changes.includes(k)?'checked':''}>${v}</label>`).join('')}</div></fieldset>`:opts}
        <div class="field">
          <label for="context">${improve?'Extra context':'Context'} <span class="optional">(optional)</span></label>
          <textarea id="context" name="context" maxlength="8000" placeholder="Add background information or paste source material…">${esc(f.context)}</textarea>
        </div>
        <details id="more" ${d.more?'open':''}>
          <summary>${icon('plus',17)}${improve?'Customize prompt details':'More options'}<span id="moreInfo">${activeCount()?activeCount()+' set':improve?'Role, audience & format':'Language, length & constraints'}</span>${icon('chevron',16)}</summary>
          ${improve?opts:''}
          <div class="fieldGrid">${select('type','Task type')}${select('length','Response length')}${select('language','Language')}</div>
          <div class="field"><label for="constraints">Constraints <span class="optional">(optional)</span></label>
          <textarea name="constraints" id="constraints" maxlength="2000" placeholder="e.g. Include three examples and avoid formulas.">${esc(f.constraints)}</textarea></div>
        </details>
        <button class="btn primary build" type="submit">${icon(improve?'wand':'spark',21)}${improve?'Improve prompt':'Generate prompt'}</button>
      </form>
      <section class="panel outputPanel" aria-label="Prompt preview" id="output" tabindex="-1"></section>
    </div>
    ${improve?'':`<section class="quick"><div class="row"><h2>Quick templates</h2>${controls('all','grid','View all','textBtn')}</div><div class="tiles">${Templates.bank.slice(0,4).map((t,i)=>tile(t,i,true)).join('')}</div></section>`}`;
    $('more').ontoggle=e=>{d.more=e.currentTarget.open;};
    $('promptForm').addEventListener('input',e=>{
      const el=e.target,key=el.name;
      if(key==='changes')d.changes=[...$('promptForm').querySelectorAll('[name=changes]:checked')].map(c=>c.value);
      else f[key]=el.value;
      if(key==='task'){
        $('taskCount').textContent=f.task.length.toLocaleString('en-US')+' / 4,000';
        el.setCustomValidity('');
      }
      $('moreInfo').textContent=activeCount()?activeCount()+' set':improve?'Role, audience & format':'Language, length & constraints';
      if(el.tagName==='SELECT')el.previousElementSibling.innerHTML=selectCaption(el.value);
      const custom=$('custom-'+key);
      if(custom){custom.hidden=f[key]!=='Custom';custom.required=!custom.hidden;}
      if(d.result){resetAnswers(d);d.result=null;d.showOriginal=false;renderOutput();}
    });
    $('promptForm').addEventListener('invalid',e=>{
      if(e.target.closest('details')) $('more').open=true;
    },true);
    $('promptForm').addEventListener('submit',event=>{event.preventDefault();build()});
    renderOutput();
  }
function build(){
    const d=draft();
    if(!d.form.task.trim()){
      $('task').setCustomValidity('Please enter a task or prompt.');$('task').reportValidity();return;
    }
    try{
      const result=Engine.compose(d.form,d.changes,page==='improve');
      resetAnswers(d);
      d.result={...result,id:uid(),mode:page,form:{...d.form},changes:[...d.changes],date:Date.now()};
      d.showOriginal=false;
      if(data.remember){
        data.history=[d.result,...data.history.filter(r=>r.text!==result.text)].slice(0,60);
        persist();
      }
      renderOutput();
      $('output').focus({preventScroll:true});
      if(matchMedia('(max-width: 740px)').matches || $('output').getBoundingClientRect().top<0) $('output').scrollIntoView({block:'start',behavior:'smooth'});
      notify(page==='improve'?'Improved prompt ready':'Prompt generated');
    }catch(err){notify(err.message,true);}
  }
  const isSaved=r=>data.saved.some(s=>s.text===r.text);
  function highlight(current){
    return esc(current).replace(/^(Task|Context|Instructions|Output):/gm,'<strong>$1:</strong>');
  }
  function renderOutput(){
    const d=draft(),r=d.result, imp=page==='improve';
    if(r&&d.isAnswer){renderAnswer(d);return;}
    const current=r && (d.showOriginal?r.form.task:r.text);
    const saved=r&&isSaved(r);
    const words=r?Engine.wordCount(current):0;
    const warnings=r&&!d.showOriginal?Engine.conflicts(r.form):[];
    $('output').classList.toggle('empty',!r);
    $('output').innerHTML=`<div class="row panelHead">
       <h2>${badge('spark','periwinkle')}${imp?'Improved prompt':'Generated prompt'}</h2>
       <div class="tools">${mini('favorite','save',saved?'Remove from saved':d.showOriginal?'Save both versions':'Save prompt',r?`aria-pressed="${saved}"`:'disabled',saved)}
         ${mini('download','download','Download prompt',r?'':'disabled')}</div>
       </div>
       ${r?`<div class="tabs" aria-label="Prompt version">
          ${controls('refined',null,imp?'Improved':'Generated','tab',`aria-pressed="${!d.showOriginal}"`)}
          ${controls('original',null,'Original','tab',`aria-pressed="${d.showOriginal}"`)}
         </div>
         ${warnings.length?`<p class="answerHint" role="alert"><b>Check instructions.</b> ${esc(warnings.join(' '))}</p>`:''}
         <div class="resultScroll" tabindex="0"><div class="responseText">${d.showOriginal?esc(current):highlight(current)}</div></div>
         <div class="outputMeta"><span>${words} ${words===1?'word':'words'}</span><span>${esc(r.intent)}</span></div>
         <div class="actions resultActions">
           ${controls('copy','copy','Copy prompt','btn')}
           ${controls('run','spark',currentAnswer()?'Regenerate':'Generate answer','btn primary')}
         </div>
         <div class="row answerLinks">
           ${currentAnswer()?controls('showAnswer','bubble','View answer','textBtn'):'<span class="smallNote">Runs on this device</span>'}
           ${controls('options','sliders','Answer options','textBtn')}
         </div>`:
        `<div class="blankCanvas">
          <div class="emptyArt">
            <img src="assets/plane.svg" width="243" height="141" alt="">
            <h3>Your prompt will appear here</h3>
            <p>${imp?'Paste a prompt and choose what you want to improve.':'Fill in the details and click <strong>Generate prompt</strong> to get started.'}</p>
          </div>
        </div>
        <div class="emptyFooter row"><span>0 words</span>${controls('copy','copy','Copy prompt','btn','disabled')}</div>`}`;
  }
  const shown=()=>draft().showOriginal?draft().result.form.task:draft().result.text;
  function favorite(item){
    if(isSaved(item)){
      data.saved=data.saved.filter(s=>s.text!==item.text);notify('Removed from saved prompts');
    }else{
      data.saved.unshift({...item,savedAt:Date.now()});notify('Prompt saved');
    }
    persist();renderRail();closeNav();
    if(draft())renderOutput();else renderItems();
  }
  function tile(t,i,quick=false){
    return `<button class="tile ${quick?'compact':''}" data-action="template" data-index="${i}">${badge(t.icon,t.color)}
         <span><b>${esc(t.name)}</b><small>${esc(quick?t.category:t.description)}</small></span>
       </button>`;
  }
  function renderCollection(){
    const templates=page==='templates';
    $('view').innerHTML=`<div class="collectionBar"><label class="search">${icon('search')}<input id="search" type="search" placeholder="Search ${pages[page][0].toLowerCase()}…" aria-label="Search" value="${esc(query)}"></label>
    ${page==='history'&&data.history.length?controls('clearHistory','trash','Clear history','textBtn muted'):''}</div>
    ${templates?`<div class="filters">${['All',...new Set(Templates.bank.map(t=>t.category))].map(c=>controls('category',null,c,'chip',`data-cat="${c}" aria-pressed="${category===c}"`)).join('')}</div>`:''}
    ${page==='history'&&!data.remember?'<div class="notice">New history is paused. You can enable it in Settings.</div>':''}
    <div id="collection" aria-live="polite" class="${templates?'templateGrid':'records'}"></div>`;
    $('search').oninput=e=>{query=e.target.value;renderItems();};
    renderItems();
  }
  function renderItems(){
    const matches=s=>s.toLowerCase().includes(query.trim().toLowerCase());
    let content='';
    if(page==='templates'){
      Templates.bank.forEach((t,i)=>{
        if((category==='All'||category===t.category)&&matches([t.name,t.description,t.category,t.fields.task].join(' ')))content+=tile(t,i);
      });
    }else{
      data[page].forEach((item,i)=>{
        if(!matches(item.text+' '+item.form.task))return;
        const id=`data-index="${i}"`,saved=isSaved(item);
        const date=new Date((page==='saved'?item.savedAt:item.date)||Date.now()).toLocaleString(undefined,{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
        content+=`<article class="record panel"><button class="openRecord" data-action="restore" ${id}>${badge(pages[item.mode][1])}
          <span><b>${esc(item.form.task.slice(0,160))}</b><small>${esc(pages[item.mode][0])} · ${esc(date)}</small></span></button>
          <div class="tools">${mini('copyRecord','copy','Copy prompt',id)}${mini('saveRecord','save',saved?'Remove from saved':'Save prompt',id+` aria-pressed="${saved}"`,saved)}
          ${page==='history'?mini('deleteRecord','trash','Delete from history',id):''}</div></article>`;
      });
    }
    const nothing=query.trim()||page==='templates';
    $('collection').innerHTML=content||`<div class="panel zero">${badge(nothing?'search':pages[page][1])}
      <h2>${nothing?'No matches':page==='saved'?'No saved prompts yet':'Your history is empty'}</h2>
      <p>${nothing?'Try another search or remove a filter.':page==='saved'?'Select the bookmark on a generated prompt to find it here.':'Prompts you generate will appear here when history is enabled.'}</p>
      ${nothing?controls('clearQuery',null,'Clear filters'):controls('builder','pen','Open builder')}</div>`;
  }
  function applyTemplate(i){
    const t=Templates.bank[i];
    drafts.builder={...newDraft(),form:{...t.fields}};
    go('builder');
    $('task').focus({preventScroll:true});
    notify(t.name+' template loaded. Edit any field.');
  }
  function restore(i){
    const item=data[page][i];
    drafts[item.mode]={form:{...item.form},changes:[...item.changes],result:item,showOriginal:false,more:false};
    go(item.mode);
    notify('Prompt reopened');
  }
function renderReview(){
    const used=review.compare?2:1;
    $('view').innerHTML=`<div class="panel reviewTop">
        <div class="row">
          <h2>${badge('review')}Review responses</h2>
          <div class="tools">${controls('resetReview','reset','Reset','textBtn muted')}${mini('exportReview','download','Download review')}</div>
        </div>
        <div class="field"><label for="reviewPrompt">Reference prompt <span class="optional">(optional)</span></label>
        <textarea id="reviewPrompt" maxlength="24000" placeholder="Paste the prompt that produced the answer…">${esc(review.prompt)}</textarea></div>
        <div class="row reviewSelector">
          <label class="toggle"><input type="checkbox" id="compare" ${review.compare?'checked':''}>Compare two responses</label>
          <span class="smallNote">Check important facts against a trusted source.</span>
        </div>
      </div>
      <div class="reviewGrid ${review.compare?'double':''}">${review.answers.slice(0,used).map((a,i)=>`
        <section class="panel answer">
          <div class="row"><h2><label for="answer${i}">Response${review.compare?' '+(i?'B':'A'):''}</label></h2>
          <div class="tools">${mini('copyAnswer','copy','Copy response',`data-index="${i}"`)}${mini('downloadAnswer','download','Download response',`data-index="${i}"`)}</div></div>
          <span id="origin${i}" class="source" ${!a.origin?'hidden':''}>${esc(a.origin)}</span>
          <textarea id="answer${i}" placeholder="Paste an AI response here…" rows="8" maxlength="60000">${esc(a.text)}</textarea>
          <p id="stats${i}" class="answerStats"></p>
          <div class="row"><h3>Review checklist</h3><b class="progress" id="score${i}"></b></div>
          <fieldset id="checks${i}"><legend class="sr">Mark each verified item</legend>${Engine.reviews.map(([short,label],k)=>`
            <label class="check"><input type="checkbox" data-check="${k}" ${a.checks[k]?'checked':''}><span><b>${short}</b> ${label}</span></label>`).join('')}</fieldset>
          <div class="field"><label for="notes${i}">Review notes <span class="optional">(optional)</span></label>
            <textarea id="notes${i}" rows="2" maxlength="3000" placeholder="e.g. Add a practical example about email spam.">${esc(a.notes)}</textarea>
          </div>
          ${controls('follow','wand','Create follow-up','btn primary',`data-index="${i}" id="follow${i}"`)}
        </section>`).join('')}</div>`;
    $('compare').onchange=e=>{review.compare=e.target.checked;renderReview()};
    $('reviewPrompt').oninput=e=>{
      review.prompt=e.target.value;
      review.answers.forEach((a,i)=>{a.checks=[];if(i<used){$('checks'+i).querySelectorAll('input').forEach(c=>c.checked=false);updateReview(i)}});
    };
    for(let i=0;i<used;i++){
      const a=review.answers[i];
      $('answer'+i).oninput=e=>{
        a.text=e.target.value;a.checks=[];a.origin='';
        $('origin'+i).hidden=true;
        $('checks'+i).querySelectorAll('input').forEach(c=>c.checked=false);
        updateReview(i);
      };
      $('notes'+i).oninput=e=>{a.notes=e.target.value;updateReview(i);};
      $('checks'+i).onchange=e=>{a.checks[e.target.dataset.check]=e.target.checked;updateReview(i)};
      updateReview(i);
    }
  }
  function updateReview(i){
    const a=review.answers[i],s=Engine.stats(a.text),valid=!!a.text.trim();
    $('stats'+i).textContent=`${s.words} ${s.words===1?'word':'words'}   ·   ${s.characters.toLocaleString()} ${s.characters===1?'character':'characters'}   ·   ${s.paragraphs} ${s.paragraphs===1?'paragraph':'paragraphs'}`;
    $('score'+i).textContent=a.checks.filter(Boolean).length+' / 5 checked';
    $('checks'+i).disabled=!valid;
    $('follow'+i).disabled=!valid||!Engine.followUp(a.checks,a.notes);
    $('answer'+i).closest('section').querySelectorAll('.iconBtn').forEach(b=>b.disabled=!valid);
    document.querySelector('[data-action="exportReview"]').disabled=!review.answers.slice(0,review.compare?2:1).some(r=>r.text.trim());
  }
  function exportReview(){
    let parts=['Response review',review.prompt];
    review.answers.slice(0,review.compare?2:1).forEach((a,i)=>{
      if(!a.text.trim())return;
      parts.push('Response '+(i?'B':'A')+(a.origin?' ('+a.origin+')':''),a.text,
        Engine.reviews.map(([name],k)=>(a.checks[k]?'[x] ':'[ ] ')+name).join('\n'));
      if(a.notes)parts.push(a.notes);
      const follow=Engine.followUp(a.checks,a.notes);
      if(follow)parts.push('Follow-up prompt',follow);
    });
    download(parts.filter(Boolean).join('\n\n'),'response-review');
  }
  let pending=null;
  function dialog(title,body){
    modal.innerHTML=`<div class="row modalTop"><h2 id="modalTitle">${esc(title)}</h2>${mini('dismiss','close','Close')}</div>${body}`;
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
  }
  function confirmAction(question,note,callback,label='Continue'){
    pending=callback;
    dialog(question,`<p>${esc(note)}</p><div class="actions end">${controls('dismiss',null,'Cancel')}${controls('confirm',null,label,'btn primary')}</div>`);
  }
  function ifDraft(key,cb){
    const d=drafts[key];
    if((d.form.task.trim()||d.form.context.trim()||d.form.constraints.trim())&&!d.result)
      confirmAction('Replace your draft?','This will replace the current unsaved fields.',cb,'Replace');
    else cb();
  }
  function ifReview(cb){
    if(review.prompt.trim()||review.answers.some(a=>a.text.trim()||a.notes.trim()))
      confirmAction('Replace this review?','The current responses, notes and checklist will be cleared. Download your review first if you want to keep it.',cb,'Replace');
    else cb();
  }
  function newReview(prompt,a='',origin='',b='',originB=''){
    ifReview(()=>{
      review=blankReview();
      review.prompt=prompt;
      review.answers[0]={...blankAnswer(),text:a,origin};
      if(b){review.compare=true;review.answers[1]={...blankAnswer(),text:b,origin:originB};}
      go('review');
      if(!a)$('answer0').focus({preventScroll:true});
    });
  }
  function reviewExample(){
    newReview(Engine.compose(Templates.bank[0].fields).text,Templates.sampleA,'Sample answer · basic prompt',Templates.sampleB,'Sample answer · refined prompt');
  }
  function followUp(i){
    const a=review.answers[i],prompt=Engine.followUp(a.checks,a.notes);
    dialog('Follow-up prompt',`<p>Paste this into the same conversation. It asks for changes based on the unchecked items and your notes.</p>
      <textarea id="followText" rows="9" aria-label="Follow-up prompt">${esc(prompt)}</textarea>
      <div class="actions">${controls('copyFollow','copy','Copy follow-up','btn primary')}${controls('downloadFollow','download','Download')}</div>`);
  }
  function download(value,name='ai-prompt'){
    if(!value.trim())return notify('There is no text to download.',true);
    const url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download=name+'.txt';document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),4000);
  }
  async function copy(value){
    if(!value.trim()){notify('Enter some text first.',true);return false;}
    try{await navigator.clipboard.writeText(value);}
    catch{
      const temp=document.createElement('textarea');
      temp.value=value;temp.className='clip';
      (modal.open?modal:document.body).append(temp);
      temp.select();let ok=false;
      try{ok=document.execCommand('copy');}catch{}
      temp.remove();
      if(!ok){
        dialog('Copy text',`<p>Select the text and copy it using your device’s copy command.</p><textarea id="manualCopy" rows="10" readonly aria-label="Text to copy">${esc(value)}</textarea>`);
        $('manualCopy').select();return false;
      }
    }
    if(modal.open){
      let done=$('copied');
      if(!done){done=document.createElement('p');done.id='copied';done.role='status';modal.append(done);}
      done.textContent='Copied to clipboard.';
    }else notify('Copied to clipboard');
    return true;
  }
// Render and run the exact text of the selected tab. Answers are kept in
  // memory only and never added to the prompt history or saved bookmarks.
  let job=null,preferred=null;
  const version=d=>d.showOriginal?'original':'generated';
  const promptLabel=d=>d.showOriginal?'Original':d.result?.mode==='improve'?'Improved':'Generated';
  function currentAnswer(d=draft()){
    if(!d?.result)return null;
    const a=d.answers?.[version(d)];
    return a?.prompt===(d.showOriginal?d.result.form.task:d.result.text)?a:null;
  }
  function cancelAnswer(show=false){
    const previous=job;
    if(!previous)return;
    job=null;
    previous.controller.abort();
    if(previous.owner===draft()){
      previous.owner.isAnswer=!!currentAnswer();
      if(show){renderOutput();notify('Generation stopped');}
    }
  }
  function resetAnswers(d){
    cancelAnswer();
    d.answers={};d.isAnswer=false;d.issue='';
  }
  function answerChooser(equipment,inline=false){
    const html=[];
    const status=equipment.native;
    if(equipment.models.length){
      const opts=equipment.models.map(m=>`<option ${m===preferred?.model?'selected':''}>${esc(m)}</option>`).join('');
      html.push(`<div class="providerOption"><label for="ollamaSelect${inline?1:0}"><b>Local Ollama</b></label><div class="selectWrap"><select id="ollamaSelect${inline?1:0}">${opts}</select>${icon('chevron',16)}</div>${controls('ollamaAI','play','Generate with Ollama','btn wide')}</div>`);
    }else if(equipment.local){
      html.push(`<p class="smallNote">No Ollama model detected. Start Ollama and install a local text model, then retry.</p>`);
    }
    if(['available','downloadable','downloading'].includes(status)){
      const ready=status==='available';
      html.push(`<div class="providerOption"><b>Browser AI</b>${ready?'':'<p>Your browser may download several GB before the first answer.</p>'}
      ${controls('browserAI','spark',ready?'Use browser AI':'Download browser AI & run','btn wide')}</div>`);
    }
    if(equipment.canDownload){
      html.push(`<div class="providerOption"><b>Qwen2.5 · 0.5B</b>
        <p>${equipment.mini?'Ready on this device.':equipment.cached?'Saved model files found. The browser may need to load some missing files.':'About 550 MB per download. Your browser may reuse saved files. Download the model from Hugging Face and the runtime from jsDelivr. Use Wi-Fi and a device with enough memory.'}</p>
        <p class="smallNote">Runs on this device without an API key. Best for short English prompts.</p>
        ${controls('miniAI',equipment.mini||equipment.cached?'spark':'download',equipment.mini||equipment.cached?'Generate with Qwen':'Download & generate',inline?'btn primary wide':'btn wide')}</div>`);
    }else html.push('<p>Use a browser with WebAssembly and worker support, or use the Python edition with Ollama.</p>');
    return html.join('');
  }
  function responseOptions(){
    const d=draft(),r=d.result,hasDemo=r.text===Engine.compose(Templates.bank[0].fields).text;
    const local=Offline.answer(shown(),r);
    dialog('Answer options',`<p>Run the ${promptLabel(d).toLowerCase()} prompt here. A ready model will be used when you select Generate answer.</p>
      <div id="providers"><p class="smallNote">Checking this device…</p></div>
      ${local?controls('offline','book',local.kind==='extract'?'Extract key sentences':'View offline example','btn wide'):''}
      ${hasDemo?controls('demoReview','compare','Compare sample answers','btn wide'):''}
      <div class="divider"></div>
      <h3>Other ways to use this prompt</h3>
      <p class="smallNote">ChatGPT opens in a separate tab. Paste the text there yourself.</p>
      <div class="actions">${controls('copy','copy','Copy prompt')}<a class="btn" rel="noopener noreferrer" target="_blank" href="https://chatgpt.com/">${icon('bubble',18)}Open ChatGPT</a></div>
      <span role="status" id="copied" class="smallNote"></span>
      ${controls('paste','review','Paste a response for review','btn wide')}`);
    const host=$('providers');
    Answers.inspect().then(equipment=>{if(host.isConnected)host.innerHTML=answerChooser(equipment)});
  }
  function renderAnswer(d){
    const a=currentAnswer(d),working=job&&job.owner===d;
    const title=working?'Generating answer':d.issue?'Answer unavailable':a?a.kind==='example'?'Example answer':a.kind==='extract'?'Summary':'Generated answer':'Enable AI';
    const body=working?`<div class="generating">
        <span class="spin" aria-hidden="true"></span>
        <p role="status" id="statusText">${esc(job.message)}</p></div>
        <div class="resultScroll answerText" id="partialText">${esc(job.partial)}</div>
        ${controls('stopAnswer','stop','Stop generation','btn wide')}`
      :d.issue||!a?`<div class="resultScroll setupModel">
        ${d.issue?`<p class="notice" role="alert">${esc(d.issue)}</p>`:'<p>Choose a model to answer your own prompts here. Your prompt is ready and will run after setup.</p>'}
        <div id="inlineModels">${answerChooser(d.equipment||{models:[],canDownload:true},true)}</div>
        <p class="smallNote">For a no-download demo, open a template and keep its original details.</p>
      </div><div class="actions resultActions">${controls('answerBack','pen','View prompt')}${controls('options','sliders','More options')}</div>`:
      `<div class="answerInfo">
         <span class="answerSource">${icon(a.kind==='example'?'book':a.kind==='extract'?'file':'spark',16)}${esc(a.source)}</span>
         <span>${esc(promptLabel(d))} prompt</span>
       </div>
       ${a.kind==='example'?'<p class="answerHint">Prewritten for this template. <button type="button" data-action="options">Use an AI model</button> for a new answer.</p>':a.kind==='extract'?'<p class="answerHint">Key sentences selected locally from your text. <button type="button" data-action="options">Use AI</button> to rewrite them.</p>':''}
       <div class="resultScroll answerText" tabindex="0">${answerMarkup(a.text)}</div>
       <div class="outputMeta"><span>${Engine.wordCount(a.text)} ${Engine.wordCount(a.text)===1?'word':'words'}</span><span>${a.kind==='mini'?'Small models can make mistakes. Verify facts.':'Verify key facts before use.'}</span></div>
       <div class="actions resultActions">
        ${controls('copyLive','copy','Copy answer')}
        ${controls('reviewLive','review',d.answers?.original&&d.answers?.generated?'Compare answers':'Review answer','btn primary')}
       </div>
       <div class="row answerLinks">${controls('answerBack','pen','View prompt','textBtn')}${controls('options','sliders','Answer options','textBtn')}</div>`;
    $('output').classList.remove('empty');
    $('output').innerHTML=`<div class="row panelHead">
      <h2>${badge(working?'spark':a?'bubble':'spark','green')}${title}</h2>
      <div class="tools">${working?'':a&&!d.issue?
        (['example','extract'].includes(a.kind)?'':mini('run','reset','Regenerate answer'))+mini('saveLive','download','Download answer'):mini('answerBack','close','Back to prompt')}</div>
      </div>${body}`;
  }
  function answerMarkup(text){
    // Escape all model output. Support simple heading, bold and fenced-code styling.
    return text.split(/(\x60{3}[\s\S]*?\x60{3})/g).map((s,i)=>{
      if(i%2)return '<pre><code>'+esc(s.slice(3,-3).replace(/^[\w+#.-]*\r?\n/,''))+'</code></pre>';
      return esc(s).replace(/^#{1,4} (.+)$/gm,'<strong>$1</strong>').replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
    }).join('');
  }
  async function generate(provider=null){
    if(job)return;
    const d=draft();
    if(!d?.result)return;
    const prompt=shown(),key=version(d),ctl=new AbortController();
    const active={owner:d,controller:ctl,prompt,key,message:'Checking available models…',partial:''};
    const isCurrent=()=>job===active&&draft()===d&&version(d)===key&&d.result&&shown()===prompt;
    job=active;
    d.issue='';d.isAnswer=true;
    renderOutput();
    $('output').focus({preventScroll:true});
    if(matchMedia('(max-width: 740px)').matches||$('output').getBoundingClientRect().top<0)$('output').scrollIntoView({block:'start'});
    function update(text){
      active.message=text;
      if(isCurrent()&&$('statusText'))$('statusText').textContent=text;
    }
    function partial(text){
      active.partial=text;
      const body=$('partialText');
      if(!body||!isCurrent())return;
      const stick=body.scrollHeight-body.scrollTop-body.clientHeight<60;
      body.textContent=text;
      if(stick)body.scrollTop=body.scrollHeight;
    }
    const timeout=setTimeout(()=>{if(isCurrent())ctl.abort('timeout')},15*60*1000);
    try{
      let value;
      if(!provider){
        d.equipment=await Answers.inspect();
        if(!isCurrent())return;
        provider=Answers.autoProvider(d.equipment,preferred);
      }
      if(!provider||provider.kind==='offline'){
        value=Offline.answer(prompt,d.result);
        if(!value){d.issue='';return;}
      }else{
        update('Generating with '+Answers.sourceTitle(provider)+'…');
        value=await Answers.run(provider,prompt,ctl.signal,update,partial);
        if(!isCurrent())return;
        preferred=provider;
      }
      if(!isCurrent())return;
      d.answers??={};
      d.answers[key]=value;
    }catch(e){
      if(!isCurrent())return;
      const fallback=ctl.signal.aborted?'The request timed out. Try a shorter prompt.':
        provider?.kind==='native'?'Browser AI could not finish. Try a shorter English prompt or choose a different model.':e.message;
      d.issue=fallback||'Please try another model.';
      d.equipment=await Answers.inspect();
    }finally{
      clearTimeout(timeout);
      if(job===active){
        const valid=isCurrent();
        job=null;
        if(valid){renderOutput();$('output').focus({preventScroll:true});}
      }
    }
  }
  function openGeneratedReview(){
    const d=draft(),a=currentAnswer();
    const both=d.answers?.original&&d.answers?.generated;
    if(both)newReview(d.result.text,d.answers.original.text,'Original · '+d.answers.original.source,d.answers.generated.text,'Refined · '+d.answers.generated.source);
    else if(a)newReview(a.prompt,a.text,a.source);
  }
  function guide(){
    dialog('AI Prompt Assistant',`<p>A practical prompt engineering toolkit for building, refining and reviewing AI instructions.</p>
      <ol class="guide">
        <li><b>Start with a task.</b> Choose a template or try the machine learning example. Edit the role, audience, tone and format. Open More options to set limits or a language.</li>
        <li><b>Generate your prompt.</b> Local rules organize your instructions. Switch between Original and Generated. You can also paste an old prompt into Improve Prompt.</li>
        <li><b>Generate an answer.</b> Select Generate answer to run the visible prompt. A ready on-device model runs immediately. If none is ready, you can download Qwen, use a labeled template example or extract key sentences from supplied text.</li>
        <li><b>Compare both versions.</b> Generate one answer, select View prompt, switch versions and generate the other. Select Compare answers.</li>\n        <li><b>Review the answer.</b> Check its claims against sources you trust. Select only the criteria you verified. Create a follow-up to request changes in the same chat.</li>
      </ol><p class="smallNote">Use Ctrl + Enter or ⌘ + Enter to build a prompt. Avoid entering personal information or passwords.</p>
      ${controls('startDemo','dice','Try the example','btn primary')}`);
  }
  function settings(){
    dialog('Settings',`<label class="toggle"><input type="checkbox" id="dark" ${data.dark?'checked':''}>Dark mode</label>
      <label class="toggle"><input type="checkbox" id="remember" ${data.remember?'checked':''}>Keep prompt history</label>
      <p>The last 60 distinct prompts and any bookmarks are kept in this browser. Other people with access to the same browser profile may see them.</p>
      <p>Switching history off stops new entries. Your bookmarks and existing history stay available. Answers and reviews stay in this tab until you reset them or refresh or close the page. Model files may stay in your browser cache.</p>
      <div class="actions">${controls('clearHistory','trash','Clear history','btn',data.history.length?'':'disabled')}${controls('dismiss',null,'Done','btn primary')}</div>`);
    $('remember').onchange=e=>{data.remember=e.target.checked;persist();if(page==='history')renderCollection()};
    $('dark').onchange=e=>setTheme(e.target.checked);
  }
  function setTheme(dark){
    data.dark=dark;persist();renderRail();closeNav();
    const t=document.querySelector('.pageHead [data-action="theme"]');
    t.innerHTML=icon(dark?'sun':'moon');t.title=dark?'Light mode':'Dark mode';t.setAttribute('aria-label',t.title);
  }
  function example(){
    if(page==='review')return reviewExample();
    if(page==='improve'){
      ifDraft(page,()=>{
        drafts.improve=newDraft('improve');
        drafts.improve.form.task='Tell me about machine learning';
        drafts.improve.form.audience='Beginners';
        drafts.improve.changes=['clarity','examples','verify'];renderWorkspace();
      });
    }else ifDraft('builder',()=>applyTemplate(0));
  }
  function handle(action,el){
    const i=Number(el.dataset.index);
    switch(action){
      case 'nav':
        document.body.classList.add('open');$('shade').hidden=false;
        $('rail').inert=false;el.setAttribute('aria-expanded','true');
        $('rail').querySelector('[data-action="closeNav"]').focus();main.inert=true;$('mobileBar').inert=true;break;
      case 'closeNav':closeNav();$('mobileBar').querySelector('button').focus();break;
      case 'theme':setTheme(!data.dark);break;
      case 'help':guide();break;
      case 'settings':settings();break;
      case 'dismiss':modal.close();break;
      case 'confirm':{const fn=pending;pending=null;modal.close();fn?.();break;}
      case 'all':go('templates');break;
      case 'builder':go('builder');break;
      case 'new':ifDraft('builder',()=>{drafts.builder=newDraft();go('builder');$('task').focus()});break;
      case 'reset':drafts[page]=newDraft(page);renderWorkspace();$('task').focus();break;
      case 'startDemo':modal.close();ifDraft('builder',()=>applyTemplate(0));break;
      case 'example':example();break;
      case 'template':ifDraft('builder',()=>applyTemplate(i));break;
      case 'original':case 'refined':draft().issue='';draft().showOriginal=action==='original';renderOutput();break;
      case 'favorite':favorite(draft().result);break;
      case 'copy':copy(shown());break;
      case 'download':download(shown());break;
      case 'run':generate();break;
      case 'options':responseOptions();break;
      case 'stopAnswer':cancelAnswer(true);break;
      case 'answerBack':draft().isAnswer=false;draft().issue='';renderOutput();break;
      case 'showAnswer':draft().isAnswer=true;draft().issue='';renderOutput();break;
      case 'demoReview':modal.close();reviewExample();break;
      case 'paste':modal.close();newReview(shown());break;
      case 'browserAI':case 'ollamaAI':case 'miniAI':case 'offline':{
        const provider={kind:({browserAI:'native',ollamaAI:'ollama',miniAI:'mini',offline:'offline'})[action]};
        if(action==='ollamaAI')provider.model=el.closest('.providerOption').querySelector('select').value;
        if(modal.open)modal.close();
        generate(provider);
        break;
      }
      case 'reviewLive':openGeneratedReview();break;
      case 'copyLive':copy(currentAnswer().text);break;
      case 'saveLive':download(currentAnswer().text,'ai-response');break;
      case 'resetReview':ifReview(()=>{review=blankReview();renderReview()});break;
      case 'copyAnswer':copy(review.answers[i].text);break;
      case 'downloadAnswer':download(review.answers[i].text,'response-'+(i?'b':'a'));break;
      case 'follow':followUp(i);break;
      case 'exportReview':exportReview();break;
      case 'copyFollow':copy($('followText').value);break;
      case 'downloadFollow':download($('followText').value,'follow-up');break;
      case 'category':category=el.dataset.cat;renderCollection();break;
      case 'clearQuery':query='';category='All';renderCollection();break;
      case 'restore':{const mode=data[page][i].mode;ifDraft(mode,()=>restore(i));break;}
      case 'copyRecord':copy(data[page][i].text);break;
      case 'saveRecord':favorite(data[page][i]);break;
      case 'deleteRecord':data.history.splice(i,1);persist();renderCollection();notify('Removed from history');break;
      case 'clearHistory':confirmAction('Clear history?','All history entries on this device will be removed. Bookmarks will stay saved.',()=>{data.history=[];persist();if(page==='history')renderCollection();notify('History cleared')},'Clear history');break;
    }
  }
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href^="#"]');
    if(link&&link.hash!=='#main'&&!event.ctrlKey&&!event.metaKey){event.preventDefault();go(link.hash.slice(1));return}
    const node=event.target.closest('[data-action]');
    if(node&&!node.disabled)handle(node.dataset.action,node);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!modal.open&&document.body.classList.contains('open'))handle('closeNav');
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&draft()&&!modal.open&&!main.inert){e.preventDefault();$('promptForm').requestSubmit();}
  });
  window.addEventListener('popstate',()=>{if(modal.open)modal.close();page=pageFromAddress();query='';category='All';render();});
  matchMedia('(max-width: 900px)').addEventListener('change',closeNav);
  render();
})();
