const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const projects=JSON.parse(fs.readFileSync(path.join(__dirname,'PROJECTS.json'),'utf8'));
function load(slug){
 const page=fs.readFileSync(path.join(__dirname,slug,'index.html'),'utf8');
 const script=page.match(/<script>([\s\S]+)<\/script>/)[1];
 class Element {
   constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.textContent='';this.attributes={};this.value='';this.classList={toggle(){}};}
   setAttribute(k,v){this.attributes[k]=v;}
   append(...items){this.children.push(...items);}
   addEventListener(type,fn){(this.listeners[type]||=[]).push(fn);}
   replaceChildren(...items){this.children.splice(0,Infinity,...items);}
   get lastElementChild(){return this.children.at(-1);}
   nodeText(){return this.textContent+this.children.map(n=>n.nodeText()).join(' ');}
   get selectedIndex(){return this.children.findIndex(c=>c.value===this.value);}
   set selectedIndex(i){this.value=this.children[i].value;}
   focus(){}
   event(type){for(const fn of this.listeners[type]||[])fn({preventDefault(){}});}
 }
 const ids=Object.fromEntries([...page.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"[^>]*>/g)].map(m=>[m[2],new Element(m[1])]));
 ids.currency&&(ids.currency.value='₹');
 ids.type&&(ids.type.value='length');
 if(ids.number)ids.number.value='100';
 if(ids.amount)ids.amount.value='1';
 if(ids.repeat)ids.repeat.value='1';
 if(ids.count)ids.count.value='6';
 const saved=new Map();
 const env=vm.createContext({document:{getElementById:id=>{assert.ok(ids[id],'Existing DOM ID: '+id);return ids[id];},createElement:tag=>new Element(tag)},window:{confirm:()=>true},localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},TextEncoder});
 vm.runInContext(script,env,{filename:slug});
 return {page,ids,saved,eval:code=>vm.runInContext(code,env)};
}
test('six entry points are standalone, semantic, and all scripts initialize',()=>{
 assert.equal(projects.length,6);
 for(const {slug,title,description} of projects){
   const {page}=load(slug);
   assert.ok(title&&description);
   assert.match(page,/<html lang="en">/);
   assert.match(page,/name="viewport"/);
   assert.doesNotMatch(page,/<(?:script|img)[^>]*\bsrc=|<link[^>]*\bhref=|\bfetch\s*\(|XMLHttpRequest/);
 }
});
test('bill splits leftover cents, with deterministic ties',()=>{
 const app=load('bill-split');
 const p=app.eval('billSplit(10000n,"Asha\\nJai\\nMira").map(x=>String(x.amount)).join(",")');
 assert.equal(p,'3334,3333,3333');
 assert.equal(app.eval('billSplit(1001n,"A | 2\\nB").reduce((a,b)=>a+b.amount,0n)'),1001n);
 assert.throws(()=>app.eval('billSplit(100n,"A\\na")'),/unique/i);
});
test('bill sample button and invalid-input error update visible output',()=>{
 const {ids}=load('bill-split');
 ids.sample.event('click');
 assert.match(ids.result.nodeText(),/₹33\.34/);
 assert.match(ids.result.nodeText(),/Total: ₹100\.00/);
 ids.total.value='-1';
 ids['bill-form'].event('submit');
 assert.match(ids.error.textContent,/nonnegative/);
});
test('unit conversions and invalid temperatures',()=>{
 const {eval:run}=load('unit-converter');
 assert.ok(Math.abs(run("convert(1,'length','mi','km')")-1.609344)<1e-10);
 assert.equal(run("convert(32,'temp','F','C')"),0);
 assert.equal(run("convert(212,'temp','F','C')"),100);
 assert.throws(()=>run("convert(-1,'temp','K','C')"),/absolute zero/);
});
test('converter swap updates direction and recalculates',()=>{
 const {ids}=load('unit-converter');
 assert.match(ids.result.nodeText(),/0\.1 km/);
 ids.swap.event('click');
 assert.equal(ids.from.value,'km');
 assert.match(ids.result.nodeText(),/100,?000 m/);
});
test('habit weeks cross the year correctly and completion toggles',()=>{
 const {eval:run}=load('habit-tracker');
 assert.equal(run('weekDays(new Date(2024,0,1),-1).map(dateKey).join(",")'),'2023-12-25,2023-12-26,2023-12-27,2023-12-28,2023-12-29,2023-12-30,2023-12-31');
 assert.equal(run('toggleDay(toggleDay([],"2026-12-01"),"2026-12-01").length'),0);
});
test('habit add, accessible check and storage work',()=>{
 const {ids,saved}=load('habit-tracker');
 ids.name.value='Walk';
 ids['habit-form'].event('submit');
 assert.match(ids['habit-grid'].nodeText(),/Walk/);
 const row=ids['habit-grid'].children[0].children[1].children[0];
 const tick=row.children[1].children[0];
 assert.match(tick.attributes['aria-label'],/^Walk on/);
 tick.event('change');
 assert.equal(JSON.parse(saved.values().next().value)[0].done.length,1);
});
test('packing list input, sorting-free count, check and persistence',()=>{
 const {ids,saved,eval:run}=load('packing-list');
 ids.item.value='Socks';ids.amount.value='3';
 ids['pack-form'].event('submit');
 assert.match(ids.progress.textContent,/0 of 3/);
 const line=ids.items.children[0];
 const tick=line.children[1].children[0];tick.checked=true;tick.event('change');
 assert.match(ids.progress.textContent,/3 of 3/);
 assert.equal(JSON.parse(saved.values().next().value)[0].done,true);
 assert.equal(run('checklistText(items)'), 'PACKING CHECKLIST\n[x] 3 × Socks\n');
});
test('unit price compares different sizes and distinguishes rates that display equal',()=>{
 const {eval:run,ids}=load('unit-price');
 ids.sample.event('click');
 assert.match(ids.offers.nodeText(),/Pack B has the lower unit price/);
 assert.match(ids.offers.nodeText(),/₹180\.00 \/ kg/);
 assert.match(ids.offers.nodeText(),/19\.4% less/);
 assert.equal(run("comparePacks({price:'1',count:'2.001',unit:'kg'},{price:'1',count:'2',unit:'kg'}).winner"),'Pack A has the lower unit price');
 assert.throws(()=>run("comparePacks({price:'1',count:'2',unit:'g'},{price:'1',count:'2',unit:'ml'})"),/like units/);
});
test('renewals recover the anchor date after short months and leap February',()=>{
 const {eval:run}=load('subscription-calendar');
 assert.equal(run('schedule("2024-01-31",1,4).join(",")'),'2024-01-31,2024-02-29,2024-03-31,2024-04-30');
 assert.equal(run('schedule("2024-02-29",12,5).at(-1)'),'2028-02-29');
 assert.throws(()=>run('schedule("2025-02-29",1,2)'),/valid first date/);
});
test('calendar form creates multiple UTC all-day entries and RFC-style escaped output',()=>{
 const {ids,eval:run}=load('subscription-calendar');
 ids.name.value='Storage; Work, 家';ids.start.value='2026-01-31';ids.count.value='2';
 ids['renew-form'].event('submit');
 assert.match(ids['renew-list'].nodeText(),/Storage; Work/);
 const ics=run('makeIcs(renewals,new Date("2026-01-01T00:00:00Z"))');
 assert.match(ics,/DTSTART;VALUE=DATE:20260131\r\n/);
 assert.match(ics,/DTSTART;VALUE=DATE:20260228\r\n/);
 assert.ok(ics.includes('SUMMARY:Storage\\; Work\\, 家 renewal'));
 const long=run('foldIcs("SUMMARY:"+"家".repeat(80))');
 assert.ok(long.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
});
