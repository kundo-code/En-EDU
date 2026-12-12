(() => {
  const meanings = {
    poster:'우리 반은 미술의 날을 위해 큰 포스터를 그렸어요.', draw:'나는 고양이 그림을 그리는 것을 좋아해요.',
    wooden:'야구를 하려면 헬멧, 글러브, 나무 방망이가 필요해요.', class:'우리 반에는 학생이 스무 명 있어요.',
    fun:'나는 비디오 게임을 좋아해요. 게임은 재미있어요!', bring:'학생들은 학교 소풍에 간식과 사탕을 가져올 수 있어요.',
    special:'리사는 나의 가장 친한 친구라서 특별한 생일 선물을 만들었어요.', birdhouse:'우리는 새들을 위해 작은 새집을 지었어요.',
    safe:'도로 근처에서 남동생을 안전하게 지켜 주세요.', cave:'곰 한 마리가 이 어두운 동굴에 살아요.',
    roof:'우리 집 지붕에 비가 내리고 있어요.', share:'나와 크레파스를 함께 써 주세요.', kind:'그녀는 친구들에게 친절해요.',
    bracelet:'그녀는 손목에 팔찌를 차고 있어요.', friendship:'그들의 우정은 학교에서 시작됐어요.',
    strong:'그는 무거운 상자를 들 수 있을 만큼 힘이 세요.', practice:'우리는 방과 후에 축구를 연습해요.',
    target:'공을 목표물에 겨누세요.', sweep:'빗자루로 바닥을 쓸어 주세요.', vegetable:'당근은 채소예요.',
    recipe:'우리는 수프를 만들려고 조리법을 따라 했어요.', inventor:'발명가가 새로운 기계를 만들었어요.',
    boil:'차를 마시게 물을 끓여 주세요.', chef:'요리사는 식당에서 음식을 만들어요.', mushroom:'나는 피자 위에 버섯 하나를 올렸어요.',
    rope:'올라갈 때 밧줄을 꽉 잡으세요.', ladder:'그는 지붕에 올라가려고 사다리를 탔어요.', science:'우리는 과학 시간에 실험을 해요.',
    parachute:'사람이 안전하게 착륙하도록 낙하산이 펼쳐져요.', flour:'빵을 구우려면 밀가루가 필요해요.', pour:'이 컵에 물을 부어 주세요.',
    angry:'누군가 그의 장난감을 망가뜨려서 그는 화가 났어요.', stripe:'얼룩말의 등에는 검은 줄무늬가 있어요.',
    farm:'소들은 농장에 살아요.', meat:'사자는 고기를 먹어요.', forest:'숲에는 많은 나무가 자라요.',
    brave:'용감한 소방관이 아이를 구했어요.', actress:'그 여배우는 영화에서 여왕 역할을 해요.', exam:'우리는 영어 시험공부를 했어요.',
    principal:'교장 선생님은 우리 학교의 책임자예요.', sidewalk:'사람들이 도로 옆 인도로 걸어가요.',
    detective:'탐정은 단서를 찾아요.', museum:'우리는 박물관에서 오래된 그림들을 봤어요.'
  };
  const sentences = new Map(window.WAAcademyData.filter(d=>meanings[d.word]).map(d=>[d.word,{en:d.sentence.replace('___',d.word),ko:meanings[d.word]}]));
  window.WAPracticeSentence = word => sentences.get(word.w.toLowerCase().replace(/^(a|an|to) /,''));
  const originalQuestion=question;
  const app=document.getElementById('app');
  const node=(tag,text,parent=app)=>{const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;};
  const action=(text,fn,parent=app)=>{const b=node('button',text,parent);b.type='button';b.onclick=fn;return b;};
  const milestones = [[3, 5], [5, 5], [10, 10], [15, 10], [20, 15]];
  let streak = 0;
  let bestStreak = 0;
  let bonusGems = 0;
  const claimed = new Set();
  const startRound = begin;
  begin = function (words) {
    window.waSkippedCount = 0;
    streak = bestStreak = bonusGems = 0;
    claimed.clear();
    startRound(words);
  };

  function showCombo(bonus = 0) {
    let status = document.getElementById('practice-combo');
    if (!status) {
      status = node('p', '');
      status.id = 'practice-combo';
      status.setAttribute('role', 'status');
      app.prepend(status);
    }
    const next = milestones.find(([target]) => target > streak && !claimed.has(target));
    const progress = streak ? `🔥 ${streak}콤보` : '🔥 0콤보';
    status.textContent = [
      progress,
      bonus ? `콤보 보상 +${bonus}💎` : '',
      next ? `${next[0] - streak}문제 더 맞히면 +${next[1]}💎` : '이번 연습의 콤보 보상 모두 획득'
    ].filter(Boolean).join(' · ');
  }

  window.waPracticeAnswer = function (correct) {
    streak = correct ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
    const milestone = milestones.find(([target]) => target === streak && !claimed.has(target));
    const bonus = milestone?.[1] || 0;
    if (milestone) {
      claimed.add(streak);
      bonusGems += bonus;
    }
    window.waGrowthAnswer?.(correct, bonus);
    showCombo(bonus);
    return streak;
  };

  const finishRound = result;
  result = function () {
    finishRound();
    const summary = node('p', `🔥 최고 콤보 ${bestStreak} · 💎 콤보 보석 +${bonusGems}개`, app.querySelector('.hero'));
    summary.id = 'practice-combo-result';
  };

  function record(word,ok,feedbackSound=true) {
    const stats=state.stats[word.id]||{right:0,wrong:0,recovered:true};
    if(ok){score++;state.xp+=10;stats.right++;stats.recovered=true;}
    else {stats.wrong++;stats.recovered=false;miss.push(word);}
    state.stats[word.id]=stats;save();if(feedbackSound)window.waSound?.(ok);else window.waCatReact?.(ok?'right':'wrong');window.waPracticeAnswer(ok);window.waSmartRecord?.('s'+word.id,ok,word.practiceMode);
  }
  function frame(title,count=1){
    window.speechSynthesis?.cancel();app.replaceChildren();
    action('← 지도',()=>{window.speechSynthesis?.cancel();home();});
    node('p',`${idx+1}${count>1?'–'+(idx+count):''} / ${queue.length} · UNIT ${queue[idx].u}`);
    const progress=node('progress','');progress.max=queue.length;progress.value=idx;progress.setAttribute('aria-label','연습 진행률');progress.style.width='100%';
    const box=node('section','');box.className='panel';box.id='practice-game';node('h2',title,box);return box;
  }
  function onward(count,box){
    const b=action(idx+count>=queue.length?'결과 보기':'계속하기',()=>{
      b.disabled=true;window.speechSynthesis?.cancel();idx+=count;
      if(idx<queue.length)question();else result();
    },box);b.className='primary';return b;
  }
  question=function(){
    const word=queue[idx];
    if(word.practiceMode==='speak') speaking(word);
    else if(word.practiceMode==='match') matching();
    else if(word.practiceMode==='sentence') listening(word);
    else {window.speechSynthesis?.cancel();originalQuestion();}
    showCombo();
  };

  let recognition = null;
  let cleanupRecognition = null;
  function stopRecognition(message,code='cancelled') {
    if (!recognition) return;
    const active = recognition;
    cleanupRecognition(message,code);
    try { active.abort(); } catch {}
  }
  window.addEventListener('pagehide',()=>stopRecognition(null,'interrupted'));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) stopRecognition('말하기가 멈췄어요. 다시 눌러 주세요.','interrupted');
  });

  function recognizeWord(word, mic, status, box, onMatch) {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const log=window.WASpeechLog?.begin(word,box.tagName==='TABLE'?'UNIT 단어장':'자유 연습');
    if (!Recognition) {
      log?.finish('unsupported');
      status.textContent = '이 브라우저는 음성 인식을 지원하지 않아요.';
      return;
    }
    stopRecognition('말하기가 멈췄어요. 다시 눌러 주세요.');
    window.waStop?.();
    window.speechSynthesis?.cancel();
    let r;
    try { r = new Recognition(); }
    catch { log?.finish('start-error');status.textContent='마이크를 시작하지 못했어요. 다시 시도해 주세요.';return; }
    recognition = r;
    r.lang = 'en-US';
    r.interimResults = true;
    r.maxAlternatives = 10;
    mic.disabled = true;
    status.textContent = '마이크 준비 중…';
    let timeout;
    let transcript='',accepted='',partial=false;
    cleanupRecognition = (message,code) => {
      if(recognition!==r)return;
      log?.finish(code,transcript,accepted,partial);
      clearTimeout(timeout);
      recognition = cleanupRecognition = null;
      r.onspeechend = r.onnomatch = r.onaudiostart = r.onspeechstart = r.onresult = r.onerror = r.onend = null;
      mic.disabled = false;
      if (message) status.textContent = message;
    };
    const armTimeout = () => {
      clearTimeout(timeout);
      timeout = setTimeout(()=>stopRecognition('인식 응답이 늦어요. 다시 말하거나 건너뛰어 주세요.','timeout'), 9000);
    };
    r.onaudiostart = () => { status.textContent = '지금 말해 주세요.'; armTimeout(); };
    r.onspeechstart = () => { status.textContent = '목소리를 듣고 있어요…'; armTimeout(); };
    const normalize = text => text.normalize('NFKC').toLowerCase()
      .replace(/[^a-z0-9'’ ]/g, ' ').replace(/’/g, "'")
      .trim().replace(/\s+/g, ' ').replace(/^(a|an|the|to) /, '');
    const targets = new Set([normalize(word.w), normalize(word.display || word.w)]);
    function matches(text) {
      const spoken = normalize(text);
      return targets.has(spoken) || [...targets].some(target =>
        target && normalize(spoken.slice(target.length + 1)) === target && spoken.startsWith(target + ' '));
    }
    r.onspeechend=()=>log?.speechEnd();
    r.onnomatch=()=>stopRecognition('말을 알아듣지 못했어요. 다시 말해 주세요.','no-match');
    r.onresult = event => {
      if (recognition !== r || !box.isConnected) return;
      const results = Array.from(event.results);
      const current = results[event.resultIndex ?? 0];
      if (!current?.length) return;
      const alternatives = Array.from(current);
      transcript = results.map(part=>part[0]?.transcript || '').join(' ').trim();
      partial=current.isFinal===false;
      const candidate=alternatives.find(c=>(!partial||c.confidence>=0.75)&&matches(c.transcript));
      accepted=candidate?.transcript||(!partial&&matches(transcript)?transcript:'');
      if (accepted) { stopRecognition(null,'match'); onMatch(); }
      else if (current.isFinal) stopRecognition('들린 말: ' + transcript + ' · 다시 말해 보세요.','mismatch');
    };
    const errors = {
      'not-allowed':'마이크 권한을 허용해 주세요.',
      'no-speech':'목소리를 듣지 못했어요. 다시 말해 주세요.',
      network:'네트워크를 확인해 주세요.',
      'audio-capture':'마이크를 찾지 못했어요.'
    };
    r.onerror = event=>cleanupRecognition(errors[event.error] || '인식이 중단됐어요. 다시 시도해 주세요.',event.error);
    r.onend = ()=>cleanupRecognition(transcript ? '들린 말: '+transcript+' · 다시 말해 보세요.' : '목소리를 듣지 못했어요. 다시 말해 주세요.','no-result');
    armTimeout();
    try { r.start(); }
    catch { cleanupRecognition('마이크를 시작하지 못했어요. 다시 시도해 주세요.','start-error'); }
  }
  window.waUnitSpeaking = (word,mic,status,table) => {
    recognizeWord(word,mic,status,table,()=>{
      status.textContent='잘 말했어요!';
    });
  };
  window.waStopSpeaking = stopRecognition;

  function speaking(word){
    stopRecognition();const box=frame('영어 철자를 보고 소리 내어 말해요');let done=false;
    node('div',word.display||word.w,box).className='word';node('p',word.k,box);
    const status=node('p','마이크를 누른 뒤 영어 단어를 말해 주세요.',box);status.setAttribute('role','status');
    node('small','브라우저 음성 인식으로 단어를 확인해요. 정밀한 발음 점수는 아니며, 인터넷 연결과 마이크 권한이 필요할 수 있어요. '+(window.WASpeechLog?.notice()||''),box);
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    const finish=ok=>{if(done)return;done=true;stopRecognition();record(word,ok);mic.disabled=true;skip.disabled=true;pass.disabled=true;status.textContent=ok?'잘 말했어요! +10 보석':'이 단어는 오답 복습에서 다시 만나요.';onward(1,box);};
    const mic=action('🎤 말하기 시작',()=>{
      if(!done) recognizeWord(word,mic,status,box,()=>finish(true));
    },box);
    if(!Recognition){mic.disabled=true;status.textContent='이 브라우저는 음성 인식을 지원하지 않아요. 발음을 듣고 따라 말하거나 다른 게임을 선택해 주세요.';}
    action('🔊 발음 듣기',()=>{stopRecognition();if(!done&&Recognition)mic.disabled=false;speak(word.display||word.w);},box);
    const skip=action('아직 어려워요 · 오답 복습에 넣기',()=>finish(false),box);
    const pass=action('건너뛰기 · 채점 없이 다음', () => {
      if (done) return;
      done = true;
      stopRecognition();
      mic.disabled = true;
      skip.disabled = true;
      pass.disabled = true;
      streak = 0;
      window.waSkippedCount++;
      onward(1, box).click();
    }, box);
    // Leaving this view must release the microphone and ignore late results.
    const observer=new MutationObserver(()=>{if(!box.isConnected){stopRecognition();observer.disconnect();}});observer.observe(app,{childList:true});
  }

  function matching(){
    const batch=[];const used=new Set();
    for(let i=idx;i<queue.length&&batch.length<5&&queue[i].practiceMode==='match';i++){
      if(used.has(queue[i].k))break;used.add(queue[i].k);batch.push(queue[i]);
    }
    const box=frame('의미가 일치하는 단어를 연결해요',batch.length);
    node('p','뜻 카드와 영어 카드를 하나씩 눌러 짝을 지어 주세요.',box);
    const grid=node('div','',box);grid.className='pair-grid';
    const left=node('div','',grid),right=node('div','',grid);left.className='pair-column';right.className='pair-column';
    const feedback=node('p','',box);feedback.setAttribute('role','status');
    let selected=[null,null];const done=new Set(),wrong=new Set(),cards=[new Map(),new Map()];
    const choose=(side,w)=>{
      if(done.has(w.id))return;
      if(selected[side])cards[side].get(selected[side].id).setAttribute('aria-pressed','false');
      selected[side]=w;cards[side].get(w.id).setAttribute('aria-pressed','true');
      if(!selected.every(Boolean))return;
      const [a,b]=selected;
      if(a.id===b.id){
        done.add(a.id);
        if(!wrong.has(a.id))record(a,true,false);else window.waCatReact?.('right');
        speak(a.w);
        cards.forEach(col=>{const card=col.get(a.id);card.disabled=true;card.classList.add('matched');card.setAttribute('aria-pressed','false');});
        feedback.textContent=wrong.has(a.id)?'잘 연결했어요! 이 단어는 오답 복습에서 다시 만나요.':'잘 연결했어요! +10 보석';
      }else{
        if(!wrong.has(a.id)){wrong.add(a.id);record(a,false);}else {streak=0;showCombo();window.waSound?.(false);}
        feedback.textContent='짝이 달라요. 다시 연결해 보세요.';
        selected.forEach((w,i)=>cards[i].get(w.id).setAttribute('aria-pressed','false'));
      }
      selected=[null,null];
      if(done.size===batch.length){node('h3','참 잘했어요! 모든 짝을 연결했어요.',box);onward(batch.length,box);}
    };
    [shuffle([...batch]),shuffle([...batch])].forEach((list,side)=>list.forEach(w=>{
      const b=action(side?w.w:w.k,()=>choose(side,w),side?right:left);b.dataset.wordId=w.id;b.setAttribute('aria-pressed','false');cards[side].set(w.id,b);
    }));
  }
  function listening(word){
    const sentence=window.WAPracticeSentence(word);
    if(!sentence)throw Error('문장 데이터가 없는 단어입니다.');
    const box=frame('문장을 듣고 알맞은 뜻을 골라요');let answered=false;
    const status=node('p','먼저 영어 문장을 들어 보세요.',box);status.setAttribute('role','status');
    let playback=0, utteranceRef;
    function play(rate=1){
      if(!window.speechSynthesis){status.textContent='이 기기는 음성을 지원하지 않아요. 아래 문장 보기로 공부해 주세요.';return;}
      const token=++playback;window.waStop?.();
      window.speechSynthesis.cancel();window.speechSynthesis.resume();
      const utterance=new SpeechSynthesisUtterance(sentence.en);utteranceRef=utterance;
      utterance.lang='en-US';utterance.rate=rate;
      const voice=window.speechSynthesis.getVoices().find(v=>v.lang==='en-US');if(voice)utterance.voice=voice;
      status.textContent=rate===0.5?'0.5배속으로 듣고 있어요.':'1배속으로 듣고 있어요.';
      utterance.onend=()=>{if(token===playback){utteranceRef=null;if(status.isConnected&&!answered)status.textContent='알맞은 뜻을 골라 주세요.';}};
      utterance.onerror=event=>{if(token===playback && !['canceled','interrupted'].includes(event.error) && status.isConnected && !answered)status.textContent='소리가 안 들리면 다시 듣기를 누르거나 문장 보기를 열어 주세요.';};
      window.speechSynthesis.speak(utterance);
    }
    action('🔊 다시 듣기',()=>play(),box);action('🐢 느리게 듣기 · 0.5배속',()=>play(0.5),box);
    const text=node('details','',box);node('summary','지금 들을 수 없어요 · 문장 보기',text);node('p',sentence.en,text);
    const opts=node('div','',box);opts.className='sentence-choices';
    const scoped=pool.map(w=>window.WAPracticeSentence(w)).filter(Boolean);
    const distractors=[...new Set([...scoped,...sentences.values()].map(s=>s.ko))].filter(k=>k!==sentence.ko);
    for(const option of shuffle([sentence.ko,...shuffle(distractors).slice(0,3)])){
      action(option,()=>{
        if(answered)return;answered=true;const ok=option===sentence.ko;record(word,ok);
        for(const b of opts.children){b.disabled=true;if(b.textContent===sentence.ko)b.classList.add('good');}
        status.textContent=ok?'정답이에요! +10 보석':'다시 기억해 봐요. 오답 복습에 저장했어요.';
        node('p',sentence.en,box);node('p',sentence.ko,box);onward(1,box);
      },opts);
    }
    play();
  }
})();
