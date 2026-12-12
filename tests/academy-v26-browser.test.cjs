const {test}=require('node:test');const assert=require('node:assert/strict');const {chromium}=require('playwright');
const root=process.env.WA_TEST_URL||'http://127.0.0.1:8000';
test('grouped map, original spellings, blank exam submission and custom upload mapping',async()=>{
 const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(root+'/school.html');
 assert.equal(await page.locator('#app > section').first().getAttribute('class'),'panel academy-shortcuts');
 const review=await page.getByRole('button',{name:'연습 오답 복습',exact:true}).boundingBox();
 const exchange=await page.getByRole('link',{name:/가족 상점에서 포인트로 전환/}).boundingBox();
 assert.ok(review && exchange && exchange.y>=review.y+review.height && exchange.width>review.width*2);
 await page.locator('.academy-map details').filter({has:page.locator('summary',{hasText:'Junior'})}).getByRole('button',{name:'UNIT 3 · 10단어',exact:true}).click();
 assert.equal(await page.locator('.unit-word-table tbody tr').count(),10);assert.match(await page.locator('.unit-word-table').innerText(),/to call/);assert.match(await page.locator('.unit-word-table').innerText(),/~라고 하다/);
 await page.getByRole('button',{name:'스펠링 전체 가리기'}).click();
 assert.doesNotMatch(await page.locator('.unit-word-table').innerText(),/to call/);
 assert.match(await page.locator('.unit-word-table').innerText(),/~라고 하다/);
 await page.getByRole('button',{name:'뜻 전체 가리기'}).click();
 assert.doesNotMatch(await page.locator('.unit-word-table').innerText(),/~라고 하다/);
 await page.getByRole('button',{name:'스펠링 전체 보이기'}).click();
 assert.match(await page.locator('.unit-word-table').innerText(),/to call/);
 await page.evaluate(()=>{window.SpeechRecognition=class {
  start(){this.onresult({results:[[{transcript:'to call'}]]});}
  abort(){}
 };});
 await page.getByRole('button',{name:'품사 전체 가리기'}).click();
 assert.equal(await page.locator('.unit-word-controls [aria-pressed=true]').count(),2);
 assert.equal(await page.locator('[data-word-field=pos] span:first-child').first().isVisible(),false);
 await page.getByRole('button',{name:'품사 전체 보이기'}).click();
 await page.getByRole('button',{name:/듣기 · 말하기 열기/}).click();
 const callRow=page.locator('.unit-word-table tr').filter({hasText:'to call'});
 const listen=await callRow.getByRole('button',{name:'🔊 듣기'}).boundingBox();
 const mic=callRow.getByRole('button',{name:'🎤 말하기'});
 assert.ok((await mic.boundingBox()).x>=listen.x+listen.width);
 await mic.click();
 assert.equal(await callRow.getByRole('status').innerText(),'잘 말했어요!');
 assert.equal(await page.evaluate(()=>WAAdventure.gems()),0);
 await page.getByRole('button',{name:'← 학원마을 지도',exact:true}).click();
 await page.getByLabel('교재 선택',{exact:true}).selectOption('Basic 3');
 await page.getByRole('radio',{name:'📝 학원 시험 테스트'}).check();await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 const count=await page.locator('.test-paper input').count();assert.ok(count>0);
 await page.getByRole('button',{name:'모두 제출하고 채점하기'}).click();
 await page.getByRole('heading',{name:'테스트 결과',exact:true}).waitFor();
 assert.equal(await page.locator('.test-review.wrong').count(),count);assert.match(await page.locator('#app').innerText(),/미응답/);
 await page.getByRole('button',{name:'틀린 문제 다시 연습'}).click();assert.equal(await page.locator('.test-paper input').count(),count);
 await page.goto(root+'/library.html');await page.getByLabel('교재 / 학원').fill('Juniar 2');await page.getByLabel('UNIT',{exact:true}).fill('4');await page.locator('#entry').fill('to explore : 탐험하다');await page.getByRole('button',{name:'검수 완료 · 저장'}).click();
 await page.goto(root+'/school.html');await page.getByLabel('교재 선택',{exact:true}).selectOption('Junior 2');
 await page.locator('.academy-map details').filter({has:page.locator('summary',{hasText:'Junior'})}).getByRole('button',{name:'UNIT 4 · 1단어',exact:true}).click();
 assert.match(await page.locator('.unit-word-table').innerText(),/to explore/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('speaking success, permission denial and unsupported-browser fallback',async()=>{
 const browser=await chromium.launch();try{
 const page=await browser.newPage();await page.addInitScript(()=>{window.SpeechRecognition=class{start(){window.testRecognition=this;}abort(){window.testStopped=true;}};});
 await page.goto(root+'/school.html');
 await page.evaluate(()=>{
  pool=W;
  begin(['a poster','to draw','to find','a nest','to welcome'].map(display=>({...W.find(word=>word.display===display),practiceMode:'write'})));
 });
 for(const [index,word] of ['a poster','to draw','to find','a nest','to welcome'].entries()){
  await page.locator('#typed').fill(word);
  await page.locator('#submit').click();
  assert.match(await page.locator('#feedback').innerText(),/정답/);
  await page.getByRole('button',{name:index===4?'결과 보기':'다음 문제',exact:true}).click();
 }
 assert.match(await page.locator('#app').innerText(),/5 \/ 5/);
 await page.evaluate(()=>{pool=W;begin([{...W[0],practiceMode:'speak'}]);});
 await page.getByRole('button',{name:'🎤 말하기 시작'}).click();
 await page.evaluate(()=>{
  const result=[{transcript:'a toaster'}];result.isFinal=true;
  window.testRecognition.onresult({results:[result]});
 });
 assert.equal(await page.getByRole('button',{name:'🎤 말하기 시작'}).isEnabled(),true);
 await page.getByRole('button',{name:'건너뛰기 · 채점 없이 다음'}).click();
 assert.match(await page.locator('#app').innerText(),/채점한 문제 없음 · 건너뜀 1/);
 await page.evaluate(()=>begin(W.slice(0,2).map(w=>({...w,practiceMode:'speak'}))));
 await page.getByRole('button',{name:'건너뛰기 · 채점 없이 다음'}).click();
 await page.getByRole('button',{name:/아직 어려워요/}).click();
 await page.getByRole('button',{name:'결과 보기',exact:true}).click();
 assert.match(await page.locator('#app').innerText(),/0 \/ 1 정답 · 건너뜀 1/);

 await page.evaluate(()=>{pool=W;begin([{...W[0],practiceMode:'speak'}]);});await page.getByRole('button',{name:'🎤 말하기 시작'}).click();
 await page.evaluate(()=>window.testRecognition.onerror({error:'not-allowed'}));assert.match(await page.locator('#practice-game').innerText(),/마이크 권한/);
 await page.getByRole('button',{name:'🎤 말하기 시작'}).click();await page.evaluate(()=>window.testRecognition.onresult({results:[[{transcript:'a poster'}]]}));
 assert.match(await page.locator('#practice-game').innerText(),/잘 말했어요/);assert.equal(await page.evaluate(()=>state.stats[0].right),2);
 await page.evaluate(()=>{delete window.SpeechRecognition;window.webkitSpeechRecognition=undefined;pool=W;begin([{...W[1],practiceMode:'speak'}]);});
 assert.equal(await page.getByRole('button',{name:'🎤 말하기 시작'}).isDisabled(),true);assert.match(await page.locator('#practice-game').innerText(),/지원하지/);
 }finally{await browser.close();}
});
test('OCR preview imports multiple UNITs atomically and retains unknown lines for review',async()=>{
 const browser=await chromium.launch();try{
 const page=await browser.newPage();await page.goto(root+'/library.html');
 await page.evaluate(()=>{
  window.Tesseract={createWorker:async()=>({setParameters:async()=>{},terminate:async()=>{},recognize:async()=>({data:{text:'Basic 3\nUNIT 1\nto giggle : 피식 웃다\nUNIT 2\na land : 나라'}})})};
 });
 const png=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=400;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,400,400);return c.toDataURL('image/png').split(',')[1];}),'base64');
 await page.locator('#photo').setInputFiles({name:'vocab.png',mimeType:'image/png',buffer:png});await page.waitForFunction(()=>!document.getElementById('save').disabled);assert.match(await page.locator('#status').innerText(),/인식 후보/);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('wa-custom-v15')||'{"words":[]}').words.length),0);
 await page.locator('#entry').fill('BOOK: Basic 3\nUNIT 1\nto giggle : 피식 웃다\nUNIT 2\na land : 나라');await page.getByRole('button',{name:'검수 완료 · 저장'}).click();
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('wa-custom-v15')).words.map(w=>w.u)),['1','2']);
 }finally{await browser.close();}
});

