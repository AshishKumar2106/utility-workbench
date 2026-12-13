const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const plain=x=>JSON.parse(JSON.stringify(x));
test("CSV Key Reconciler",()=>{const html=fs.readFileSync(__dirname+'/csv-reconcile/index.html','utf8');const parts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];assert.equal(parts.length,2);new vm.Script(parts[1][1]);const context=vm.createContext({});vm.runInContext(parts[0][1],context);const api=context.officeTool;assert.deepEqual(plain(api.reconcile('lot,depot\n101,North\n102,South\n102,South','lot,depot\n101, north\n103,West','lot,depot')).map(r=>r[3]),['Result','Matched','Only in A','Only in B']);assert.equal(api.reconcile('key\nabc\nabc','key\nABC','key')[1][3],'Matched · duplicate');assert.equal(api.reconcile('a,b\nX,','a,b\nX,Y','a,b').at(-1)[3],'Excluded from matching');assert.throws(()=>api.reconcile('a\nx','b\nx','a'));assert.equal(api.parseCSV('a,b\r\n"x,y","say ""hi"""\r\n').rows[0][1],'say "hi"');});
test("CSV Column Profiler",()=>{const html=fs.readFileSync(__dirname+'/csv-column-profiler/index.html','utf8');const parts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];assert.equal(parts.length,2);new vm.Script(parts[1][1]);const context=vm.createContext({});vm.runInContext(parts[0][1],context);const api=context.officeTool;assert.deepEqual(plain(api.profile('id,score\n001,9\n002,\n003,9'))[2],['score',3,1,1,'Number','9']);assert.equal(api.profile('id\n001')[1][4],'Text');assert.equal(api.profile('d\n2025-02-30')[1][4],'Text');assert.throws(()=>api.profile('a,a\n1,2'));assert.throws(()=>api.profile('a,b\n1'));assert.equal(api.parseCSV('a,b\n"line 1\nline 2",x').rows[0][0],'line 1\nline 2');});
test("List Dedupe",()=>{const html=fs.readFileSync(__dirname+'/list-dedupe/index.html','utf8');const parts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];assert.equal(parts.length,2);new vm.Script(parts[1][1]);const context=vm.createContext({});vm.runInContext(parts[0][1],context);const api=context.officeTool;assert.deepEqual(plain(api.dedupe(' Dog \r\ndog\nCat\n')).output,['Dog','Cat']);assert.equal(api.dedupe('Cat\ncat',{ci:false}).duplicates,0);assert.equal(api.dedupe(' x\nx',{trim:false}).output.length,2);assert.equal(api.dedupe('\n',{blank:false}).output.length,1);});
test("Excel Two-Key Join Builder",()=>{const html=fs.readFileSync(__dirname+'/excel-two-key-join/index.html','utf8');const parts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];assert.equal(parts.length,2);new vm.Script(parts[1][1]);const context=vm.createContext({});vm.runInContext(parts[0][1],context);const api=context.officeTool;const options={sheet:"Joe's Master",first:'b2',second:'$C2',col1:'B',col2:'C',ret:'H',start:2,end:100};assert.equal(api.buildFormula(options),'=XLOOKUP(1,(\'Joe\'\'s Master\'!$B$2:$B$100=B2)*(\'Joe\'\'s Master\'!$C$2:$C$100=$C2),\'Joe\'\'s Master\'!$H$2:$H$100,"Not found",0)');assert.match(api.buildFormula({...options,sep:';'}),/=XLOOKUP\(1;/);assert.throws(()=>api.buildFormula({...options,col1:'XFE'}));assert.throws(()=>api.buildFormula({...options,end:1}));});
test("Due-Date Bucket Tracker",()=>{const html=fs.readFileSync(__dirname+'/invoice-due-buckets/index.html','utf8');const parts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];assert.equal(parts.length,2);new vm.Script(parts[1][1]);const context=vm.createContext({});vm.runInContext(parts[0][1],context);const api=context.officeTool;const r=api.buckets('invoice,due_date\nA,2026-03-07\nB,2026-03-08\nC,2026-03-09\nD,2026-02-30','2026-03-08');assert.equal(r.counts['Due today'],1);assert.equal(r.counts['Needs review'],1);assert.equal(r.rows[1][2],-1);assert.equal(r.rows[3][2],1);assert.throws(()=>api.buckets('invoice,due_date','x'));});
test("Meeting Action Formatter",()=>{const html=fs.readFileSync(__dirname+'/meeting-action-items/index.html','utf8');const parts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];assert.equal(parts.length,2);new vm.Script(parts[1][1]);const context=vm.createContext({});vm.runInContext(parts[0][1],context);const api=context.officeTool;const r=api.formatActions('Planning','Riya | Fix banner | Fri\nFollow up');assert.equal(r.total,2);assert.equal(r.incomplete,1);assert.ok(r.text.includes("Fix banner (Owner: Riya; Due: Fri)"));assert.match(r.text,/Unassigned; Due: Not set/);assert.throws(()=>api.formatActions('X','A|B|C|D'));});
test('All six HTML pages initialize sample and wire submit, copy, and download',()=>{
  const apps=require('./PROJECTS.json');
  for(const app of apps){
    const html=fs.readFileSync(__dirname+'/'+app.slug+'/index.html','utf8');
    function fakeNode(){
      return {value:'',children:[],handlers:{},hidden:true,
        setAttribute(){}, append(...args){this.children.push(...args);},
        replaceChildren(...args){this.children=args;},
        addEventListener(type,fn){this.handlers[type]=fn;}};
    }
    const ids=Object.fromEntries([...html.matchAll(/ id="([a-z0-9-]+)"/g)].map(m=>[m[1],fakeNode()]));
    const document={getElementById:id=>ids[id],createElement:fakeNode};
    const context=vm.createContext({document});
    for(const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))vm.runInContext(script[1],context);
    assert.ok(ids.out.children.length>0,app.slug);
    assert.notEqual(ids.status.className,'small error',app.slug);
    assert.equal(ids.copy.hidden,false,app.slug);
    assert.equal(ids.save.hidden,false,app.slug);
    ids.form.handlers.submit({preventDefault(){}});
    assert.ok(ids.out.children.length>0,app.slug);
    ids.sample.handlers.click();
    assert.ok(ids.out.children.length>0,app.slug);
  }
});
