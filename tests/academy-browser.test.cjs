const {test}=require('node:test');const assert=require('node:assert/strict');const {mkdirSync}=require('node:fs');const {chromium}=require('playwright');
const root=process.env.WA_TEST_URL||'http://127.0.0.1:8000';
test('mobile academy: range selection, autosave, wrong-answer retry, conversion and offline resume',async()=>{
 const browser=await chromium.launch();
 try{
  mkdirSync('test-screens',{recursive:true});const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(root+'/school.html');
  await page.getByRole('radio',{name:'📝 학원 시험 테스트'}).check();
  await page.getByLabel('시작 UNIT').selectOption('1');await page.getByLabel('끝 UNIT').selectOption('2');
  await page.screenshot({path:'test-screens/academy-map-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
  assert.equal(await page.locator('.test-paper input').count(),20);
  const layout=await page.locator('.test-row').first().evaluate(row=>{
    const [number,input,meaning]=[...row.children].map(n=>n.getBoundingClientRect());
    return {aligned:Math.abs(number.y-meaning.y)<2, ordered:number.right<=input.x && input.right<=meaning.x};
  });
  assert.deepEqual(layout,{aligned:true,ordered:true});
  await page.locator('#answer-0').fill('exitide');
  await page.waitForFunction(()=>window.WAAdventure.read().testEconomy.draft.answers[0]==='exitide');
  await page.reload();await page.getByRole('button',{name:'작성 중인 테스트 이어하기'}).click();assert.equal(await page.locator('#answer-0').inputValue(),'exitide');
  const answers=await page.evaluate(()=>window.WAAdventure.read().testEconomy.draft.questions.map(q=>q.answer));
  for(let i=1;i<answers.length;i++)await page.locator('#answer-'+i).fill(answers[i]);
  await page.screenshot({path:'test-screens/academy-paper-mobile.png',fullPage:true});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  await page.getByRole('button',{name:'모두 제출하고 채점하기'}).click();
  await page.getByRole('heading',{name:'테스트 결과'}).waitFor();
  assert.match(await page.locator('#app').innerText(),/19 \/ 20/);
  assert.equal(await page.evaluate(()=>window.WAAdventure.read().testEconomy.gems),380);
  await page.getByRole('button',{name:'틀린 문제 다시 연습'}).click();await page.locator('#answer-0').fill('excited');
  await page.getByRole('button',{name:'모두 제출하고 채점하기'}).click();
  await page.getByRole('heading',{name:'테스트 결과'}).waitFor();
  assert.equal(await page.evaluate(()=>window.WAAdventure.read().testEconomy.gems),380);
  await page.getByRole('link',{name:'가족 보상 상점으로 가기'}).click();
  await page.getByRole('button',{name:'💎 보석을 10포인트로 전환'}).click();
  await page.getByRole('heading',{name:'⭐ 10 포인트',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.WAAdventure.read().testEconomy.gems),280);
  assert.equal(await page.getByRole('button',{name:'💎 보석을 10포인트로 전환'}).isDisabled(),false);
  await page.screenshot({path:'test-screens/academy-wallet-mobile.png',fullPage:true});
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await context.setOffline(true);await page.goto(root+'/school.html');
  await page.getByRole('radio',{name:'📝 학원 시험 테스트'}).check();
  await page.getByLabel('시작 UNIT').selectOption('3');await page.getByLabel('끝 UNIT').selectOption('4');
  await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
  assert.equal(await page.evaluate(()=>window.WAAdventure.read().testEconomy.draft.questions.every(q=>q.unit>=3&&q.unit<=4)),true);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('all practice modes honor selected UNIT range, parent PIN protects conversion settings',async()=>{
 const browser=await chromium.launch();try{
 const page=await browser.newPage();await page.goto(root+'/school.html');
 for(const key of ['match','sentence','speak'])await page.locator('.academy-games input[value="'+key+'"]').uncheck();
 const labels={meaning:'뜻 맞히기',listen:'듣고 단어 고르기',blank:'핵심 철자 찾기',write:'직접 철자 쓰기'};
 for(const mode of ['meaning','listen','blank','write','mix']){
 for(const [key,label] of Object.entries(labels))await page.getByRole('checkbox',{name:label,exact:true}).setChecked(mode==='mix'||key===mode);await page.getByLabel('시작 UNIT').selectOption('5');await page.getByLabel('끝 UNIT').selectOption('6');await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 assert.equal(await page.evaluate(()=>queue.every(q=>q.u>=5&&q.u<=6)),true);
 await page.getByRole('button',{name:'← 지도',exact:true}).click();
 }
 await page.goto(root+'/adventure.html?view=parent');await page.getByLabel('부모 PIN 설정',{exact:true}).fill('4729');await page.getByLabel('PIN 확인').fill('4729');await page.getByRole('button',{name:'부모 PIN 설정',exact:true}).click();
 await page.getByLabel('10포인트로 바꿀 보석 수').fill('200');await page.getByRole('button',{name:'전환 기준 저장'}).click();
 await page.waitForFunction(()=>window.WAAdventure.read().testEconomy.gemsPerExchange===200);
 await page.getByRole('button',{name:'부모 화면 잠그기'}).click();assert.equal(await page.getByRole('button',{name:'전환 기준 저장'}).count(),0);
 }finally{await browser.close();}
});

test('world map highlights academy; multiple games and selectable counts drive actual rounds',async()=>{
 const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(root);await page.getByRole('button',{name:'🗺️ 모험',exact:true}).click();
 const feature=page.locator('.academy-feature');assert.equal(await feature.isVisible(),true);
 assert.equal(await feature.getAttribute('href'),'school.html');
 await page.screenshot({path:'test-screens/worldmap-academy-mobile.png',fullPage:true});
 await feature.click();
 for(const label of ['듣고 단어 고르기','핵심 철자 찾기','단어·뜻 짝짓기','문장 듣고 뜻 고르기','철자 보고 말하기'])await page.getByRole('checkbox',{name:label,exact:true}).uncheck();
 await page.getByLabel('문제 수',{exact:false}).selectOption('15');
 await page.screenshot({path:'test-screens/practice-options-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 const round=await page.evaluate(()=>({count:queue.length,modes:queue.map(w=>w.practiceMode),ids:queue.map(w=>w.id)}));
 assert.equal(round.count,15);assert.equal(new Set(round.ids).size,15);
 assert.deepEqual([...new Set(round.modes)].sort(),['meaning','write']);
 assert.ok(Math.abs(round.modes.filter(m=>m==='meaning').length-round.modes.filter(m=>m==='write').length)<=1);
 // Finish the mixed round through the same checking path used by the visible controls.
 for(let i=0;i<15;i++){
   const answer=await page.evaluate(()=>queue[idx].practiceMode==='meaning'?queue[idx].k:queue[idx].w);
   if(await page.locator('#typed').count()){await page.locator('#typed').fill(answer);await page.locator('#submit').click();}
   else await page.locator('#choices').getByRole('button',{name:answer,exact:true}).click();
   await page.getByRole('button',{name:i===14?'결과 보기':'다음 문제',exact:true}).click();
 }
 assert.match(await page.locator('#app').innerText(),/15 \/ 15/);
 assert.match(await page.locator('#practice-combo-result').innerText(),/최고 콤보 15.*30개/);
 assert.equal(await page.evaluate(()=>WAAdventure.gems()),180);
 assert.equal(await page.evaluate(()=>window.WAAdventure.balance(window.WAAdventure.read())),0);
 await page.getByRole('button',{name:'모험 지도로 돌아가기'}).click();
 await page.getByLabel('끝 UNIT').selectOption('1');
 assert.equal(await page.getByLabel('문제 수',{exact:false}).inputValue(),'all');
 await page.getByRole('button',{name:'선택한 범위로 시작'}).click();assert.equal(await page.evaluate(()=>queue.length),10);
 await page.getByRole('button',{name:'← 지도',exact:true}).click();
 for(const label of ['뜻 맞히기','직접 철자 쓰기'])await page.getByRole('checkbox',{name:label,exact:true}).uncheck();
 await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 assert.equal(await page.locator('.academy-setup').isVisible(),true);
 assert.match(await page.locator('#academy-notice').innerText(),/하나 이상/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
 }finally{await browser.close();}
});

test('answer reveal gives no gems; practice pays gems; next daily mission persists and exchange spends combined balance',async()=>{
 const browser=await chromium.launch();try{
 const page=await browser.newPage();await page.goto(root+'/school.html');
 for(const label of ['뜻 맞히기','듣고 단어 고르기','핵심 철자 찾기','단어·뜻 짝짓기','문장 듣고 뜻 고르기','철자 보고 말하기'])await page.getByRole('checkbox',{name:label,exact:true}).uncheck();
 await page.getByLabel('문제 수',{exact:false}).selectOption('5');
 await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 await page.getByRole('button',{name:'모르겠어요 · 정답 확인'}).click();
 assert.equal(await page.evaluate(()=>window.WAAdventure.gems()),0);
 assert.equal(await page.locator('#typed').isDisabled(),true);
 await page.getByRole('button',{name:'다음 문제',exact:true}).click();
 const answer=await page.evaluate(()=>queue[idx].w);await page.locator('#typed').fill(answer);await page.locator('#submit').click();
 assert.equal(await page.evaluate(()=>window.WAAdventure.gems()),10);
 await page.goto(root+'/adventure.html');await page.getByRole('button',{name:'미션 시작',exact:true}).click();
 const answers=await page.evaluate(()=>window.WAAdventure.read().missions[window.WA2.day()].questions.map(q=>q.answer));
 for(let i=0;i<3;i++)await page.getByRole('button',{name:answers[i],exact:true}).click();
 await page.getByLabel('영어 철자').fill(answers[3]);await page.getByRole('button',{name:'확인',exact:true}).click();
 await page.getByRole('heading',{name:'오늘의 미션 완료'}).waitFor();
 assert.equal(await page.evaluate(()=>window.WAAdventure.gems()),50);
 await page.getByRole('button',{name:'다음 미션 계속하기'}).click();await page.reload();
 await page.getByRole('heading',{name:/1 \/ 4/}).waitFor();
 assert.equal(await page.evaluate(()=>window.WAAdventure.read().activeMissions[window.WA2.day()]),await page.evaluate(()=>window.WA2.day()+'#2'));
 const more=await page.evaluate(()=>{const s=window.WAAdventure.read();return s.missions[s.activeMissions[window.WA2.day()]].questions.map(q=>q.answer)});
 for(let i=0;i<3;i++)await page.getByRole('button',{name:more[i],exact:true}).click();
 await page.getByRole('button',{name:'모르겠어요 · 정답 확인'}).click();
 await page.reload();await page.getByRole('button',{name:'정답 확인했어요 · 다음으로'}).click();
 assert.equal(await page.evaluate(()=>window.WAAdventure.gems()),80);
 // Seed a further 20 earned gems to exercise mixed-source conversion with an exact 100 total.
 await page.evaluate(()=>window.WAAdventure.update(s=>{s.testEconomy.gems+=20;}));
 await page.getByRole('link',{name:'가족 보상 상점으로 가기'}).click();
 await page.getByRole('button',{name:'💎 보석을 10포인트로 전환'}).click();
 await page.getByRole('heading',{name:'⭐ 10 포인트',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.WAAdventure.gems()),0);
 assert.equal(await page.getByRole('button',{name:'💎 보석을 10포인트로 전환'}).isDisabled(),true);
 for(const [name,price] of [['용돈 1,000원','100'],['고양이 카페','2,000'],['놀이공원','4,000']]) {
   const card=page.locator('.shop-grid article').filter({has:page.getByRole('heading',{name,exact:true})});assert.match(await card.innerText(),new RegExp(price));
 }
 }finally{await browser.close();}
});

test('twenty-question matching rounds score pairs once, persist errors and expose immediate review',async()=>{
 const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.addInitScript(()=>{
   window.matchedWords=[];window.audioRequests=[];
   speechSynthesis.speak=u=>window.matchedWords.push(u.text);
   const original=HTMLMediaElement.prototype.play;
   HTMLMediaElement.prototype.play=function(){window.audioRequests.push(this.src);return original.call(this);};
 });
 await page.goto(root+'/school.html');
 assert.equal(await page.getByLabel('문제 수',{exact:false}).inputValue(),'20');
 assert.equal(await page.locator('.academy-games input:checked').count(),7);
 for(const key of ['meaning','listen','blank','write','match','sentence','speak'])await page.locator('.academy-games input[value="'+key+'"]').uncheck();
 await page.getByRole('checkbox',{name:'단어·뜻 짝짓기',exact:true}).check();
 await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 assert.equal(await page.evaluate(()=>queue.length),20);
 let first=true;
 for(let round=0;round<4;round++){
   const ids=await page.locator('.pair-column').first().locator('button').evaluateAll(bs=>bs.map(b=>b.dataset.wordId));
   assert.equal(ids.length,5);
   const left=page.locator('.pair-column').first(),right=page.locator('.pair-column').last();
   if(first){
     await left.locator('[data-word-id="'+ids[0]+'"]').click();await right.locator('[data-word-id="'+ids[1]+'"]').click();
     assert.equal(await page.evaluate(()=>window.WAAdventure.gems()),0);first=false;
   }
   for(const id of ids){await left.locator('[data-word-id="'+id+'"]').click();await right.locator('[data-word-id="'+id+'"]').click();}
   assert.equal(await page.locator('.pair-column button:disabled').count(),10);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
   if(round===0)await page.screenshot({path:'test-screens/matching-mobile.png',fullPage:true});
   await page.getByRole('button',{name:round===3?'결과 보기':'계속하기',exact:true}).click();
 }
 assert.match(await page.locator('#app').innerText(),/19 \/ 20/);
 assert.equal(await page.evaluate(()=>window.WAAdventure.gems()),220);
 assert.equal(await page.evaluate(()=>matchedWords.length),20);
 assert.equal(await page.evaluate(()=>audioRequests.some(src=>src.includes('sound_garage-cat-meow'))),false);
 assert.equal(await page.evaluate(()=>audioRequests.some(src=>src.includes('tanweraman-angry-cat'))),true);
 await page.reload();await page.getByRole('button',{name:'오답 1개 바로 복습',exact:true}).click();
 assert.equal(await page.evaluate(()=>queue.length),1);
 const correct=await page.evaluate(()=>queue[0].k);await page.locator('#choices').getByRole('button',{name:correct,exact:true}).click();
 await page.getByRole('button',{name:'결과 보기',exact:true}).click();await page.reload();
 assert.equal(await page.locator('.review-callout').count(),0);
 }finally{await browser.close();}
});

test('sentence listening auto-speaks full sentences, slow replay, scoring and offline mode',async()=>{
 const browser=await chromium.launch();try{
 const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();
 await page.addInitScript(()=>{window.spoken=[];speechSynthesis.speak=u=>window.spoken.push({text:u.text,rate:u.rate});});
 await page.goto(root+'/school.html');
 for(const key of ['meaning','listen','blank','write','match','sentence','speak'])await page.locator('.academy-games input[value="'+key+'"]').uncheck();
 await page.getByRole('checkbox',{name:'문장 듣고 뜻 고르기',exact:true}).check();
 await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 assert.equal(await page.evaluate(()=>queue.every(w=>w.u<=2&&WAPracticeSentence(w))),true);
 assert.equal(await page.evaluate(()=>queue.length),7);
 let expected=await page.evaluate(()=>WAPracticeSentence(queue[idx]));
 assert.equal(await page.evaluate(()=>spoken[0].text),expected.en);
 assert.equal(await page.evaluate(()=>spoken[0].rate),1);
 assert.equal(await page.locator('#practice-game details p').isVisible(),false);
 await page.getByRole('button',{name:'🐢 느리게 듣기 · 0.5배속'}).click();assert.ok(Math.abs(await page.evaluate(()=>spoken.at(-1).rate)-0.5)<0.0001);
 assert.equal(await page.evaluate(()=>spoken.at(-1).text),expected.en);
 await page.getByRole('button',{name:'🔊 다시 듣기',exact:true}).click();assert.equal(await page.evaluate(()=>spoken.at(-1).rate),1);
 await page.getByRole('button',{name:'🐢 느리게 듣기 · 0.5배속'}).click();assert.equal(await page.evaluate(()=>spoken.at(-1).rate),0.5);
 await page.screenshot({path:'test-screens/sentence-listening-mobile.png',fullPage:true});
 await page.locator('.sentence-choices').getByRole('button',{name:expected.ko,exact:true}).click();
 assert.equal(await page.evaluate(()=>WAAdventure.gems()),10);
 await page.getByRole('button',{name:'계속하기',exact:true}).click();
 expected=await page.evaluate(()=>WAPracticeSentence(queue[idx]));
 await page.locator('.sentence-choices button').filter({hasNotText:expected.ko}).first().click();
 assert.equal(await page.evaluate(()=>WAAdventure.gems()),10);
 assert.equal(await page.evaluate(()=>weak().length),1);
 await page.evaluate(()=>navigator.serviceWorker.ready);await context.setOffline(true);
 await page.reload();assert.equal(await page.locator('.review-callout').count(),1);
 for(const key of ['meaning','listen','blank','write','match','sentence','speak'])await page.locator('.academy-games input[value="'+key+'"]').uncheck();
 await page.getByRole('checkbox',{name:'문장 듣고 뜻 고르기',exact:true}).check();
 await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 assert.equal(await page.locator('.sentence-choices button').count(),4);
 }finally{await browser.close();}
});

test('combo milestones pay once per round even after a wrong answer',async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage();
  await page.goto(root+'/school.html');
  const earned=await page.evaluate(()=>{
   pool=W;
   begin(W.slice(0,20));
   for(let i=0;i<3;i++) window.waPracticeAnswer(true);
   window.waPracticeAnswer(false);
   for(let i=0;i<20;i++) window.waPracticeAnswer(true);
   result();
   return WAAdventure.gems();
  });
  assert.equal(earned,275);
  assert.match(await page.locator('#practice-combo-result').innerText(),/최고 콤보 20.*45개/);
  await page.getByRole('button',{name:'새 문제로 계속 연습'}).click();
  assert.match(await page.locator('#practice-combo').innerText(),/0콤보.*3문제 더/);
 } finally {await browser.close();}
});