test('home reward shop sits inside the profile under the mission chest and lists the book at 800 points',async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(root+'/index.html#home');
  const shop=page.getByRole('link',{name:/가족 보상 상점/});
  const card=await shop.boundingBox();
  const chest=await page.locator('#wa-growth').boundingBox();
  const mission=await page.locator('#wa-growth summary').boundingBox();
  assert.ok(card && chest && mission && card.y>=mission.y+mission.height && card.y+card.height<=chest.y+chest.height);
  assert.equal(await page.locator('#wa-growth .wa-info').getByRole('link',{name:/가족 보상 상점/}).count(),1);
  await shop.click();
  const book=page.getByText('갖고 싶은 책 한 권',{exact:true});
  await book.waitFor();
  assert.equal(await page.evaluate(()=>window.WAAdventure.read().rewards.find(item=>item.id==='family-v1-book').cost*10),800);
 } finally {await browser.close();}
});

test('all UNIT labels, independent masks, slide controls, toolbar and game focus',async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:360,height:800}});
  await page.goto(root+'/school.html');
  const result=await page.evaluate(()=>{
    const rows=[];
    for(const book of WAAcademyBooks){
      const select=document.querySelector('#app select[aria-label="교재 선택"]');
      select.value=book.name;
      select.dispatchEvent(new Event('change'));
      for(const u of new Set(book.words.map(w=>w.u))){
        unit(u);
        rows.push(...Array.from(document.querySelectorAll('[data-word-field=pos]'),c=>c.firstChild.textContent));
      }
      home();
    }
    unit(1);
    return rows;
  });
  assert.equal(result.length,360);
  assert.ok(result.every(label=>/^(n|v|adj|adv|prep|pron|det)\.$/.test(label)));
  assert.equal(await page.locator('.wa-toolbar .wa-return').count(),1);
  assert.equal(await page.locator('.wa-toolbar #wa-audio-settings > summary').count(),1);
  for(const name of ['스펠링','뜻','품사'])await page.getByRole('button',{name:name+' 전체 가리기'}).click();
  assert.equal(await page.locator('.unit-word-controls [aria-pressed=true]').count(),3);
  assert.equal(await page.locator('[data-word-field] span:first-child:visible').count(),0);
  await page.getByRole('button',{name:'뜻 전체 보이기'}).click();
  assert.equal(await page.locator('.unit-word-controls [aria-pressed=true]').count(),2);
  for(const width of [320,360,390,768]){
    await page.setViewportSize({width,height:800});
    const scroll=page.locator('#unit-scroll');
    const widths=await scroll.locator('th').evaluateAll(cols=>cols.map(c=>c.getBoundingClientRect().width));
    assert.ok(widths[2]<=42 && widths[0]>widths[2]*2 && widths[1]>widths[2]*2);
    assert.ok(await scroll.evaluate(e=>e.scrollLeft===0&&e.scrollWidth>e.clientWidth));
    await page.locator('.unit-reveal').click();
    assert.ok(await scroll.evaluate(e=>e.scrollLeft>100&&document.documentElement.scrollWidth<=innerWidth));
    await page.locator('.unit-reveal').click();
  }
  await page.evaluate(()=>{pool=W;begin([{...W[0],practiceMode:'speak'}]);});
  assert.equal(await page.locator('.wa-companion').isVisible(),false);
  assert.equal(await page.locator('.wa-toolbar').getByRole('button',{name:'← 지도'}).count(),1);
 }finally{await browser.close();}
});

