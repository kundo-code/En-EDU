const {test}=require('node:test');const assert=require('node:assert/strict');const {mkdirSync}=require('node:fs');const {chromium}=require('playwright');
const root=process.env.WA_TEST_URL||'http://127.0.0.1:8000';
test('mobile academy: range selection, autosave, wrong-answer retry, conversion and offline resume',async()=>{
 const browser=await chromium.launch();
 try{
  mkdirSync('test-screens',{recursive:true});const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(root+'/school.html');
  await page.getByLabel('시작 UNIT').selectOption('1');await page.getByLabel('끝 UNIT').selectOption('2');
  await page.screenshot({path:'test-screens/academy-map-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
  assert.equal(await page.locator('.test-paper input').count(),15);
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
  assert.match(await page.locator('#app').innerText(),/14 \/ 15/);
  assert.equal(await page.evaluate(()=>window.WAAdventure.read().testEconomy.gems),140);
  await page.getByRole('button',{name:'틀린 문제 다시 연습'}).click();await page.locator('#answer-0').fill('excited');
  await page.getByRole('button',{name:'모두 제출하고 채점하기'}).click();
  await page.getByRole('heading',{name:'테스트 결과'}).waitFor();
  assert.equal(await page.evaluate(()=>window.WAAdventure.read().testEconomy.gems),140);
  await page.getByRole('link',{name:'가족 보상 상점으로 가기'}).click();
  await page.getByRole('button',{name:'💎 보석을 10포인트로 전환'}).click();
  await page.getByRole('heading',{name:'⭐ 10 포인트',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.WAAdventure.read().testEconomy.gems),40);
  assert.equal(await page.getByRole('button',{name:'💎 보석을 10포인트로 전환'}).isDisabled(),true);
  await page.screenshot({path:'test-screens/academy-wallet-mobile.png',fullPage:true});
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await context.setOffline(true);await page.goto(root+'/school.html');
  await page.getByLabel('시작 UNIT').selectOption('3');await page.getByLabel('끝 UNIT').selectOption('4');
  await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
  assert.equal(await page.evaluate(()=>window.WAAdventure.read().testEconomy.draft.questions.every(q=>q.unit>=3&&q.unit<=4)),true);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('all practice modes honor selected UNIT range, parent PIN protects conversion settings',async()=>{
 const browser=await chromium.launch();try{
 const page=await browser.newPage();await page.goto(root+'/school.html');
 for(const mode of ['meaning','listen','blank','write','mix']){
 await page.getByLabel('게임 방식').selectOption(mode);await page.getByLabel('시작 UNIT').selectOption('5');await page.getByLabel('끝 UNIT').selectOption('6');await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 assert.equal(await page.evaluate(()=>queue.every(q=>q.u>=5&&q.u<=6)),true);
 await page.getByRole('button',{name:'← 지도',exact:true}).click();
 }
 await page.goto(root+'/adventure.html?view=parent');await page.getByLabel('부모 PIN 설정',{exact:true}).fill('4729');await page.getByLabel('PIN 확인').fill('4729');await page.getByRole('button',{name:'부모 PIN 설정',exact:true}).click();
 await page.getByLabel('10포인트로 바꿀 테스트 보석 수').fill('200');await page.getByRole('button',{name:'전환 기준 저장'}).click();
 await page.waitForFunction(()=>window.WAAdventure.read().testEconomy.gemsPerExchange===200);
 await page.getByRole('button',{name:'부모 화면 잠그기'}).click();assert.equal(await page.getByRole('button',{name:'전환 기준 저장'}).count(),0);
 }finally{await browser.close();}
});
