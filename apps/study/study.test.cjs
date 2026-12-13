const {test}=require('node:test');
const a=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const get=slug=>fs.readFileSync(require('node:path').join(__dirname,slug,'index.html'),'utf8');
const json=x=>JSON.parse(JSON.stringify(x));
const assemble=(slug,globals={})=>{
  const x=new Map();
  function e(tag='div'){
    return {tag,children:[],value:'',dataset:{},setAttribute(k,v){this[k]=v},replaceChildren(...p){this.children=p},append(...p){this.children.push(...p)},addEventListener(n,f){this[n]=f},classList:{toggle(){}},querySelector(q){if(q==='input:checked')return this.children.flatMap(c=>c.children??[]).find(c=>c.tag==='input'&&c.checked)},reset(){}};
  }
  const document={getElementById(id){if(!x.has(id))x.set(id,e());return x.get(id)},createElement:e,createTextNode:t=>({textContent:t})};
  const data=new Map();
  const cache={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const run=get(slug).match(/<script>([\s\S]*?)<\/script>/)[1];
  const left=vm.createContext({document,localStorage:cache,setInterval(){},window:{},confirm(){return true},...globals});
  if(slug==='grade-target')document.getElementById('target').value='75';
  vm.runInContext(run,left);
  const call=(id,method='onclick')=>{const v=document.getElementById(id);return v[method]({preventDefault(){},target:v});}
  const field=(id,value)=>{const v=document.getElementById(id);if(value!==undefined)v.value=value;return v};
  return {call,field,data,c: left};
};
test('all six standalone pages have safe relative-free loading and compile',()=>{
  const list=require('./PROJECTS.json');a.equal(list.length,6);a.equal(new Set(list.map(x=>x.slug)).size,6);
  for(const {slug} of list){const html=get(slug);a.doesNotMatch(html,/<script\b[^>]*src=|<link\b[^>]*href=|fetch\(/i);assemble(slug);}
});
test('flashcard import validation and sequence wrap',()=>{
  const {c}=assemble('flashcard-desk');
  a.deepEqual(json(c.deckData('[{"front":" x ", "back":" y "}]')), [{front:'x',back:'y'}]);
  a.throws(()=>c.deckData('[{"front":" ","back":"y"}]'),/Every card/);
  a.equal(c.stepCard(0,3,-1),2);
});
test('flashcard browser handlers add, flip, and delete',()=>{
  const {call,field,data}=assemble('flashcard-desk');
  field('front','Question');field('back','Answer');call('form','onsubmit');
  a.equal(field('face').textContent,'Question');call('flip');a.equal(field('face').textContent,'Answer');
  call('remove');a.equal(JSON.parse(data.get('study-flashcards-v1')).length,0);
});
test('focus clock clamps expired time, rounds up sub-second values, validates bounds',()=>{
  const {c}=assemble('focus-clock');a.equal(c.remaining({end:555,left:1000},600),0);a.equal(c.showTime(61001),'01:02');
  a.equal(c.validMinutes(180),true);a.equal(c.validMinutes(181),false);a.equal(c.validMinutes(1.5),false);
});
test('focus timer handlers preserve elapsed time when paused',()=>{
  let n=1000;const {call,field,data}=assemble('focus-clock',{Date:{now:()=>n}});
  call('start');a.equal(JSON.parse(data.get('study-focus-v1')).end,1501000);
  n=65000;call('start');a.equal(field('time').textContent,'23:56');a.equal(JSON.parse(data.get('study-focus-v1')).end,0);
});
test('grade math rejects excessive weights and calculates weighted average',()=>{
  const {c}=assemble('grade-target');let r=c.gradeNeeded([{w:40,s:75},{w:20,s:50}],80);
  a.deepEqual(json(r),{earned:40,left:40,needed:100});
  a.throws(()=>c.gradeNeeded([{w:80,s:75},{w:21,s:50}],80),/Weights/);
  a.equal(c.gradeNeeded([{w:100,s:93}],75).needed,null);
});
test('grade target updates accessible output and reports unattainable goal',()=>{
  const {call,field}=assemble('grade-target');call('example');a.match(field('result').textContent,/Needed on remaining work: 70.75%/);
  field('target',100);call('target','oninput');a.match(field('result').textContent,/not reachable/);
});
test('study plan rejects overlaps, allows adjacent sessions, and rejects midnight crossing',()=>{
  const {c}=assemble('weekly-study-plan');const first=c.planLine('Math',0,'18:00',45,[]);
  a.equal(first.start,1080);a.equal(c.planLine('Read',0,'18:45',15,[first]).start,1125);
  a.throws(()=>c.planLine('Read',0,'18:44',15,[first]),/overlaps/);
  a.throws(()=>c.planLine('Read',0,'23:50',15,[]),/same day/);
});
test('study planner handlers persist completed sessions and reset checkmarks',()=>{
  const {call,field,data}=assemble('weekly-study-plan');
  field('topic','Math');field('day','0');field('start','18:00');field('length','45');call('form','onsubmit');
  const check=field('plan').children[0].children[0];check.checked=true;check.onchange();
  a.equal(JSON.parse(data.get('study-weekly-v1'))[0].done,true);call('reset');
  a.equal(JSON.parse(data.get('study-weekly-v1'))[0].done,false);
});
test('notes input strips bullets, preserves done state, and exports Markdown',()=>{
  const {c}=assemble('notes-checklist');
  const rows=c.parseNotes('• read book\r\n- [x] Read book\n3) Review notes');
  a.deepEqual(json(rows),[{task:'read book',done:true},{task:'Review notes',done:false}]);
  a.equal(c.markdown(rows),'- [x] read book\n- [ ] Review notes\n');
});
test('notes checklist handlers add and remove completed tasks',()=>{
  const {call,field,data}=assemble('notes-checklist');
  field('notes','- [x] A\n- B');call('form','onsubmit');a.equal(field('progress').textContent,'1 / 2 done');
  call('remove');a.deepEqual(JSON.parse(data.get('study-notes-v1')),[{task:'B',done:false}]);
});
test('recall quiz parses questions, rejects duplicate options, and calculates score',()=>{
  const {c}=assemble('recall-quiz');const q=c.parseQuiz('HTTP? | 404 | 200 | 2\nLight? | Yes | No | 1');
  a.equal(c.scoreQuiz(q,[0,0]),1);a.throws(()=>c.parseQuiz('HTTP? | 404 | 404 | 1'),/unique options/);
});
test('recall quiz browser handlers run a quiz and show detailed review',()=>{
  const {call,field}=assemble('recall-quiz');field('lines','HTTP? | 404 | 200 | 2');call('form','onsubmit');
  field('options').children[0].children[0].checked=true;call('answer','onsubmit');
  a.match(field('quiz').textContent,/0 \/ 1/);a.match(field('review').children[1].children[0].textContent,/Correct: 200/);
});