test('game toolbar keeps all four destinations and audio settings on mobile',async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:320,height:760}});
  page.setDefaultTimeout(5000);
  const buttons=page.locator('.wa-toolbar .wa-main button');
  const gear=page.locator('#wa-audio-settings > summary');
  const check=async()=>{
   assert.deepEqual(await buttons.allTextContents(),['🏠 홈','🗺️ 모험','📚 단어장','📊 부모']);
   assert.ok(await gear.isVisible());
   assert.ok(await buttons.evaluateAll(nodes=>nodes.every(n=>n.offsetWidth>=44&&n.offsetHeight>=44&&n.scrollWidth<=n.clientWidth)&&document.documentElement.scrollWidth<=innerWidth));
  };
  for(const path of ['index','smart','phonics','library','adventure','school']){
    await page.goto(root+'/'+path+'.html');
    await check();
  }
  for(const mode of ['meaning','listen','blank','write','match','sentence','speak']){
   await page.evaluate(mode=>{
     pool=W;begin(W.filter(w=>mode!=='sentence'||WAPracticeSentence(w)).slice(0,5).map(w=>({...w,practiceMode:mode})));
   },mode);
   await check();
   await gear.click();
   assert.ok(await page.getByLabel('배경 음악 켜기').isVisible());
   await gear.click();
  }
  for(const [i,target] of ['home','map','library','parent'].entries()){
    await page.goto(root+'/school.html');
    await page.evaluate(()=>{pool=W;begin([{...W[0],practiceMode:'speak'}]);});
    await buttons.nth(i).click();
    await page.locator('[data-page="'+target+'"]').waitFor({state:'visible'});
  }
 }finally{await browser.close();}
});
