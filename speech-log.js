(() => {
  'use strict';
  const key='wa-speech-v29', off=key+'-off', limit=300;
  function environment(){
    if(navigator.standalone || window.matchMedia('(display-mode: standalone)').matches) return '홈 화면 PWA';
    const ua=navigator.userAgent;
    return /Safari\//.test(ua) && !/(Chrome|Chromium|CriOS|Edg|FxiOS|OPiOS|GSA|DuckDuckGo|SamsungBrowser)\//.test(ua) ? 'Safari' : '기타 브라우저';
  }
  function read(){
    const data=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(data)?data.filter(r=>r&&Number.isFinite(r.at)&&Number.isFinite(r.ms)&&typeof r.word==='string').slice(0,limit):[];
  }
  function enabled(){return localStorage.getItem(off)!=='1';}
  const errors=new Map(Object.entries({
    match:'정답 인정', mismatch:'단어 불일치', timeout:'응답 시간 초과', 'no-speech':'음성 미감지',
    'not-allowed':'권한 거부', 'service-not-allowed':'음성 서비스 제한', network:'네트워크 오류',
    'audio-capture':'마이크 입력 오류', 'language-not-supported':'영어 인식 미지원',
    aborted:'인식 엔진 중단', 'start-error':'시작 실패', 'no-result':'결과 없이 종료',
    'no-match':'인식 후보 없음', interrupted:'화면 전환', cancelled:'사용자 중단', unsupported:'브라우저 미지원'
  }));
  function reason(r){return errors.get(r.code)||'기타 오류';}
  const counted=r=>!['cancelled','interrupted','unsupported'].includes(r.code);
  const seconds=ms=>Number.isFinite(ms)?(ms/1000).toFixed(2)+'초':'—';
  const clip=v=>String(v??'').trim().slice(0,120);
  function begin(word,mode){
    const start=performance.now();
    let end=null,done=false,active=false;
    try{active=enabled();}catch{}
    return {
      speechEnd(){end=performance.now();},
      finish(code,heard='',accepted='',partial=false){
        if(done)return;
        done=true;
        try{
          if(!active||!enabled())return;
          const now=performance.now();
          const row={at:Date.now(),env:environment(),mode,book:clip(word.book),unit:clip(word.u),
            word:clip(word.display||word.w),heard:clip(heard),accepted:clip(accepted),partial,
            code:clip(code)||'unknown',ms:Math.round(now-start),
            after:end===null||!['match','mismatch'].includes(code)?null:Math.round(now-end)};
          localStorage.setItem(key,JSON.stringify([row,...read()].slice(0,limit)));
        }catch{/* A full or blocked store must never block the next question. */}
      }
    };
  }
  function download(rows){
    const fields=['시각(UTC)','환경','모드','교재','UNIT','제시어','인식 1순위','인정 후보','중간 결과','결과','코드','시작부터(ms)','발화 종료 후(ms)'];
    const values=rows.map(r=>[new Date(r.at).toISOString(),r.env,r.mode,r.book,r.unit,r.word,r.heard,r.accepted,r.partial?'Y':'N',reason(r),r.code,r.ms,r.after]);
    function quote(v){
      const s=String(v??'').replace(/[\r\n]/g,' ');
      return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
    }
    const csv=[fields,...values].map(row=>row.map(quote).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');
    link.download='word-adventure-speech.csv';link.href=url;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function show(parent){
    const root=document.createElement('section');root.id='speech-report';parent.append(root);
    function add(tag,text,host=root,cls=''){
      const el=document.createElement(tag);el.textContent=text;el.className=cls;host.append(el);return el;
    }
    add('h2','🎙️ 음성 인식 진단');
    add('p','현재 환경 · '+environment()+'  /  최근 300건',root,'sub');
    add('p','이 환경에만 저장됩니다. Safari와 홈 화면 앱은 기록이 분리될 수 있어요. 다른 환경의 기록은 그곳의 부모 메뉴에서 확인하세요.',root,'sub');
    const options=add('div','',root,'filters');
    function filter(label,items){
      const el=add('select','',options);el.setAttribute('aria-label',label);
      for(const [value,text] of items)add('option',text,el).value=value;
      el.onchange=render;return el;
    }
    const env=filter('실행 환경',[['','환경 전체'],...['Safari','홈 화면 PWA','기타 브라우저'].map(x=>[x,x])]);
    const days=filter('조회 기간',[[0,'기간 전체'],[1,'최근 24시간'],[7,'최근 7일'],[30,'최근 30일']]);
    const data=add('div','');
    const actions=add('div','',root,'actions');
    const toggle=add('button','',actions),csv=add('button','CSV 저장',actions),clear=add('button','진단 기록 삭제',actions);
    const note=add('p','',root,'sub');note.setAttribute('role','status');
    add('p','음성 원본은 앱에 저장하지 않습니다. CSV에는 인식된 문구가 포함됩니다. 기록 삭제는 이 환경의 음성 진단에만 적용됩니다.',root,'sub');
    function render(){
      data.replaceChildren();
      try{
        const on=enabled();
        toggle.textContent=on?'자동 기록 끄기':'자동 기록 켜기';
        toggle.setAttribute('aria-pressed',String(on));
        const all=read(),rows=all.filter(r=>(!env.value||r.env===env.value)&&(!+days.value||r.at>=Date.now()-Number(days.value)*86400000));
        clear.disabled=!all.length;csv.disabled=!rows.length;
        csv.onclick=()=>download(rows);
        const attempts=rows.filter(counted),ok=attempts.filter(r=>r.code==='match');
        const avg=ms=>ms.length?seconds(ms.reduce((a,b)=>a+b,0)/ms.length):'—';
        const grid=add('div','',data,'metrics');
        function metric(title,value){const card=add('div','',grid);add('small',title,card);add('strong',value,card);}
        metric('정답 인식률',attempts.length?Math.round(ok.length/attempts.length*100)+'%':'—');
        metric('인정 / 시도',ok.length+' / '+attempts.length);
        const answered=attempts.filter(r=>['match','mismatch'].includes(r.code));
        metric('시작 → 판정 평균',avg(answered.map(r=>r.ms)));
        metric('발화 끝 → 판정 평균',avg(answered.map(r=>r.after).filter(Number.isFinite)));
        add('p','재시도도 1회로 집계합니다. 사용자 중단·화면 전환·미지원은 제외합니다. 응답 시간은 판정된 문항 기준이며 발화 종료 신호가 없으면 —로 표시됩니다.',data,'sub');
        if(!rows.length){add('p','표시할 기록이 없어요. 학원마을 단어장이나 철자 보고 말하기에서 마이크를 눌러 보세요.',data);return;}
        const causes=new Map(),words=new Map();
        for(const r of attempts){
          if(r.code==='match')continue;
          for(const [m,k] of [[causes,reason(r)],[words,r.word]])m.set(k,(m.get(k)||0)+1);
        }
        const rank=m=>[...m].sort((a,b)=>b[1]-a[1]).map(([s,n])=>s+' '+n+'회').join(' · ');
        if(causes.size){
          add('h3','실패 원인',data);add('p',rank(causes),data);
          const more=add('details','',data);add('summary','단어별 실패 횟수',more);add('p',rank(words),more);
        }
        add('h3','시도별 기록 · '+rows.length+'건',data);
        const list=add('div','',data);
        let cursor=0;
        const next=add('button','기록 더 보기',data);
        function batch(){
          for(const r of rows.slice(cursor,cursor+10)){
            const item=add('article','',list,r.code==='match'?'pass':counted(r)?'fail':'skip');
            add('small',new Date(r.at).toLocaleString('ko-KR')+' · '+r.env,item);
            add('small',[r.mode,r.book,r.unit&&'UNIT '+r.unit].filter(Boolean).join(' · '),item);
            add('strong',r.word+' → '+(r.heard||'인식 문구 없음'),item);
            if(r.partial)add('small','중간 인식 결과',item);
            if(r.accepted&&r.accepted!==r.heard)add('small','정답 인정 후보 · '+r.accepted,item);
            add('b',reason(r),item);
            add('small','시작 후 '+seconds(r.ms)+' · 발화 종료 후 '+seconds(r.after),item);
          }
          cursor+=10;next.hidden=cursor>=rows.length;
        }
        next.onclick=batch;batch();
      }catch{note.textContent='저장 공간을 확인해 주세요. 진단 기록을 읽을 수 없어요.';}
    }
    toggle.onclick=()=>{try{localStorage.setItem(off,enabled()?'1':'0');note.textContent=enabled()?'자동 기록을 켰습니다.':'새 기록 저장을 중지했습니다.';render();}catch{note.textContent='설정을 저장할 수 없습니다.';}};
    clear.onclick=()=>{if(confirm('이 환경의 음성 진단 기록 전체를 삭제할까요? 학습 기록과 보석은 유지됩니다.'))try{localStorage.removeItem(key);render();note.textContent='진단 기록을 삭제했습니다.';}catch{note.textContent='삭제하지 못했습니다.';}};
    render();
  }
  function notice(){
    try{return enabled()?'말하기 결과와 인식 문구는 이 기기에 저장돼요. 부모 메뉴에서 끌 수 있어요.':'말하기 진단 기록이 꺼져 있어요.';}
    catch{return '이 기기에 말하기 기록을 저장할 수 없어요.';}
  }
  window.WASpeechLog={begin,show,notice};
})();
