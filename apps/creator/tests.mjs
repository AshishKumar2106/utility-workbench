import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

const manifest=JSON.parse(readFileSync(new URL('./PROJECTS.json',import.meta.url)));
function app(slug){
 const html=readFileSync(new URL('./'+slug+'/index.html',import.meta.url),'utf8');
 const script=html.match(/<script>\s*([\s\S]+?)\s*<\/script>/)[1];
 const els=new Map([...html.matchAll(/\sid="([^"]+)"/g)].map(([,id])=>[id,{
  value:'',textContent:'',dataset:{},events:{},files:[],hidden:false,
  addEventListener(event,f){this.events[event]=f;},
  requestSubmit(){return this.events.submit({preventDefault(){}});}
 }]));
 const context=vm.createContext({URL,Blob,console,setTimeout,createImageBitmap:async ()=>({width:1600,height:1000,close(){}}),document:{
  getElementById:id=>els.get(id),
  createElement(tag){
   assert.equal(tag,'canvas');return {getContext:()=>({createLinearGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},drawImage(){}}),toBlob(done,mime){done(new Blob(['image'],{type:mime}));}};
  }
 }});
 vm.runInContext(script,context);
 return {html,el:id=>els.get(id),call:(name,...args)=>vm.runInContext(name,context)(...args),example:()=>els.get('example').events.click()};
}

test('manifest covers exactly six standalone pages, with no remote script resources',()=>{
 assert.equal(manifest.length,6);assert.equal(new Set(manifest.map(x=>x.slug)).size,6);
 for(const p of manifest){const {html}=app(p.slug);assert.match(html,/<meta name="viewport"/);assert.doesNotMatch(html,/<script\s+src=/);assert.match(html,/<p class="stat" role="status"/);}
});

test('SRT output clips at zero, drops fully expired cues and preserves content',()=>{
 const a=app('srt-timeline-offset');
 const input='\uFEFF1\r\n00:00:00,005 --> 00:00:00,010\r\nDrop\r\n\r\n2\r\n00:00:00,010 --> 00:00:01,000 line:8\r\nKeep <i>wording</i>.';
 const x=a.call('shift',input,-.02);
 assert.equal(x.count,1);assert.equal(x.trimmed,1);assert.equal(x.dropped,1);
 assert.equal(x.srt,'1\n00:00:00,000 --> 00:00:00,980 line:8\nKeep <i>wording</i>.\n');
});
test('SRT handles a carry to next hour and rejects invalid or missing timing',()=>{
 const a=app('srt-timeline-offset');
 assert.match(a.call('shift','00:59:59,700 --> 01:00:00,000\nCue',.5).srt,/01:00:00,200 --> 01:00:00,500/);
 assert.throws(()=>a.call('shift','1\n00:00:03,700 --> 00:00:00,000\nCue',1),/ends before/);
 assert.throws(()=>a.call('shift','bad',1),/invalid timing/);
 assert.throws(()=>a.call('shift','1\n00:59:59,700 --> 01:00:00,000',0),/missing text/);
});

test('Chapters normalize timestamps and report an unverified final chapter',()=>{
 const a=app('video-chapter-builder');
 const r=a.call('chapters','0 Title\n10 - Next\n1:02:33 End','','true');
 assert.equal(r.text,'00:00 Title\n00:10 Next\n1:02:33 End');
 assert.equal(r.unchecked,true);
});
test('Chapters reject duplicate timestamps, too-short segments and a short final chapter',()=>{
 const a=app('video-chapter-builder');
 assert.throws(()=>a.call('chapters','0 Intro\n10 Next\n10 Again','',false),/increase/);
 assert.throws(()=>a.call('chapters','0 Intro\n9 Next\n20 Done','30',true),/at least 10/);
 assert.throws(()=>a.call('chapters','0 Intro\n10 Next\n20 Done','29',true),/at least 10/);
 assert.equal(a.call('chapters','10 Intro','20',false).text,'00:10 Intro');
});

