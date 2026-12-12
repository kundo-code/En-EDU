const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const path = require('node:path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'school.html'),'utf8');
const words=JSON.parse(html.match(/const W=(\[.*?\]), U=/s)[1]);
function setup(initial={}) {
  const store=new Map(Object.entries(initial));const window={};let queue=Promise.resolve();
  const context=vm.createContext({window,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
    crypto:webcrypto,TextEncoder,navigator:{locks:{request:(_,fn)=>{const p=queue.then(fn);queue=p.catch(()=>{});return p;}}}});
  for(const file of ['v2-engine.js','adventure-state.js','academy-data.js','academy-catalog.js','academy-state.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
  return {game:window.WAAdventure,exam:window.WAAcademy,store,window};
}
test('all UNIT ranges stay within scope; supplied sheet has 8 spelling, 2 POS and 5 sentences',()=>{
  const {exam}=setup();
  for(let from=1;from<=20;from++)for(let to=from;to<=20;to++) {
    const qs=exam.questions(words,from,to);
    assert.ok(qs.length>=12);assert.ok(qs.every(q=>q.unit>=from&&q.unit<=to&&q.answer));
    assert.equal(qs.filter(q=>q.type==='pos').length,2);
    assert.ok(qs.filter(q=>q.type==='sentence').every(q=>q.prompt.split('___').length===2));
  }
  const sheet=exam.questions(words,1,2);
  assert.deepEqual(['spell','pos','sentence'].map(t=>sheet.filter(q=>q.type===t).length),[8,2,5]);
  assert.throws(()=>exam.questions(words,3,2),/UNIT/);
  assert.throws(()=>exam.questions(words,0,2),/UNIT/);
});
test('spelling permits case, spacing and articles without accepting typos; POS aliases work',()=>{
  const {exam}=setup();
  for(const [answer,value,ok] of [['necklace','a necklace',true],['excited','exitide',false],['Native American',' native   american ',true],['already','alreade',false]])
    assert.equal(exam.correct({type:'spell',answer},value),ok);
  for(const value of ['n.','noun','명사'])assert.ok(exam.correct({type:'pos',answer:'noun'},value));
  assert.equal(exam.correct({type:'pos',answer:'noun'},'d'),false);
});
test('draft resumes; simultaneous submissions and repeated tests cannot duplicate gems',async()=>{
  const {exam,game}=setup();const draft=await exam.start(words,1,2);
  await exam.save(draft.id,['excited']);assert.equal(game.read().testEconomy.draft.answers[0],'excited');

  const values=draft.questions.map(q=>q.answer);
  const results=await Promise.all([exam.submit(draft.id,values),exam.submit(draft.id,values)]);
  assert.equal(results[0].score,15);assert.equal(game.read().testEconomy.gems,300);assert.equal(game.read().testEconomy.tests.length,1);
  const again=await exam.start(words,1,2);assert.equal((await exam.submit(again.id,values)).gems,0);
  const retry=await exam.start(words,1,2,draft.questions);assert.equal((await exam.submit(retry.id,values)).gems,0);
});
test('legacy points, growth gems and test gems share a spendable balance without rewriting legacy records',async()=>{
  const legacy={missions:{old:{step:4}},requests:[],pin:null,rewards:[]};
  const {game,exam,store}=setup({'wa-adventure-v22':JSON.stringify(legacy),'wa-growth-v13':'{"gems":90}','school200-v1':'{"xp":400}'});
  assert.equal(game.balance(game.read()),1);
  await game.update(s=>{s.missions.new={step:4};});assert.equal(game.balance(game.read()),1);
  await assert.rejects(game.exchange(),/부족/);
  await game.update(s=>{s.testEconomy.gems=60;});
  const calls=await Promise.allSettled([game.exchange(),game.exchange()]);
  assert.equal(calls.filter(c=>c.status==='fulfilled').length,1);
  assert.equal(game.gems(),50);assert.equal(game.read().testEconomy.growthSpent,40);
  assert.equal(game.balance(game.read()),2);assert.equal(game.read().testEconomy.conversions.length,1);
  assert.equal(store.get('wa-growth-v13'),'{"gems":90}');assert.equal(store.get('school200-v1'),'{"xp":400}');
});
test('overlapping UNIT ranges do not duplicate paid question keys',async()=>{
  const {exam,game}=setup();const first=await exam.start(words,1,2);await exam.submit(first.id,first.questions.map(q=>q.answer));
  const count=Object.keys(game.read().testEconomy.claims).length;
  const next=await exam.start(words,1,1);const before=game.read().testEconomy.claims;
  const newKeys=next.questions.filter(q=>!Object.keys(before).some(k=>k.endsWith(':'+q.key))).length;
  const result=await exam.submit(next.id,next.questions.map(q=>q.answer));assert.equal(result.gems,newKeys*20);
  assert.equal(Object.keys(game.read().testEconomy.claims).length,count+newKeys);
});

 test('blank answers are graded as wrong and are retryable without duplicate rewards',async()=>{
 const {exam,game}=setup(); const draft=await exam.start(words,1,2);
 const result=await exam.submit(draft.id,[]);
 assert.equal(result.score,0);assert.equal(result.gems,0);assert.equal(result.results.length,15);
 assert.ok(result.results.every(q=>!q.correct&&q.value===''));
 const retry=await exam.start(words,1,2,result.results);const fixed=await exam.submit(retry.id,retry.questions.map(q=>q.answer));
 assert.equal(fixed.score,15);assert.equal(fixed.gems,0);assert.equal(game.read().testEconomy.tests.length,2);
 });

test('configured 20-question exams award 200 XP for a perfect score only once per submission', async () => {
  const {exam,game}=setup();
  for(const count of [5,10,15,20,'all']) {
    const questions=exam.questions(words,1,2,count);
    assert.equal(questions.length,count==='all'?20:count);
    assert.equal(new Set(questions.map(q=>q.key)).size,questions.length);
  }
  const draft=await exam.start(words,1,2,null,'20');
  const answers=draft.questions.map(q=>q.answer);
  const results=await Promise.all([exam.submit(draft.id,answers),exam.submit(draft.id,answers)]);
  assert.ok(results.every(result=>result.score===20&&result.bonusXP===200));
  assert.equal(game.read().testEconomy.bonusXP,200);
  const retry=await exam.start(words,1,2,draft.questions);
  assert.equal((await exam.submit(retry.id,answers)).bonusXP,0);
});

test('every built-in UNIT accepts textbook spelling and the stored short form',()=>{
  const {exam,window}=setup();
  for(const book of window.WAAcademyBooks){
    for(const word of book.words){
      assert.ok(exam.correctSpelling(word,word.display),book.name+' UNIT '+word.u+' '+word.display);
      assert.ok(exam.correctSpelling(word,word.w));
      assert.ok(exam.correct({type:'spell',answer:word.w,display:word.display},'  '+word.display.toUpperCase()+'  '));
      assert.equal(exam.correctSpelling(word,word.display+'z'),false);
    }
  }
});

test('imported spelling accepts stored phrase and bare word in practice and exams',()=>{
  const {exam}=setup();
  for (const display of ['to explore','a poster','an apple','to find','to welcome','a nest','to draw']) {
    const word={id:'custom',w:display,display,u:1,k:'뜻',book:'Custom'};
    const [q]=exam.questions([word],1,1,1);
    const bare=display.split(' ')[1];
    for (const [value,ok] of [[display,true],[bare,true],[bare+'z',false],['the '+bare,false],['',false]]) {
      assert.equal(exam.correctSpelling(word,value),ok);
      assert.equal(exam.correct(q,value),ok);
    }
  }
  assert.equal(exam.correctSpelling({w:'to look up',display:'to look up'},'look up'),false);
});
