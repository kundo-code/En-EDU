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
 await page.locator('.academy-books').click();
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
 await page.locator('.academy-books').click();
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

test('speech diagnostics: Safari and standalone, PIN, alternate transcripts, metrics and privacy controls',async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:360,height:800},userAgent:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'});
  page.setDefaultTimeout(4500);
  await page.addInitScript(()=>{window.SpeechRecognition=class{start(){window.rec=this}abort(){}}});
  await page.goto(root+'/school.html');
  await page.evaluate(()=>{
    pool=W;begin([{...W[0],practiceMode:'speak'}]);
    const mic=()=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='🎤 말하기 시작').click();
    mic();rec.onerror({error:'not-allowed'});
    mic();rec.onresult({results:[Object.assign([{transcript:'a toaster'}],{isFinal:true})]});
    mic();rec.onspeechend();rec.onresult({results:[Object.assign([{transcript:'poster boy'},{transcript:'a poster'}],{isFinal:true})]});
    Object.defineProperty(navigator,'standalone',{value:true});
    unit(1);
  });
  await page.locator('.unit-reveal').click();
  await page.locator('.unit-word-actions button:last-child').first().click();
  await page.evaluate(()=>rec.onerror({error:'network'}));
  const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('wa-speech-v29')));
  assert.deepEqual(rows.map(r=>r.code),['network','match','mismatch','not-allowed']);
  assert.equal(rows[0].mode,'UNIT 단어장');assert.equal(rows[0].env,'홈 화면 PWA');
  assert.equal(rows[1].env,'Safari');assert.equal(rows[1].heard,'poster boy');
  assert.equal(rows[1].accepted,'a poster');assert.ok(Number.isFinite(rows[1].after));
  assert.equal(rows[2].after,null);
  await page.getByRole('button',{name:'📊 부모'}).click();
  await page.getByRole('link',{name:'🎙️ 음성 인식 진단'}).click();
  const report=page.locator('#speech-report');
  assert.equal(await report.count(),0);
  await page.getByLabel('부모 PIN 설정',{exact:true}).fill('4729');await page.getByLabel('PIN 확인').fill('4729');
  await page.getByRole('button',{name:'부모 PIN 설정',exact:true}).click();
  assert.match(await report.innerText(),/25%/);
  await page.getByLabel('실행 환경').selectOption('Safari');
  assert.match(await report.innerText(),/33%/);
  assert.match(await report.innerText(),/poster boy/);
  assert.equal(await report.locator('article').count(),3);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:'test-screens/speech-mobile.png',fullPage:true});
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByText('CSV 저장',{exact:true}).click()]);
  const csv=require('node:fs').readFileSync(await download.path(),'utf8');
  assert.match(csv,/a toaster/);assert.doesNotMatch(csv,/network/);
  await page.getByText('자동 기록 끄기').click();
  await page.evaluate(()=>WASpeechLog.begin({w:'test'},'test').finish('network'));
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('wa-speech-v29')).length),4);
  await page.getByText('부모 화면 잠그기').click();
  assert.equal(await report.count(),0);
  await page.getByLabel('부모 PIN 입력',{exact:true}).fill('4729');
  await page.getByRole('button',{name:'부모 PIN 입력',exact:true}).click();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByText('이 환경 원본 삭제').click();
  await page.waitForFunction(()=>!localStorage.getItem('wa-speech-v29'));
  assert.ok(await page.evaluate(()=>!!WAAdventure.read().pin));
 }finally{await browser.close();}
});

test('speech diagnostic timeout, cancellation and blocked storage never prevent progress',async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage();
  page.setDefaultTimeout(4000);
  await page.goto(root+'/school.html');
  const codes=await page.evaluate(()=>{
    window.SpeechRecognition=class{start(){window.rec=this}abort(){}};
    const native=window.setTimeout;
    window.setTimeout=(f,t,...args)=>t===9000?(window.expire=f,0):native(f,t,...args);
    pool=W;begin(W.slice(0,2).map(w=>({...w,practiceMode:'speak'})));
    const press=t=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes(t)).click();
    press('말하기 시작');expire();
    press('말하기 시작');rec.onerror({error:'no-speech'});
    press('말하기 시작');rec.onend();
    press('말하기 시작');press('건너뛰기');
    return JSON.parse(localStorage.getItem('wa-speech-v29')).map(r=>r.code);
  });
  assert.deepEqual(codes,['cancelled','no-result','no-speech','timeout']);
  await page.evaluate(()=>{
    const save=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(k==='wa-speech-v29')throw Error('quota');return save.call(this,k,v)};
  });
  await page.getByRole('button',{name:'🎤 말하기 시작'}).click();
  await page.evaluate(()=>rec.onresult({results:[[{transcript:'draw'}]]}));
  await page.getByRole('button',{name:'결과 보기'}).click();
  assert.match(await page.locator('#app').innerText(),/1 \/ 1 정답/);
 }finally{await browser.close();}
});