test('Voiceover estimates Hindi/English words, skips tags and uses measured pause allowance',()=>{
 const a=app('voiceover-time-estimator');
 const r=a.call('estimate','Hello world [short pause] मेरी कहानी',120,3,true);
 assert.equal(r.words,4);assert.equal(r.seconds,5);assert.match(r.summary,/0:05/);
 assert.equal(a.call('estimate','Hello [two words]',120,0,false).words,3);
 assert.throws(()=>a.call('estimate','[quiet]',120,0,true),/spoken words/);
 assert.throws(()=>a.call('estimate','Hello',451,0,true),/between 40 and 450/);
});

test('Image fit preserves ratio, avoids upscaling, and does not round a dimension to zero',()=>{
 const a=app('image-resize-compress');
 assert.deepEqual([...a.call('fit',1600,1000,1200,600)],[960,600]);
 assert.deepEqual([...a.call('fit',640,480,1200,1200)],[640,480]);
 assert.deepEqual([...a.call('fit',16384,1,1,1)],[1,1]);
 assert.throws(()=>a.call('fit',0,480,1200,1200),/positive/);
});
test('Image sample flows through the form and selects the encoded download type (mocked Canvas)',async ()=>{
 const a=app('image-resize-compress');
 a.el('width').value=1200;a.el('height').value=600;a.el('format').value='image/webp';a.el('quality').value=75;
 await a.example();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(a.el('download').download,'resized-image.webp');
 assert.match(a.el('status').textContent,/1600 × 1000 → 960 × 600/);
 assert.equal(a.el('photo').hidden,false);
});

test('Slug/filename cleanup preserves Unicode, deduplicates and handles Windows device names',()=>{
 const a=app('batch-slug-cleaner');
 assert.equal(a.call('clean','Café!.MP4\nCAFÉ.mp4\nपहली कहानी.png\nAUX.txt','file','-',true).text,'café.mp4\ncafé-2.mp4\nपहली-कहानी.png\nfile-aux.txt');
 assert.equal(a.call('clean','é\n⭐\nUntitled','slug','_',false).text,'e\nuntitled\nuntitled_2');
 assert.equal(a.call('clean','a-2.txt\na.txt\na.txt','file','-',true).text,'a-2.txt\na.txt\na-3.txt');
});

test('UTM preserves anchor and unrelated parameters, edits repeated existing UTM keys',()=>{
 const a=app('utm-link-builder');
 const r=new URL(a.call('utm','https://example.com?v=1&utm_source=old&utm_source=duplicate#anchor',{source:'इंस्टा',medium:'social',campaign:'New campaign'},false));
 assert.equal(r.hash,'#anchor');assert.equal(r.searchParams.get('v'),'1');assert.deepEqual(r.searchParams.getAll('utm_source'),['इंस्टा']);
 assert.equal(r.searchParams.get('utm_campaign'),'New campaign');
});
test('UTM rejects dangerous/credential URLs and can clear old optional values',()=>{
 const a=app('utm-link-builder'),f={source:'s',medium:'m',campaign:'c'};
 assert.throws(()=>a.call('utm','javascript:alert(1)',f,true),/HTTP/);
 assert.throws(()=>a.call('utm','https://alice:secret@example.com',f,true),/login/);
 assert.throws(()=>a.call('utm','https://example.com',{...f,campaign:' '},true),/Campaign/);
 assert.equal(new URL(a.call('utm','https://example.com?utm_term=old',f,true)).searchParams.has('utm_term'),false);
 assert.equal(new URL(a.call('utm','https://example.com?utm_term=old',f,false)).searchParams.get('utm_term'),'old');
});

test('Five text tools run example input through the same form handler as manual submission',()=>{
 for(const p of manifest.filter(p=>p.slug!=='image-resize-compress')){
  const a=app(p.slug);a.example();
  assert.equal(a.el('status').dataset.error,'false',p.slug);
  assert.ok(a.el('output').value.length>1,p.slug);assert.equal(a.el('copy').disabled,false,p.slug);
 }
});
