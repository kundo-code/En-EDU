(() => {
  const game = window.WAAdventure, exam = window.WAAcademy;
  const app = document.getElementById('app');
  let from = 1, to = 2, selectedMode = 'practice', selectedGames = ['meaning','listen','blank','write','match','sentence','speak'], questionCount = '20', busy = false;
  let selectedBook = new URLSearchParams(location.search).get('book') || 'Junior 1';
  function books() {
    const list = window.WAAcademyBooks.map(b=>({...b,words:[...b.words],units:[...b.units]}));
    let custom=[];try{custom=JSON.parse(localStorage.getItem('wa-custom-v15'))?.words||[];}catch{}
    for(const w of custom){
      if(!w.w?.trim()||!w.k?.trim())continue;
      const name=String(w.book||'나만의 단어').replace(/juniar/ig,'Junior').replace(/junior/ig,'Junior').replace(/basic/ig,'Basic').trim();
      let book=list.find(b=>b.name===name);
      if(!book){book={name,family:/^Basic/i.test(name)?'Basic':/^Junior/i.test(name)?'Junior':'나만의 단어',units:[],words:[]};list.push(book);}
      const unit=Number(String(w.u).match(/\d+/)?.[0])||1;
      if(unit<1||unit>200)continue;
      book.units[unit-1] ||= String(w.u).match(/\d+/)?'나만의 UNIT '+unit:String(w.u);
      const key=String(w.w).toLowerCase().replace(/^(a|an|to) /,'');
      if(!book.words.some(x=>x.u===unit&&x.w.toLowerCase().replace(/^(a|an|to) /,'')===key))book.words.push({...w,p:'📘',u:unit,display:w.w,h:w.w.match(/[a-z]/i)?.[0]||'',book:name});
    }
    return list;
  }
  function activate(name){
    const b=books().find(b=>b.name===name)||books()[0];selectedBook=b.name;
    W.splice(0,W.length,...b.words);U.splice(0,U.length,...Array.from({length:b.units.length},(_,i)=>b.units[i]||'UNIT '+(i+1)));
  }
  activate(selectedBook);
  const originalHome = home;
  const originalResult = result;
  result = function () {
    originalResult();
    const again = button('새 문제로 계속 연습', () => {pool=exam.pool(W,from,to);startPractice(pool);});
    again.className='primary';
  };
  const el = (tag, text, parent = app) => {const node = document.createElement(tag); node.textContent = text; parent.append(node); return node;};
  const button = (label, action, parent = app) => {
    const node = el('button', label, parent); node.type = 'button';
    node.onclick = async () => {
      if (busy) return;
      busy = true; node.disabled = true;
      try { await action(); } catch (e) { notice(e.message); }
      finally {busy = false; if (node.isConnected) node.disabled = false;}
    }; return node;
  };
  function notice(message) {
    let node = document.getElementById('academy-notice');
    if (!node) { node = el('p', ''); node.id = 'academy-notice'; node.setAttribute('role','status'); }
    node.textContent = message;
  }
  function heading(text) {app.replaceChildren(); button('← 학원마을 지도', () => home()).classList.add('wa-return'); el('h1', text);}
  function options(parent, label, id, values, value) {
    const wrap = el('label', label, parent); wrap.htmlFor = id;
    const select = el('select', '', wrap); select.id = id; select.setAttribute('aria-label',label);
    values.forEach(([v, title]) => {const opt = el('option', title, select); opt.value = v;}); select.value = value; return select;
  }
  home = function () {
    if(location.hash.startsWith('#books')) history.replaceState(null,'',location.pathname+location.search);
    activate(selectedBook);
    if(!W.some(w=>w.u===from))from=Math.min(...W.map(w=>w.u));
    if(!W.some(w=>w.u===to))to=from;
    originalHome();
    const hero=app.querySelector('.hero');
    hero.querySelector('h1').textContent='🏫 학원마을 · '+selectedBook;
    hero.querySelector('p').textContent=W.length+'개 단어 · '+U.length+'개 UNIT';
    hero.querySelector('.stat').textContent=W.filter(w=>state.stats[w.id]?.right>=2).length+'/'+W.length;
    const oldMap=app.querySelector('h2 + .grid');
    if(oldMap){oldMap.previousElementSibling.remove();oldMap.remove();}
    const oldNote=app.querySelector(':scope > p.muted');if(oldNote)oldNote.remove();
    const section = app.querySelector('section:nth-of-type(2)'); section.replaceChildren(); section.classList.add('academy-setup');
    const bookSelect=options(section,'교재 선택','academy-book',books().map(b=>[b.name,b.name]),selectedBook);
    bookSelect.onchange=()=>{selectedBook=bookSelect.value;from=1;to=Math.min(2,books().find(b=>b.name===selectedBook).units.length);home();};
    const pending=weak();
    if(pending.length){
      const review=el('aside','',section);review.className='review-callout';
      el('h2','🔁 다시 만나면 기억나요!',review);
      el('p',`지난 연습에서 틀린 단어 ${pending.length}개가 기다려요. UNIT 설정과 관계없이 바로 복습할 수 있어요.`,review);
      button(`오답 ${pending.length}개 바로 복습`,()=>{pool=W;mode='meaning';begin(pending.map(w=>({...w,practiceMode:'meaning'})));},review).className='primary';
    }
    el('h2', '나에게 맞는 학원 모험', section);
    const tracks=el('div','',section);tracks.className='academy-tracks';
    for(const [value,label] of [['practice','🎮 자유 연습'],['test','📝 학원 시험 테스트']]){
      const choice=el('label','',tracks); const input=el('input','',choice);
      input.type='radio';input.name='academy-track';input.value=value;input.checked=selectedMode===value;
      el('span',label,choice);input.onchange=()=>{selectedMode=value;refresh();};
    }
    const games=el('fieldset','',section);games.className='academy-games';
    el('legend','① 게임 방식 · 여러 개 선택 가능',games);
    const modeLabels=[['meaning','뜻 맞히기'],['listen','듣고 단어 고르기'],['blank','핵심 철자 찾기'],['write','직접 철자 쓰기'],['match','단어·뜻 짝짓기'],['sentence','문장 듣고 뜻 고르기'],['speak','철자 보고 말하기']];
    for(const [value,label] of modeLabels){
      const card=el('label','',games);const check=el('input','',card);check.type='checkbox';check.value=value;check.checked=selectedGames.includes(value);
      el('span',label,card);
      check.onchange=()=>{selectedGames=[...games.querySelectorAll('input:checked')].map(n=>n.value);refresh();};
    }
    const range = el('div','',section); range.className = 'unit-range';
    const units = [...new Set(W.map(w=>w.u))].sort((a,b)=>a-b).map(n=>[n,'UNIT '+n]);
    const low = options(range,'② 시작 UNIT','unit-from',units,from);
    const high = options(range,'끝 UNIT','unit-to',units,to);
    const countControl=options(section,'③ 문제 수','question-count',[[5,'5문제'],[10,'10문제'],[15,'15문제'],[20,'20문제'],[30,'30문제'],['all','선택 범위 전체']],questionCount);
    const summary = el('p','',section); summary.id = 'range-summary';summary.setAttribute('aria-live','polite');
    const refresh = () => {
      from = Number(low.value); to = Number(high.value);
      games.hidden=selectedMode==='test';
      try {
        const scoped=exam.pool(W,from,to);
        const count = scoped.length;
        const limit=selectedMode==='test'?exam.capacity(W,from,to):count;
        for(const opt of countControl.options)opt.disabled=opt.value!=='all'&&Number(opt.value)>limit;
        if(countControl.selectedOptions[0]?.disabled)countControl.value='all';
        questionCount=countControl.value;
        const qs = selectedMode==='test' && count ? exam.questions(W,from,to,questionCount) : [];
        summary.textContent = selectedMode === 'test' ? `${qs.length}문제 · 철자 ${qs.filter(q=>q.type==='spell').length} · 품사 ${qs.filter(q=>q.type==='pos').length} · 문장 ${qs.filter(q=>q.type==='sentence').length}문제 / ${count}개 단어 범위` : !selectedGames.length ? '게임 방식을 하나 이상 선택해 주세요.' : `${selectedGames.length}가지 방식 섞어서 · ${count}개 단어 중 ${questionCount==='all'?count:questionCount}문제 · 정답마다 보석 10개`;
      if(selectedMode==='practice' && selectedGames.includes('sentence')) {
          const available=scoped.filter(w=>window.WAPracticeSentence(w)).length;
          if(selectedGames.length===1)summary.textContent=`문장 듣기 ${questionCount==='all'?available:Math.min(Number(questionCount),available)}문제 · 선택 UNIT에서 이용 가능한 예문 ${available}개 · 정답마다 보석 10개`;
          else summary.textContent+=` · 문장 듣기 가능 단어 ${available}개 (문장이 있는 단어만 출제)`;
        }
      } catch(e) {summary.textContent = e.message;}
    };
    [low,high,countControl].forEach(n=>n.onchange=refresh); refresh();
    button('선택한 범위로 시작',async()=>{
      if (selectedMode === 'test') {await exam.start(W,from,to,null,questionCount); renderPaper();}
      else {pool=exam.pool(W,from,to); startPractice(pool);}
    },section).className='primary';
    el('p','빈칸이 있어도 제출할 수 있어요. 미응답은 오답으로 정리돼요. 철자는 대소문자·관사 a/an·동사 앞 to를 허용해요. 품사는 n./v./adj. 또는 명사/동사/형용사로 써도 돼요.',section).className='muted';
    el('p','100점 보너스 +200 XP · 시험 정답당 보석 20개 · 같은 날 같은 문항은 한 번만 지급 · 오답 재도전은 보상 없는 연습',section).className='muted';
    const shortcuts = el('section','');
    shortcuts.className = 'panel academy-shortcuts';
    shortcuts.setAttribute('aria-label','시험 및 복습 바로가기');
    const wallet=game.read().testEconomy;
    if(wallet.draft) {
      el('p',`작성 중: UNIT ${wallet.draft.from}–${wallet.draft.to}`,shortcuts);
      button('작성 중인 테스트 이어하기',renderPaper,shortcuts);
      button('작성 중인 테스트 종료',async()=>{if(!confirm('작성 중인 답안을 종료할까요?'))return;await game.update(s=>{s.testEconomy.draft=null;});home();},shortcuts);
    }
    button('테스트 기록',renderHistory,shortcuts);
    button('연습 학습 기록',practiceHistory,shortcuts);
    button('선택 범위 단어 카드',()=>{
      const words=exam.pool(W,from,to); heading(`UNIT ${from}–${to} 단어 카드`);
      for(const w of words){
        const row=el('article','');row.className='panel range-card';
        const copy=el('div','',row);
        el('strong',w.display||w.w,copy);
        el('span',w.k,copy);
        button('🔊 듣기',()=>speak(w.display||w.w),row).setAttribute('aria-label',(w.display||w.w)+' 듣기');
      }
    },shortcuts);
    const reviewActions = el('div','',shortcuts);
    reviewActions.className = 'academy-review-actions';
    button('연습 오답 복습',()=>{const items=weak().filter(w=>w.u>=from&&w.u<=to);if(!items.length)throw Error('선택 범위에 복습할 오답이 없어요.');pool=exam.pool(W,from,to);startPractice(items);},reviewActions);
    button('🗺️ 교재별 모험 지도',()=>navigate('#books'),reviewActions).className='academy-books';
    const exchange = el('a','💎 보석 '+game.gems()+'개 · 가족 상점에서 포인트로 전환',reviewActions);
    exchange.href = 'adventure.html?view=shop';
    exchange.className = 'academy-exchange';
    app.prepend(shortcuts);
  };
  function navigate(hash){
    history.pushState({fromBooks:location.hash==='#books',selectedBook},'',hash);
    route();
  }
  function route(){
    const [view,book,id]=location.hash.split('/');
    if(view!=='#books') return home();
    if(book && books().some(b=>encodeURIComponent(b.name)===book && b.words.some(w=>w.u===Number(id)))){
      activate(decodeURIComponent(book));
      unit(Number(id));
      window.scrollTo(0,0);
      return;
    }
    if(history.state?.selectedBook && !book) activate(history.state.selectedBook);
    heading('🗺️ 교재별 모험 지도');
    const map=el('section','');map.className='panel academy-map';
    for(const family of ['Basic','Junior','나만의 단어']){
      const group=books().filter(b=>b.family===family);if(!group.length)continue;
      const details=el('details','',map);details.open=group.some(b=>b.name===selectedBook);el('summary',family,details);
      for(const b of group){el('h3',b.name,details);const grid=el('div','',details);grid.className='grid';
        for(const n of [...new Set(b.words.map(w=>w.u))].sort((a,b)=>a-b))button('UNIT '+n+' · '+b.words.filter(w=>w.u===n).length+'단어',()=>navigate('#books/'+encodeURIComponent(b.name)+'/'+n),grid);
      }
    }
    window.scrollTo(0,0);
  }
  window.addEventListener('popstate',route);
  function startPractice(words) {
    if(!selectedGames.length)throw Error('게임 방식을 하나 이상 선택해 주세요.');
    const eligible=words.filter(w=>selectedGames.some(t=>t!=='sentence'||window.WAPracticeSentence(w)));
    if(!eligible.length)throw Error('선택 범위에 문장 듣기 문제가 없어요. 다른 UNIT이나 게임 방식을 선택해 주세요.');
    const count=questionCount==='all'?eligible.length:Math.min(Number(questionCount),eligible.length);
    const types=shuffle(selectedGames);
    mode='mix';currentUnit=0;
    const selected=shuffle(eligible).slice(0,count);let cursor=0,run=0;
    begin(selected.map(word=>{
      let type=types[cursor%types.length];
      if(type==='sentence'&&!window.WAPracticeSentence(word))type=types.find(t=>t!=='sentence');
      if(type==='match'){if(++run===5){cursor++;run=0;}}else {cursor++;run=0;}
      return {...word,practiceMode:type};
    }));
  }
  // Display only. Do not add these labels to the exam question bank.
  const unitLabels = new Map();
  for (const [label, list] of Object.entries({
    형용사:'Native American|Mexican|Dutch|Indian|excited|wooden|special|regular|fun|important|safe|natural|kind|popular|active|fit|strong|proud|Northern|fair|healthy|sugary|friendly|flat|large|warm|selfish|angry|different|whole|brave|calm|first|famous|wide|narrow|British|real|thin|afraid|old|similar|light|recyclable|flexible|sick|scared|wet|comfortable|interesting|careful|broken|blind|bright',
    부사:'already|outside|quickly|instead|early|differently|inside|soon|enough',
    전치사:'between|above|under|without|across',
    대명사:'somebody|both',
    한정사:'several',
    명사:'wood|ground|mud|paint|friendship|rhythm|spice|safety|staff|science|dough|flour|plastic|detergent|vinegar|lava|fur|meat|beef|blood|equipment|cement|the Earth|tag|treasure|soil|fireworks|sunlight|skin|sunscreen|matching shirts|eye contact|the ground|nature|size|the front|North America|the middle|the earth|the last|space'
  })) for (const key of list.split('|')) unitLabels.set(key,label);
  const builtin = new Set(window.WAAcademyBooks.flatMap(book=>book.words));
  const posCodes = {명사:'n.',동사:'v.',형용사:'adj.',부사:'adv.',전치사:'prep.',대명사:'pron.',한정사:'det.'};
  function unitPos(word) {
    if (/^to /i.test(word.display)) return '동사';
    if (/^an? /i.test(word.display)) return '명사';
    if (builtin.has(word)) return unitLabels.get(word.w) || '미분류';
    return ({noun:'명사',verb:'동사',adjective:'형용사',adverb:'부사'})[word.pos] || '미분류';
  }
  // Each map tile opens the complete unit vocabulary before practice.
  unit = n => {
    from=n;to=n;heading(selectedBook+' · UNIT '+n);el('p',U[n-1]);
    if(location.hash.startsWith('#books/')) button('🗺️ 교재별 모험 지도',()=>{if(history.state?.fromBooks)return history.back();history.replaceState(null,'','#books');route();}).className='academy-books';
    button('이 UNIT 게임·시험 시작',()=>{home();app.querySelector('.academy-setup').scrollIntoView();}).className='primary unit-start';
    const controls=el('div','');
    controls.className='unit-word-controls';
    const reveal=button('‹ 듣기 · 말하기 열기',()=>{
      viewport.scrollLeft = viewport.scrollLeft>8 ? 0 : viewport.scrollWidth;
      syncAudio();
    });
    reveal.className='unit-reveal';
    reveal.setAttribute('aria-controls','unit-scroll');
    const viewport=el('div','');
    viewport.id='unit-scroll';
    viewport.setAttribute('role','region');
    viewport.setAttribute('aria-label','단어장 · 왼쪽으로 밀어 듣기와 말하기 열기');
    function syncAudio(){
      const open=viewport.scrollLeft>8;
      reveal.textContent=open?'단어장 펼치기 ›':'‹ 듣기 · 말하기 열기';
      reveal.setAttribute('aria-expanded',String(open));
    }
    viewport.addEventListener('scroll',syncAudio,{passive:true});
    syncAudio();
    if(window.WASpeechLog)el('small',window.WASpeechLog.notice());
    const table=el('table','',viewport);
    const head=el('tr','',el('thead','',table));
    for(const title of ['스펠링','뜻','품사','듣기 · 말하기']) el('th',title,head).scope='col';
    const body=el('tbody','',table);
    table.className='unit-word-table';
    for(const [name,label] of [['spelling','스펠링'],['meaning','뜻'],['pos','품사']]){
      const toggle=button(label+' 전체 가리기',()=>{
        const hidden=toggle.getAttribute('aria-pressed')!=='true';
        toggle.setAttribute('aria-pressed',String(hidden));
        toggle.textContent=label+(hidden?' 전체 보이기':' 전체 가리기');
        for(const cell of table.querySelectorAll('[data-word-field="'+name+'"]')){
          cell.firstElementChild.hidden=hidden;
          cell.lastElementChild.hidden=!hidden;
        }
      },controls);
      toggle.setAttribute('aria-pressed','false');
    }
    const observer=new MutationObserver(()=>{
      if(!table.isConnected){window.waStopSpeaking();observer.disconnect();}
    });
    observer.observe(app,{childList:true});
    for(const w of W.filter(w=>w.u===n)){
      const row=el('tr','',body);
      for(const [name,value] of [['spelling',w.display||w.w],['meaning',w.k],['pos',unitPos(w)]]){
        const cell=el('td','',row);
        cell.dataset.wordField=name;
        const text=el('span',name==='pos' ? posCodes[value] || '–' : value,cell);
        if(name==='pos'){
          text.title=value;
          text.setAttribute('aria-label',value);
        }
        el('span','•••',cell).hidden=true;
      }
      const cell=el('td','',row);
      const actions=el('div','',cell);
      actions.className='unit-word-actions';
      const status=el('small','',cell);
      status.setAttribute('role','status');
      button('🔊 듣기',()=>{window.waStopSpeaking();speak(w.display||w.w);},actions);
      const mic=el('button','🎤 말하기',actions);
      mic.type='button';
      mic.onclick=()=>window.waUnitSpeaking(w,mic,status,table);
    }

  };
  function renderPaper() {
    const draft = game.read().testEconomy.draft;
    if(!draft)return home();
    heading(draft.retry?'오답 다시 연습하기':'학원 테스트');
    const form = el('form',''); form.className='test-paper';
    el('h1',(draft.book||'Junior 1')+' SPELLING TEST',form);
    el('p',`UNITS ${draft.from}–${draft.to} · ${draft.questions.length}문제`,form).className='center';
    el('p','정답은 제출 후 확인해요. 답안은 자동 저장됩니다.',form).className='muted';
    let last=''; const fields=[];
    draft.questions.forEach((q,i)=>{
      if(q.type!==last){
        el('h2',{spell:'1. 뜻을 보고 영어 단어를 쓰세요.',pos:'2. 품사를 쓰세요.',sentence:'3. 보기에서 골라 문장을 완성하세요.'}[q.type],form);
        if(q.type==='sentence')el('div',draft.choices.join('　 ·　 '),form).className='word-box';
        last=q.type;
      }
      const row=el('label','',form);row.className='test-row '+(q.type==='sentence'?'sentence':'');
      row.htmlFor='answer-'+i;el('span',(i+1)+'. ',row);
      const input=document.createElement('input');input.id='answer-'+i;input.required=false;input.maxLength=200;
      input.autocomplete='off';input.autocapitalize='none';input.spellcheck=false;input.value=draft.answers[i]||'';
      input.setAttribute('aria-label',`${i+1}번 ${q.type==='sentence'?'문장 빈칸':q.prompt}`);
      if(q.type==='spell'){row.append(input);el('span',q.prompt,row);}
      else if(q.type==='pos'){el('span',q.prompt,row);row.append(input);}
      else {const [before,after]=q.prompt.split('___');el('span',before,row);row.append(input);el('span',after,row);}
      fields.push(input);
      input.oninput=()=>{exam.save(draft.id,fields.map(f=>f.value)).catch(e=>notice('자동 저장 실패: '+e.message));};
    });
    const send=el('button','모두 제출하고 채점하기',form);send.className='primary';send.type='submit';
    form.onsubmit=async event=>{
      event.preventDefault();if(busy)return;busy=true;send.disabled=true;
      try{const result=await exam.submit(draft.id,fields.map(f=>f.value));window.waSound?.(result.score===result.questions.length);renderResult(result);}
      catch(e){notice(e.message);}finally{busy=false;send.disabled=false;}
    };
    notice('');
  }
  function renderResult(result){
    heading('테스트 결과');
    el('p',`${result.score} / ${result.questions.length} 정답 · ${Math.round(result.score/result.questions.length*100)}점`).className='stat';
    if(result.bonusXP){el('p',`🏆 100점 보너스 +${result.bonusXP} XP`).className='stat';window.waGrowthRefresh?.();}
    el('p',`이번에 받은 보석 ${result.gems}개 · 잔액 ${game.gems()}개`);
    el('p','같은 날 이미 보상받은 문항과 오답 연습은 보석이 추가되지 않아요.').className='muted';
    const wrong=result.results.filter(q=>!q.correct);
    el('h2','오답 노트 · 틀린 문제와 미응답 '+wrong.length+'개');
    if(!wrong.length)el('p','모두 맞혔어요! 복습할 오답이 없어요.');
    const correctDetails=el('details','');el('summary','맞힌 문제 보기 · '+result.score+'개',correctDetails);
    result.results.forEach((q,i)=>{
      const row=el('article','',q.correct?correctDetails:app);row.className='test-review'+(q.correct?'':' wrong');
      el('strong',`${i+1}. ${q.correct?'✓ 정답':'다시 기억해요'} · ${q.prompt}`,row);
      el('p','내 답: '+(q.value.trim()?q.value:'미응답')+' / 정답: '+q.answer,row);
    });
    app.append(correctDetails);
    if(wrong.length)button('틀린 문제 다시 연습',async()=>{activate(result.book||'Junior 1');await exam.start(W,result.from,result.to,wrong);renderPaper();});
    button('다른 UNIT 선택',()=>home());
    el('a','가족 보상 상점으로 가기').href='adventure.html?view=shop';
  }
  const rate=(right,total)=>total?Math.round(100*right/total):0;
  function summaryCard(title,right,total,facts){
    const box=el('section','');box.className='record-summary';
    const ring=el('div',total?rate(right,total)+'%':'—',box);
    ring.className='record-ring';ring.style.setProperty('--pct',rate(right,total)+'%');
    const body=el('div','',box);
    el('strong',title,body);
    el('p',total?'정답 '+right+' / '+total+'문항':'아직 푼 문제가 없어요',body);
    el('small',facts,body);
  }
  function recordRow(title,detail,right,total,action){
    const row=el('article','');row.className='record-row';
    const top=el('div','',row);
    el('strong',title,top);
    el('b',total?rate(right,total)+'%':'미학습',top);
    const bar=el('div','',row);bar.className='record-track';
    if(total){bar.classList.add('attempted');el('i','',bar).style.width=rate(right,total)+'%';}
    const foot=el('div','',row);
    el('small',detail,foot);
    if(action)button('결과 보기',action,foot).setAttribute('aria-label',title+' 결과 보기');
  }
  function practiceHistory(){
    heading('연습 학습 기록');
    const units=new Map();
    for(const w of W){
      if(!units.has(w.u))units.set(w.u,{right:0,wrong:0,seen:0,size:0});
      const group=units.get(w.u),s=state.stats[w.id]||{};
      group.size++;group.right+=s.right||0;group.wrong+=s.wrong||0;
      if(s.right||s.wrong)group.seen++;
    }
    const sum=key=>[...units.values()].reduce((n,g)=>n+g[key],0);
    summaryCard(selectedBook+' · 누적 정답률',sum('right'),sum('right')+sum('wrong'),
      '학습 '+sum('seen')+'/'+W.length+'단어 · 복습 대기 '+weak().length+'개');
    el('p','전체 누적 '+state.xp+' XP · 같은 단어의 반복 연습 포함').className='record-caption';
    el('h2','UNIT별 학습 현황');
    for(const [n,g] of [...units].sort((a,b)=>a[0]-b[0])){
      recordRow('UNIT '+n+' · '+(U[n-1]||''),'학습 '+g.seen+'/'+g.size+'단어 · 정답 '+g.right+'회 · 오답 '+g.wrong+'회',g.right,g.right+g.wrong);
    }
    el('p',storage?'이 기기의 학습 기록입니다.':'저장소를 사용할 수 없어 기록이 유지되지 않을 수 있습니다.').className='muted';
  }
  function renderHistory(){
    heading('테스트 기록');
    const tests=game.read().testEconomy.tests;
    if(!tests.length){el('p','아직 제출한 테스트가 없어요.');return;}
    const exams=tests.filter(t=>!t.retry);
    const total=exams.reduce((n,t)=>n+t.questions.length,0);
    const correct=exams.reduce((n,t)=>n+t.score,0);
    summaryCard('전체 교재 · 시험 정답률',correct,total,'시험 '+exams.length+'회 · 오답 연습 '+(tests.length-exams.length)+'회');
    el('p','시험 문항 기준 · 미응답 포함 · 오답 연습 제외').className='record-caption';
    if(exams.length){
      const recent=exams.slice(-7);
      el('h2','최근 시험 점수');
      const chart=el('div','');chart.className='record-chart';
      for(const t of recent){
        const col=el('div','',chart),score=rate(t.score,t.questions.length),date=new Date(t.completedAt);
        el('b',score+'점',col);
        const track=el('div','',col);el('i','',track).style.height=score+'%';
        el('small',(date.getMonth()+1)+'/'+date.getDate(),col);
      }
    }
    el('h2','회차별 결과');
    for(const t of [...tests].reverse()){
      const date=new Date(t.completedAt).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
      recordRow((t.book||'Junior 1')+' · UNIT '+t.from+(t.to!==t.from?'–'+t.to:''),
        date+' · '+(t.retry?'오답 연습':'시험')+' '+t.score+'/'+t.questions.length+' 정답',t.score,t.questions.length,()=>renderResult(t));
    }
  }

  report=practiceHistory;
  try {route();}catch(e){notice(e.message);}
})();