test('parent compares isolated Safari and PWA logs via V2.9 CSV, deduplicates and clears copies only',async()=>{
 const browser=await chromium.launch();
 try{
  const setup=async(env,codes)=>{
    const p=await browser.newPage({viewport:{width:360,height:800},userAgent:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'});
    p.setDefaultTimeout(4500);
    if(env!=='Safari')await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
    await p.goto(root+'/adventure.html?view=parent&report=speech');
    await p.evaluate(({env,codes})=>{
      const items=codes.map((code,i)=>({at:Date.now()-i*1000,env,mode:i===2?'UNIT 단어장':'자유 연습',book:'Junior 1',unit:'1',word:i===2?'to draw':'a poster',heard:'a, "poster"',accepted:code==='match'?'a poster':'',partial:false,code,ms:env==='Safari'?1200:1700,after:code==='match'?200:null}));
      localStorage.setItem('wa-speech-v29',JSON.stringify(items));
    },{env,codes});
    await p.getByLabel('부모 PIN 설정',{exact:true}).fill('4729');await p.getByLabel('PIN 확인').fill('4729');
    await p.getByRole('button',{name:'부모 PIN 설정',exact:true}).click();
    await p.locator('#speech-report').waitFor();
    return p;
  };
  const safari=await setup('Safari',['match','match','mismatch']);
  const pwa=await setup('홈 화면 PWA',['match','network','timeout']);
  const [file]=await Promise.all([pwa.waitForEvent('download'),pwa.getByText('이 기기 CSV 저장').click()]);
  const picker=safari.locator('#speech-report input[type=file]');
  const panel=safari.locator('.compare');
  const status=safari.locator('.transfer [role=status]');
  assert.match(await panel.innerText(),/—/);
  const path=await file.path();
  await picker.setInputFiles(path);
  await status.getByText(/추가 3건/).waitFor();
  assert.match(await panel.innerText(),/66.7%/);assert.match(await panel.innerText(),/33.3%/);
  assert.match(await panel.innerText(),/0.50초/);
  assert.match(await panel.innerText(),/공통 단어 2개/);
  await panel.locator('summary').click();
  assert.equal(await panel.locator('details tbody tr').count(),2);
  assert.equal(await safari.locator('#speech-report article').count(),6);
  assert.match(await safari.locator('#speech-report').innerText(),/a, "poster"/);
  await safari.screenshot({path:'test-screens/comparison.png'});
  await picker.setInputFiles(path);await status.getByText(/중복 제외 3건/).waitFor();
  await picker.setInputFiles({name:'incorrect.csv',mimeType:'text/csv',buffer:Buffer.from('not a record')});
  await status.getByText(/원본 CSV/).waitFor();
  await safari.getByLabel('학습 방식').selectOption('자유 연습');
  assert.match(await panel.innerText(),/100.0%/);assert.match(await panel.innerText(),/50.0%/);
  await safari.setViewportSize({width:320,height:760});
  assert.ok(await safari.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await safari.reload();
  assert.equal(await panel.count(),0);
  await safari.getByLabel('부모 PIN 입력',{exact:true}).fill('4729');
  await safari.getByRole('button',{name:'부모 PIN 입력',exact:true}).click();
  await panel.waitFor();
  assert.equal(await safari.locator('#speech-report article').count(),6);
  safari.once('dialog',d=>d.accept());
  await safari.getByText('가져온 기록만 삭제').click();
  await safari.waitForFunction(()=>!localStorage.getItem('wa-speech-v29-comparison'));
  for(const page of [safari,pwa])assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('wa-speech-v29')).length),3);
 }finally{await browser.close();}
});

