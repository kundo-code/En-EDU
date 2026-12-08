const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const root=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
function setup(){const context=vm.createContext({window:{},document:{getElementById:()=>null}});for(const f of ['academy-catalog.js','ocr-import.js'])vm.runInContext(read(f),context);return context.window;}
test('all 360 photographed entries have unique stable IDs and complete original spelling',()=>{
 const {WAAcademyBooks:books}=setup();assert.deepEqual(Array.from(books,b=>b.words.length),[200,80,80]);
 const ids=new Set();for(const b of books){assert.equal(b.units.length,b.name==='Junior 1'?20:16);for(let u=1;u<=b.units.length;u++)assert.equal(b.words.filter(w=>w.u===u).length,b.name==='Junior 1'?10:5);
 for(const w of b.words){assert.ok(w.w&&w.display&&w.k);assert.ok(!ids.has(w.id));ids.add(w.id);assert.ok(w.w.toLowerCase().includes(w.h.toLowerCase()));}}
 const junior=books[0];const legacy=JSON.parse(read('school.html').match(/const W=(\[.*?\]), U=/s)[1]);
 assert.deepEqual(Array.from(junior.words,w=>w.id),legacy.map(w=>w.id));
 assert.equal(junior.words.find(w=>w.u===3&&w.w==='call').display,'to call');assert.equal(junior.words.find(w=>w.w==='call').k,'~라고 하다');
 assert.equal(junior.words.find(w=>w.w==='elementary school').display,'an elementary school');
});
test('OCR parser preserves phrases, removes POS columns, tracks books and UNIT boundaries',()=>{
 const {parse}=setup().WAOCRImport;
 const result=parse('BOOK: Basic 3\nUNIT 1: HIT IT, MARIA!\nto giggle : 피식 웃다\nthe ground  땅\nUNIT 2\na land | 나라\nJunior 1\nUNIT 3\nto call v. ~라고 하다\na birdhouse n. 새집\n');
 assert.equal(result.warnings.length,0);assert.equal(result.rows.length,5);
 assert.equal(result.rows[2].u,'2');assert.equal(result.rows[3].book,'Junior 1');assert.equal(result.rows[3].w,'to call');assert.equal(result.rows[3].k,'~라고 하다');
});
test('OCR never silently imports orphan or unreadable lines; Juniar alias normalized',()=>{
 const {parse}=setup().WAOCRImport;
 assert.equal(parse('apple 사과').warnings.length,1);
 const result=parse('to call : ~라고 하다\n%%% unreadable','Juniar 1','3');assert.equal(result.rows[0].book,'Junior 1');assert.equal(result.warnings.length,1);
});
test('new assets are included in offline cache and school loads catalog before UI',()=>{
 const html=read('school.html');assert.ok(html.indexOf('src="academy-catalog.js"')<html.indexOf('src="academy.js"'));
 for(const file of ['academy-catalog.js','ocr-import.js'])assert.ok(read('sw.js').includes("'./"+file+"'"));
});
