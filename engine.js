/* The rules are intentionally readable and deterministic. This file also runs in Node. */
const Engine = (() => {
  'use strict';
  const options = {
    role: ['Auto-detect', 'Teacher', 'Computer science tutor', 'Software developer', 'Technical writer', 'Career coach', 'Editor', 'Research assistant', 'Project manager', 'Creative writer', 'Custom'],
    audience: ['General audience', 'Beginners', 'Students', 'College students', 'School students', 'Professionals', 'Developers', 'Experts', 'Custom'],
    tone: ['Clear & simple', 'Professional', 'Friendly', 'Academic', 'Conversational', 'Persuasive', 'Creative', 'Neutral'],
    format: ['Auto', 'Paragraphs', 'Bullet points', 'Numbered list', 'Step-by-step', 'Table', 'Code & notes', 'Email', 'Study notes', 'JSON', 'Custom'],
    type: ['Auto-detect', 'Explain', 'Summarize', 'Write code', 'Debug', 'Compare', 'Write an email', 'Plan', 'Brainstorm', 'Quiz', 'Translate', 'General'],
    length: ['As needed', 'Concise', 'Detailed', 'Under 100 words', 'Under 250 words', 'Under 500 words'],
    language: ['Auto', 'English', 'Telugu', 'Telugu in English letters', 'Hindi', 'Tamil', 'Kannada', 'Spanish', 'French', 'Custom']
  };
  const defaults = () => ({task:'', context:'', constraints:'', ...Object.fromEntries(Object.entries(options).map(([k,v])=>[k,v[0]]))});
  // Check specific intents before general verbs such as "write".
  const recipes = [
    ['Debug', /\b(error|debug|bug|exception|fix (my|this|the) code|stack trace)\b/i,
      'Software developer', 'Identify the likely cause using the supplied evidence. Show a minimal correction and a test that would catch the issue.', 'Diagnosis, corrected code and test'],
    ['Write an email', /\b(e-?mail|letter|reply to|mail to)\b/i,
      'Editor', 'Make the purpose and next action clear. Use placeholders for unknown names or dates.', 'Email'],
    ['Quiz', /\b(quiz|mcqs?|multiple[ -]choice|test me|viva questions|practice questions)\b/i,
      'Teacher', 'Cover different aspects of the topic. Give each answer a short explanation.', 'Numbered questions with a separate answer key'],
    ['Summarize', /\b(summa(riz|ris)e|summar(y|ies)|shorten|condense|key points|tldr|tl;dr)\b/i,
      'Editor', 'Preserve the main argument, key details and caveats. Use only the supplied material. Ask for the source text if it is missing.', 'A short overview followed by key points'],
    ['Compare', /\b(compare|comparison|contrast|versus|vs\.?|differences?|distinguish)\b/i,
      'Research assistant', 'Use the same criteria for each option and explain when each is useful.', 'Table'],
    ['Translate', /\b(translat\w+|convert .{0,35} into (?:hindi|telugu|english))\b/i,
      'Editor', 'Preserve meaning, names, tone and layout. Ask for missing source text or the target language if needed.', 'The translation only'],
    ['Explain', /\b(explain|teach|tell me about|understand|describe|what (?:is|are)|define|how (?:do|does)|concept|meaning|class notes|exam notes|revision notes)\b/i,
      'Teacher', 'Begin with a definition, connect the key ideas and finish with the main takeaway.', 'Short sections with descriptive headings'],
    ['Write code', /\b(code|function|program|implement|python|javascript|java|sql|algorithm|html|c\+\+|coding)\b/i,
      'Software developer', 'Give a working solution, state input assumptions and test both a typical case and an edge case.', 'Code & notes'],
    ['Plan', /\b(plan|roadmap|schedule|timetable|curriculum|milestones?)\b/i,
      'Project manager', 'Break the goal into manageable steps. State time assumptions and include a way to measure progress.', 'Step-by-step'],
    ['Brainstorm', /\b(ideas|brainstorm|suggestions|suggest|names for)\b/i,
      'Creative writer', 'Offer distinct options. Explain the benefit and one practical first step for each.', 'Numbered list'],
    ['General', /[\s\S]*/, 'Helpful assistant', 'Address the request directly and keep the result specific to the details provided.', 'The most suitable structure for the task']
  ];
  const spelling = {
    'Clear & simple':'Use plain language. Explain unfamiliar terms when they first appear.',
    'Professional':'Use a professional tone and precise wording.',
    'Friendly':'Write in a friendly, encouraging voice.',
    'Academic':'Use an academic tone and distinguish evidence from interpretation.',
    'Conversational':'Use a natural, conversational tone.',
    'Persuasive':'Make a persuasive case supported by concrete reasons.',
    'Creative':'Use a creative voice and vivid, original details.',
    'Neutral':'Use a neutral, even-handed tone.'
  };
  const layout = {
    'Step-by-step':'Use numbered steps in the order they should be carried out.',
    'Table':'Present the result as a table with descriptive column headings.',
    'Study notes':'Organize the notes under clear headings with key terms, examples and a brief recap.',
    'JSON':'Return only valid JSON with descriptive keys, without Markdown or commentary.',
    'Email':'Include a subject line, greeting, body and sign-off.',
    'Code & notes':'Use a fenced code block and a short explanation of how it works.',
    'Bullet points':'Use concise bullet points, one idea per bullet.',
    'Numbered list':'Use a numbered list.',
    'Paragraphs':'Write in short, connected paragraphs.'
  };
  const additions = {
    examples:'Include one concrete example that shows how the idea works in practice.',
    clarity:'Replace vague statements with precise terms. Identify assumptions and define essential terminology.',
    verify:'Flag uncertain claims and suggest how to check them. Never invent facts, figures or citations.',
    concise:'Keep only details needed to complete the task and remove repetition.',
    steps:'Organize the explanation into a sequence of actionable steps.'
  };
  const wordCount = value => value.trim() ? value.trim().split(/\s+/u).length : 0;
  const sentence = value => /[.!?…।:;}\x60。]$/u.test(value.trim()) ? value.trim() : value.trim()+'.';
  const field = (f,key) => f[key]==='Custom' ? (f[key+'Custom']||'').trim() : f[key];
  function infer(text,type='Auto-detect'){
    if(type==='Auto-detect'&&/\b(ante (?:enti|emiti)|gurinchi (?:cheppu|cheppandi|cheppava)|ardham ayyela|vivarinchu)\b/i.test(text)&&!/(?:program|code) (?:rayi|ivvu|raayi)/i.test(text))return recipes.find(([k])=>k==='Explain');
    if(type==='Auto-detect' && /^\s*(?:explain|what (?:is|are)|teach|tell me about)\b/i.test(text)) return recipes.find(([k])=>k==='Explain');
    return recipes.find(([name,re]) => type==='Auto-detect' ? re.test(text) : name===type) || recipes.at(-1);
  }
  // Tighten short conversational requests without paraphrasing pasted source material.
  function refineTask(task) {
    if(task.length>450 || /[\n`"{}]/.test(task)) return task;
    return task
      .replace(/^(?:can|could|would) you (?:please )?(?=[a-z])/i,'')
      .replace(/^please (?=[a-z])/i,'')
      .replace(/^(?:tell me (?:about|something about)|give me (?:an? )?explanation (?:of|about)) /i,'Explain ')
      .replace(/^tell me how to /i,'Describe how to ')
      .replace(/^give me (?:some )?ideas (?:for|about) /i,'Suggest distinct ideas for ')
      .replace(/^i need (?:an? )?(?:email|e-mail|mail) /i,'Write an email ')
      .replace(/^i want to learn (?:about )?/i,'Teach me ')
      .replace(/^([a-z])(?=[a-z]+\s)/,letter=>letter.toUpperCase());
  }
  // Normalize common short transliterated Telugu questions. The untouched
  // user wording remains available from the Original tab.
  function studyQuestion(task) {
    const match=task.match(/^([a-z0-9 +#.-]{1,95}?)\s+(?:ante (?:enti|emiti)|gurinchi (?:cheppu|cheppandi|cheppava))\s*[?.!]*\s*(?:(\d{1,2}) marks? (?:ki|kosam) (?:ivvu|cheppu))?[?.!]*$/i);
    if(!match)return task;
    const parts=match[1].trim().split(/\s+lo\s+/i);
    if(parts.length>2||/^telugu|^hindi|^english/i.test(parts[0]))return task;
    const subject=parts.length===2?parts[1]+' in '+(/^os$/i.test(parts[0])?'operating systems':parts[0]):parts[0];
    return 'Explain '+subject+(match[2]?' for a '+match[2]+'-mark exam question.':'.');
  }
  function conflicts(f){
    const source=[f.task||'',f.constraints||''].join('\n');
    const warnings=[];
    if(/\b(?:in|use|write|as) (?:a |one |a single |one single )paragraph\b/i.test(source)&&f.format==='Table')
      warnings.push('The task asks for a paragraph, but the selected format is a table.');
    if(/\b(?:in|as) (?:a )?table\b/i.test(source)&&f.format==='Paragraphs')
      warnings.push('The task asks for a table, but the selected format is paragraphs.');
    for(const [,language] of source.matchAll(/\b(?:in|use|write in) (English|Telugu|Hindi|Tamil|Kannada|Spanish|French) only\b/gi)){
      if(f.language&&f.language!=='Auto'&&f.language!=='Custom'&&!f.language.toLowerCase().startsWith(language.toLowerCase()))
        warnings.push('The task and language setting request different languages.');
    }
    // Explicit machine-readable output must not be mixed with a conflicting layout.
    if(/\b(?:only (?:valid )?json|json only|nothing but json|only a json (?:object|array))\b/i.test(source)
      && !['Auto','JSON'].includes(f.format))
      warnings.push('The task requests JSON only, but the selected format is not JSON.');
    const lower=[],upper=[];
    for(const [,kind,count] of source.matchAll(/\b(at least|no more than|at most|under|exactly|minimum of|maximum of|in) (\d{1,6}) words?\b/gi)){
      if(/at least|minimum|exactly|^in$/i.test(kind))lower.push(Number(count));
      if(!/at least|minimum/i.test(kind))upper.push(Number(count)-(/^under$/i.test(kind)?1:0));
    }
    if(/^Under /.test(f.length))upper.push(Number(f.length.split(' ')[1])-1);
    if(Math.max(...lower)>Math.min(...upper))warnings.push('The requested word counts conflict. Check the task, response length and constraints.');
    return [...new Set(warnings)];
  }
  function compose(data, changes=[], improve=false) {
    const f={...defaults(),...data};
    const original=improve?refineTask(f.task.trim()):f.task.trim();
    const task=['Auto-detect','Explain'].includes(f.type)?studyQuestion(original):original;
    if(!task) throw new Error('Enter a task to get started.');
    for(const k of Object.keys(options)) if(!field(f,k)) throw new Error('Enter a custom '+k+' or choose a preset.');
    const [intent,,autoRole,guide,autoFormat]=infer(task,f.type);
    const role=f.role==='Auto-detect' ? autoRole : field(f,'role');
    const existingRole = /^(?:act as|you are|assume the role|as (?:an?|the) )/i.test(task) && f.role==='Auto-detect';
    const lines=[];
    if(!existingRole) {
      const r = f.role==='Custom' ? role : role[0].toLowerCase()+role.slice(1);
      const article = /^(?:a|an|the|my|our|your)\s/i.test(r) ? '' : /^[aeiou]/i.test(r) ? 'an ' : 'a ';
      lines.push(sentence('Act as '+article+r));
    }
    // Never rewrite pasted code, URLs, quoted content or explicit requirements.
    const shortTopic = f.type==='Auto-detect' && intent==='General' && wordCount(task)<=3 && /^[a-z0-9 +#-]+$/i.test(task) && !/^(write|create|generate|give|make|help|tell|design|build|list|find|draw|review|draft|show|solve|say|check|do|use|add|read|answer|analy[sz]e|return|print|edit|rewrite|name|provide)\b/i.test(task);
    const request=shortTopic ? sentence('Explain '+task) : task;
    if(shortTopic && f.role==='Auto-detect' && !existingRole) lines[0]='Act as a teacher.';
    lines.push('Task: '+request);
    if(f.context.trim()) lines.push('Context: '+f.context.trim());
    const rules=[];
    const explicitAudience = /\b(for (?:an? )?(?:child|kid|students?|beginners?|experts?|professional|developer)|audience|year[- ]old|grade \d)/i.test(task);
    if(!(explicitAudience && f.audience==='General audience')) rules.push('Audience: '+sentence(f.audience==='Custom'?field(f,'audience'):f.audience.toLowerCase()));
    if(f.tone!=='Clear & simple' || !/\b(tone|casual|formal|professional|academic|friendly|playful|persuasive|technical|plain language|simple language)\b/i.test(task)) rules.push(spelling[f.tone]);
    if(f.language!=='Auto') rules.push(f.language==='Telugu in English letters'?'Write in Telugu using English letters.':'Write in '+sentence(field(f,'language')));
    if(f.length!=='As needed') rules.push(f.length==='Concise'?'Keep the answer concise.':f.length==='Detailed'?'Explain the key details and why they matter.':('Keep the answer '+f.length.toLowerCase()+'.'));
    const fixedFormat=/\b(table|paragraphs?|bullet(?:ed| points?)?|json|csv|xml|markdown|one (?:word|sentence|line)|\d+ sentences?|format:|numbered list|code only|only (?:the )?code|step[ -]by[ -]step|just the answer)\b/i.test(task+' '+f.constraints);
    const format=f.format==='Auto' ? autoFormat : field(f,'format');
    const restricted = /\b(only|exactly|one (?:word|sentence|line)|no explanation|just the answer|without (?:any )?explanation|translation only)\b/i.test(task+' '+f.constraints);
    if(!restricted && intent!=='General') rules.push(guide);
    if(intent==='General' && !shortTopic && !restricted && !changes.includes('clarity')) rules.push(guide);
    if(!restricted && shortTopic) rules.push('Define the topic, explain its main idea and give a practical use.');
    if(f.constraints.trim()) rules.push('Requirements: '+f.constraints.trim());
    for(const key of changes) if(additions[key] && !task.includes(additions[key])){
      if(restricted && ['steps','examples'].includes(key)) continue;
      if(key==='steps' && ['JSON','Table','Step-by-step'].includes(format)) continue;
      if(key==='concise' && f.length==='Detailed') continue;
      if(key==='examples' && /\b(?:examples?|no illustrations?)\b/i.test(task+' '+f.constraints)) continue;
      rules.push(additions[key]);
    }
    if(rules.length) lines.push('Instructions:\n'+rules.map(v=>'- '+v).join('\n'));
    if(f.format!=='Auto' || !(fixedFormat||restricted)) lines.push('Output: '+(layout[format] || sentence(format)));
    if(!restricted && intent!=='Translate' && !changes.includes('verify') && task===original) lines.push('If a key detail is missing, ask a focused question before answering. Do not invent missing information.');
    return {text:lines.join('\n\n'),intent,role:existingRole?'Provided in task':shortTopic && f.role==='Auto-detect'?'Teacher':role,format:f.format==='Auto' && (fixedFormat || restricted)?'Specified in task':format};
  }
  const reviews=[
    ['Relevance','Answers the actual question','Address the original task directly and remove unrelated material.'],
    ['Accuracy','I checked the important claims','Recheck the claims, correct errors and mark anything that needs a reliable source.'],
    ['Clarity','Easy for the audience to follow','Simplify the wording and define technical terms for the intended audience.'],
    ['Completeness','Covers all requested details','Cover any missing requirements, including requested examples.'],
    ['Format','Matches the requested format','Follow the requested structure, length and tone.']
  ];
  function followUp(checks,notes) {
    const missing=reviews.filter((_,i)=>!checks[i]).map(row=>row[2]);
    if(notes.trim()) missing.push(notes.trim());
    if(!missing.length) return '';
    return 'Please revise your previous answer while keeping the original task and all correct details.\n\n'+missing.map(m=>'- '+m).join('\n')+'\n\nReturn the revised answer.';
  }
  function stats(s) {
    return {words:wordCount(s),characters:Array.from(s).length,paragraphs:s.trim()?s.trim().split(/\n\s*\n/).length:0};
  }
  return {options, defaults, infer, compose, wordCount, reviews, followUp, stats, conflicts};
})();
if(typeof module!=='undefined') module.exports=Engine;