test('mobile cards, wallet, single-line unit labels and visual histories',async()=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}});
  p.setDefaultTimeout(4000);
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  const shot=name=>p.screenshot({path:'test-screens/'+name+'.png'});
  const fit=async selector=>{
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
    const errors=await p.locator(selector).evaluateAll(nodes=>nodes.filter(b=>b.clientWidth&&(b.scrollWidth>b.clientWidth+1||getComputedStyle(b).whiteSpace!=='nowrap')).map(b=>b.textContent));
    assert.deepEqual(errors,[]);
  };
  await p.goto(root+'/school.html');
  for(const width of [320,375,390,430]){
    await p.setViewportSize({width,height:844});
    await fit('.academy-shortcuts button,.academy-exchange');
    await p.locator('.academy-books').click();
    await fit('.academy-map button');
    await click('← 학원마을 지도');
  }
  await p.setViewportSize({width:375,height:812});
  await click('선택 범위 단어 카드');
  await fit('.range-card button');
  const edges=await p.locator('.range-card').evaluateAll(rows=>rows.map(row=>{
    const a=row.firstChild.getBoundingClientRect(),b=row.lastChild.getBoundingClientRect();
    return [b.x-a.right,b.right];
  }));
  assert.equal(edges.length,20);
  assert.ok(edges.every(([gap,x])=>gap>=12&&x===edges[0][1]));
  await shot('range-cards');
  await click('← 학원마을 지도');
  await p.evaluate(async()=>{
    state.stats[W[0].id]={right:3,wrong:1,recovered:false};
    await WAAdventure.update(s=>{
      s.testEconomy.gems=391;
      s.testEconomy.tests=[1,3,2,4,5,4,5,1].map((score,i)=>({
        completedAt:Date.now()-(8-i)*86400000,from:1,to:2,score,retry:i===7,gems:0,
        questions:Array(5).fill({}),results:Array.from({length:5},(_,n)=>({correct:n<score,prompt:'그리다',value:'draw',answer:'draw'}))
      }));
    });
  });
  await click('연습 학습 기록');
  assert.equal(await p.locator('.record-ring').innerText(),'75%');
  assert.match(await p.locator('.record-row').nth(1).innerText(),/미학습/);
  await shot('practice-summary');
  await click('← 학원마을 지도');await click('테스트 기록');
  assert.equal(await p.locator('.record-ring').innerText(),'69%');
  assert.equal(await p.locator('.record-chart>div').count(),7);
  await shot('test-summary');
  await p.locator('.record-row button').first().click();
  await p.getByRole('heading',{name:'테스트 결과',exact:true}).waitFor();
  await p.goto(root+'/adventure.html?view=shop');
  await fit('.shop-wallet>button,.shop-wallet>a');
  const one=await p.locator('.shop-wallet>button').boundingBox(),two=await p.locator('.shop-wallet>a').boundingBox();
  assert.ok(one.width===two.width&&two.y>=one.y+one.height+8);
  await p.locator('.shop-wallet').scrollIntoViewIfNeeded();await shot('shop-actions');
  for(const path of ['school','phonics','smart','adventure']){
    await p.goto(root+'/'+path+'.html');
    assert.equal(await p.getByText('← 학습 앱 홈',{exact:true}).count(),0);
    assert.equal(await p.locator('.wa-main button').count(),4);
  }
 }finally{await browser.close();}
});

test('book map has its own URL, back navigation and full-width shortcut above shop',async()=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({viewport:{width:375,height:812}});
  p.setDefaultTimeout(5000);
  await p.goto(root+'/school.html');
  assert.equal(await p.locator('.academy-map').count(),0);
  const link=p.locator('.academy-books');
  const a=await link.boundingBox(), b=await p.locator('.academy-books + .academy-exchange').boundingBox();
  assert.ok(a.width===b.width && a.y+a.height<b.y);
  assert.notEqual(await link.evaluate(n=>getComputedStyle(n).boxShadow),'none');
  await link.click();
  assert.match(p.url(),/#books$/);
  await p.reload();
  assert.equal(await p.locator('.academy-setup').count(),0);
  await p.locator('.academy-map details[open] button').first().click();
  await p.locator('.unit-word-table').waitFor();
  await p.goBack();
  await p.locator('.academy-map').waitFor();
  await p.goBack();
  await p.locator('.academy-shortcuts').waitFor();
 }finally{await browser.close();}
});

test('touch feedback fires once per tap and respects saved preference',async()=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({hasTouch:true});
  p.setDefaultTimeout(4000);
  await p.addInitScript(()=>{
   window.pulses=[];
   Object.defineProperty(navigator,'vibrate',{value:ms=>{pulses.push(ms);return true;}});
  });
  await p.goto(root+'/school.html');
  await p.locator('.academy-books').tap();
  assert.deepEqual(await p.evaluate(()=>pulses),[15]);
  await p.locator('#wa-audio-settings summary').tap();
  await p.getByLabel('버튼 진동').uncheck();
  await p.reload();
  await p.locator('.academy-map details[open] button').first().tap();
  assert.deepEqual(await p.evaluate(()=>pulses),[]);
 }finally{await browser.close();}
});

test('without vibration API a tap gives visual feedback and navigation still works',async()=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({hasTouch:true,reducedMotion:'no-preference'});
  p.setDefaultTimeout(4000);
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'vibrate',{value:undefined});
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(...args){
      if(this.matches('.academy-books'))window.duration=args[1];
      return animate.apply(this,args);
    };
  });
  await p.goto(root+'/school.html');
  assert.equal(await p.getByLabel('버튼 진동').count(),0);
  await p.locator('.academy-books').tap();
  await p.locator('.academy-map').waitFor();
  assert.equal(await p.evaluate(()=>window.duration),120);
 }finally{await browser.close();}
});
