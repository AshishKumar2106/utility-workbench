'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const catalogue=JSON.parse(readFileSync(__dirname+'/PROJECTS.json','utf8'));
class El{constructor(){this.value='';this.textContent='';this.dataset={};this.children=[];this.listeners={};} addEventListener(n,cb){this.listeners[n]=cb;} replaceChildren(){this.children=[];} append(o){this.children.push(o);} fire(n){this.listeners[n]({preventDefault(){}});}}
function load(slug){
 const html=readFileSync(__dirname+'/'+slug+'/index.html','utf8');
 const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
 const elements=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new El()]));
 const ctx=vm.createContext({URL,document:{getElementById:id=>elements[id],createElement:()=>new El()}});
 scripts.forEach(s=>vm.runInContext(s,ctx,{filename:slug}));
 return {elements,run:s=>JSON.parse(vm.runInContext('JSON.stringify('+s+')',ctx))};
}
for (const {slug} of catalogue) test(slug+' example works through UI events',()=>{
 const {elements:e}=load(slug);
 if(slug==='epoch-converter')e.direction.value='seconds';
 if(slug==='csv-json-converter')e.direction.value='csv-json';
 e.sample.fire('click');
 assert.equal(e.status.dataset.error,false,e.status.textContent);
 assert.ok(e.output.textContent.trim());
});
test('JSON pointer keeps escaped keys and root navigable',()=>{
 const {elements:e}=load('json-formatter');
 e.input.value='{"a/b": {"~":42}}';e.indent.value=2;e.form.fire('submit');
 assert.match(e.output.textContent,/"a\/b"/);
 assert.equal(e.path.children[2].textContent,'/a~1b/~0');
 e.path.value='2';e.path.fire('change');assert.equal(e.output.textContent,'42');
 e.input.value='{';e.form.fire('submit');assert.equal(e.status.dataset.error,true);
});
test('JSON diff ignores object key order',()=>{
 const {run}=load('json-diff');
 assert.deepEqual(run('diff({a:1,b:2},{b:2,a:1})').changes,[]);
 assert.deepEqual(run('diff({"a/b":[1,2]},{"a/b":[1,3,4]})').changes.map(c=>[c.kind,c.path]),[['change','/a~1b/1'],['add','/a~1b/2']]);
 assert.equal(run('diff([0,0],[1,1],1)').limited,true);
});
test('CSV preserves escaped headers, multiline fields and unicode',()=>{
 const {run}=load('csv-json-converter');
 const sample='id,note,__proto__\r\n1,"नमस्ते, ""Hi""\nnew line",ok\r\n';
 const rows=run('csvToJson('+JSON.stringify(sample)+')');
 assert.equal(rows[0].note,'नमस्ते, "Hi"\nnew line');
 assert.equal(Object.hasOwn(rows[0],'__proto__'),true);
 assert.equal(rows[0].__proto__,'ok');
 assert.throws(()=>run('csvToJson("a,b\\n1")'),/expected 2/);
 assert.throws(()=>run('csvToJson("a,a\\n1,2")'),/unique/);
 assert.throws(()=>run('csvToJson("a\\n\\"bad")'),/Unclosed/);
});
test('JSON to CSV sample works and protects formulas',()=>{
 const {elements:e,run}=load('csv-json-converter');
 e.direction.value='json-csv';e.safe.checked=true;e.sample.fire('click');
 assert.equal(e.status.dataset.error,false,e.status.textContent);
 assert.match(e.output.textContent,/^id,name,note/);
 assert.equal(run('jsonToCsv([{x:"=2+2"}])'),"x\r\n'=2+2");
 assert.throws(()=>run('jsonToCsv([{x:{a:1}}])'),/nested/);
});
test('epoch converter supports negative values, milliseconds, explicit offsets and rejects rollover',()=>{
 const {run}=load('epoch-converter');
 assert.equal(run('convertTime("-1","seconds")').iso,'1969-12-31T23:59:59.000Z');
 assert.equal(run('convertTime("1","milliseconds")').seconds,.001);
 assert.equal(run('convertTime("2025-01-01T05:30:00+05:30","iso")').ms,1735689600000);
 assert.throws(()=>run('convertTime("2025-02-29T09:00:00Z","iso")'),/does not exist/);
 assert.throws(()=>run('convertTime("2025-01-01T09:00:00","iso")'),/complete ISO/);
});
test('cron fields validate steps, numeric limits, equivalent Sundays and standard day semantics',()=>{
 const {run}=load('cron-explainer');
 assert.deepEqual(run('parseCron("*/15 3-4 * * 0,7")').fields[0].values,[0,15,30,45]);
 assert.deepEqual(run('parseCron("*/15 3-4 * * 0,7")').fields[4].values,[0]);
 assert.match(run('parseCron("0 0 1 * 1")').domDow,/either/);
 assert.throws(()=>run('parseCron("60 * * * *")'),/Minute/);
 assert.throws(()=>run('parseCron("0 0 * * 5-1")'),/ordered/);
 assert.throws(()=>run('parseCron("*/0 * * * *")'),/positive/);
});
test('README builds sections, avoids unsafe URL schemes and skips omitted optional data',()=>{
 const {run}=load('readme-maker');
 const basic=run('makeReadme({title:"Demo",description:"A very useful app."})');
 assert.equal(basic,'# Demo\n\nA very useful app.\n');
 const rich=run('makeReadme({title:"Demo",description:"A useful app.",features:"Search\\nExport",install:"npm install",link:"https://example.com/foo(bar)"})');
 assert.match(rich,/example.com\/foo%28bar%29/);
 assert.match(rich,/## Features\n\n- Search\n- Export/);
 assert.match(rich,/~~~sh\nnpm install\n~~~/);
 assert.doesNotMatch(rich,/License/);
 assert.throws(()=>run('makeReadme({title:"X",description:"D",link:"javascript:alert(1)"})'),/http/);
});
