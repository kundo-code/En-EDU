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
  const importedKey=key+'-comparison', platforms=['Safari','홈 화면 PWA'];
  const fields=['시각(UTC)','환경','모드','교재','UNIT','제시어','인식 1순위','인정 후보','중간 결과','결과','코드','시작부터(ms)','발화 종료 후(ms)'];
  function imported(){
    const rows=JSON.parse(localStorage.getItem(importedKey)||'[]');
    if(!Array.isArray(rows))throw Error('invalid store');
    return rows;
  }
  // V2.9 files carry no UUID. Include the full result to preserve adjacent retries.
  function identity(r){
    return JSON.stringify([r.at,r.env,r.mode,r.book,r.unit,r.word,r.heard,r.accepted,r.partial,r.code,r.ms,r.after]);
  }
  function combine(...sources){
    const unique=new Map();
    for(const rows of sources)for(const r of rows)unique.set(identity(r),r);
    return [...unique.values()].sort((a,b)=>b.at-a.at);
  }
  function parseCSV(text){
    const fail=()=>{throw Error('WORD ADVENTURE에서 저장한 원본 CSV를 선택해 주세요.');};
    const lines=text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
    if(lines.length<2||lines.length>2001)fail();
    function unpack(line){
      // The app always quotes every field and removes embedded line breaks.
      const tokens=line.match(/"(?:[^"]|"")*"/g);
      if(!tokens||tokens.length!==fields.length||tokens.join(',')!==line)fail();
      return tokens.map(token=>token.slice(1,-1).replaceAll('""','"').replace(/^'(?=\s*[=+@-])/,''));
    }
    if(unpack(lines.shift()).some((v,i)=>v!==fields[i]))fail();
    return lines.map(line=>{
      const [time,env,mode,book,unit,word,heard,accepted,flag,,code,duration,end]=unpack(line);
      const at=Date.parse(time),ms=Number(duration),after=end===''?null:Number(end);
      if(!Number.isFinite(at)||new Date(at).toISOString()!==time||!platforms.includes(env)&&env!=='기타 브라우저'||
         !['UNIT 단어장','자유 연습'].includes(mode)||!word.trim()||!code||!['Y','N'].includes(flag)||
         !/^\d{1,10}$/.test(duration)||end!==''&&(!/^\d{1,10}$/.test(end)||after>ms)||
         [book,unit,word,heard,accepted,code].some(v=>v.length>120))fail();
      return {at,env,mode,book,unit,word,heard,accepted,partial:flag==='Y',code,ms,after};
    });
  }
  const mean=values=>values.length?values.reduce((sum,x)=>sum+x,0)/values.length:null;
  function stats(rows){
    const attempts=rows.filter(counted),passed=attempts.filter(r=>r.code==='match').length;
    const scored=attempts.filter(r=>['match','mismatch'].includes(r.code));
    const failures=new Map();
    for(const r of attempts)if(r.code!=='match')failures.set(reason(r),(failures.get(reason(r))||0)+1);
    return {n:attempts.length,passed,rate:attempts.length?100*passed/attempts.length:null,
      ms:mean(scored.map(r=>r.ms)),after:mean(scored.map(r=>r.after).filter(Number.isFinite)),failures};
  }
  function comparison(rows,host,add){
    const sides=platforms.map(env=>rows.filter(r=>r.env===env));
    const [left,right]=sides.map(stats);
    const box=add('section','',host,'compare');
    const pct=s=>s.n?s.rate.toFixed(1)+'%':'—';
    const ratio=s=>s.n?s.passed+' / '+s.n:'—';
    add('h3','Safari · 홈 화면 PWA 비교',box);
    function table(parent,label){
      const t=add('table','',parent);
      t.setAttribute('aria-label',label);
      const head=add('tr','',add('thead','',t));
      for(const name of [label,'Safari','홈 PWA'])add('th',name,head).scope='col';
      const body=add('tbody','',t);
      return (name,a,b)=>{
        const tr=add('tr','',body);
        add('th',name,tr).scope='row';
        for(const v of [a,b])add('td',v,tr);
      };
    }
    const row=table(box,'비교 항목');
    row('정답 인식률',pct(left),pct(right));
    row('인정 / 시도',ratio(left),ratio(right));
    row('시작 → 판정',seconds(left.ms),seconds(right.ms));
    row('발화 끝 → 판정',seconds(left.after),seconds(right.after));
    for(const cause of new Set([...left.failures.keys(),...right.failures.keys()])){
      row(cause,...[left,right].map(s=>s.n?(s.failures.get(cause)||0)+'회':'—'));
    }
    if(!left.n||!right.n){
      add('p','비교할 시도가 없는 환경은 —로 표시합니다. 조회 조건을 확인하거나 다른 환경에서 저장한 CSV를 가져오세요.',box,'sub');
      return;
    }
    const delta=left.rate-right.rate;
    let summary=Math.abs(delta)<0.05?'두 환경의 인식률이 같습니다.':(delta>0?'Safari':'홈 화면 PWA')+'의 인식률이 '+Math.abs(delta).toFixed(1)+'%p 높습니다.';
    if(left.ms!==null&&right.ms!==null&&Math.abs(left.ms-right.ms)>=5)
      summary+=' '+(left.ms<right.ms?'Safari':'홈 화면 PWA')+'에서 평균 '+seconds(Math.abs(left.ms-right.ms))+' 빨리 판정했습니다.';
    add('p',summary,box,'insight');
    if(Math.min(left.n,right.n)<10)add('p','한쪽 시도가 10회 미만입니다. 결과는 참고용으로 보세요.',box,'sub');
    const groups=sides.map(side=>{
      const map=new Map();
      for(const r of side.filter(counted)){
        const k=JSON.stringify([r.book,r.unit,r.word.trim().toLowerCase()]);
        if(!map.has(k))map.set(k,[]);
        map.get(k).push(r);
      }
      return map;
    });
    const shared=[...groups[0].keys()].filter(k=>groups[1].has(k));
    if(!shared.length){add('p','같은 교재와 UNIT에서 양쪽 모두 연습한 단어가 없습니다.',box,'sub');return;}
    const details=add('details','',box);
    add('summary','공통 단어 '+shared.length+'개 비교',details);
    add('small','같은 교재·UNIT·제시어 기준입니다. 숫자는 정답 인정 횟수 / 시도 횟수입니다.',details);
    const wordRow=table(details,'공통 단어');
    const common=shared.map(k=>({r:groups[0].get(k)[0],pair:groups.map(g=>stats(g.get(k)))}));
    const gap=item=>Math.abs(item.pair[0].rate-item.pair[1].rate);
    for(const {r,pair} of common.sort((a,b)=>gap(b)-gap(a))){
      wordRow([r.word,r.book,r.unit&&'U'+r.unit].filter(Boolean).join(' · '),...pair.map(ratio));
    }
  }
  function download(rows){
    const values=rows.map(r=>[new Date(r.at).toISOString(),r.env,r.mode,r.book,r.unit,r.word,r.heard,r.accepted,r.partial?'Y':'N',reason(r),r.code,r.ms,r.after]);
    function quote(v){
      const s=String(v??'').replace(/[\r\n]/g,' ');
      return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
    }
    const csv=[fields,...values].map(row=>row.map(quote).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');
    link.download='word-adventure-'+environment().replaceAll(' ','-')+'-'+Date.now()+'.csv';link.href=url;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function show(parent){
    const root=document.createElement('section');root.id='speech-report';parent.append(root);
    function add(tag,text,host=root,cls=''){
      const el=document.createElement(tag);el.textContent=text;el.className=cls;host.append(el);return el;
    }
    add('h2','🎙️ 음성 인식 진단');
    add('p','현재 환경 · '+environment()+'  /  자동 기록 최근 300건',root,'sub');
    const transfer=add('div','',root,'transfer');
    add('strong','다른 환경의 기록 연결',transfer);
    add('p','다른 환경의 부모 화면에서 이 기기 CSV를 저장한 뒤 여기서 가져오세요. 새 기록은 다시 가져와야 합니다. 같은 기록은 한 번만 집계합니다.',transfer,'sub');
    const tools=add('div','',transfer,'actions');
    const send=add('button','이 기기 CSV 저장',tools);
    const receive=add('button','CSV 가져오기',tools);
    const picker=add('input','',transfer);
    picker.type='file';picker.accept='.csv,text/csv';picker.multiple=true;picker.hidden=true;
    const info=add('p','',transfer,'sub');
    const remove=add('button','가져온 기록만 삭제',transfer);
    const feedback=add('p','',transfer,'sub');feedback.setAttribute('role','status');
    receive.onclick=()=>picker.click();
    send.onclick=()=>download(read());
    remove.onclick=()=>{
      if(!confirm('가져온 비교 기록만 삭제할까요? 이 환경에서 수집한 원본 기록은 유지됩니다.'))return;
      try{localStorage.removeItem(importedKey);render();feedback.textContent='가져온 기록을 삭제했습니다.';}
      catch{feedback.textContent='삭제하지 못했습니다.';}
    };
    picker.onchange=async()=>{
      const files=Array.from(picker.files);picker.value='';
      if(!files.length)return;
      receive.disabled=true;
      try{
        if(files.length>5||files.some(f=>f.size>3000000))throw Error('한 번에 3MB 이하 파일을 최대 5개 선택하세요.');
        const incoming=(await Promise.all(files.map(async f=>parseCSV(await f.text())))).flat();
        if(!root.isConnected)return;
        const local=read(),prior=imported(),existing=new Set(combine(local,prior).map(identity));
        const fresh=combine(incoming).filter(r=>!existing.has(identity(r)));
        const merged=combine(prior,fresh);
        if(merged.length>1500)throw Error('가져온 기록은 1,500건까지 보관합니다. 기존 비교 기록을 CSV로 저장한 뒤 정리하세요.');
        if(fresh.length)localStorage.setItem(importedKey,JSON.stringify(merged));
        days.value='0';env.value='';mode.value='';render();
        feedback.textContent='추가 '+fresh.length+'건 · 중복 제외 '+(incoming.length-fresh.length)+'건';
      }catch(e){feedback.textContent=e.name==='Error'?e.message:'가져오지 못했습니다. 파일과 저장 공간을 확인하세요.';}
      finally{receive.disabled=false;}
    };
    const options=add('div','',root,'filters');
    function filter(label,items){
      const el=add('select','',options);el.setAttribute('aria-label',label);
      for(const [value,text] of items)add('option',text,el).value=value;
      el.onchange=render;return el;
    }
    const mode=filter('학습 방식',[['','방식 전체'],['UNIT 단어장','UNIT 단어장'],['자유 연습','자유 연습']]);
    const env=filter('실행 환경',[['','환경 전체'],...['Safari','홈 화면 PWA','기타 브라우저'].map(x=>[x,x])]);
    const days=filter('조회 기간',[[0,'기간 전체'],[1,'최근 24시간'],[7,'최근 7일'],[30,'최근 30일']]);
    const compare=add('div','');
    add('h3','상세 기록',root);
    root.append(env);env.className='detail-env';
    const data=add('div','');
    const actions=add('div','',root,'actions');
    const toggle=add('button','',actions),csv=add('button','CSV 저장',actions),clear=add('button','이 환경 원본 삭제',actions);
    const note=add('p','',root,'sub');note.setAttribute('role','status');
    add('p','음성 원본은 앱에 저장하지 않습니다. CSV에는 인식된 문구가 포함됩니다. 하단 CSV는 필터에 맞는 상세 기록을 저장합니다. 원본과 가져온 기록은 따로 삭제할 수 있습니다.',root,'sub');
    function render(){
      data.replaceChildren();compare.replaceChildren();
      try{
        const on=enabled();
        toggle.textContent=on?'자동 기록 끄기':'자동 기록 켜기';
        toggle.setAttribute('aria-pressed',String(on));
        const all=read(),external=imported();
        send.disabled=!all.length;remove.hidden=!external.length;
        info.textContent='원본 '+all.length+'건 · 가져온 기록 '+external.length+'건';
        const since=Number(days.value)?Date.now()-Number(days.value)*86400000:0;
        const pool=combine(all,external).filter(r=>r.at>=since&&(!mode.value||r.mode===mode.value));
        comparison(pool,compare,add);
        const rows=pool.filter(r=>!env.value||r.env===env.value);
        const localIds=new Set(all.map(identity));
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
            add('small',new Date(r.at).toLocaleString('ko-KR')+' · '+r.env+(localIds.has(identity(r))?'':' · 가져옴'),item);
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
    clear.onclick=()=>{if(confirm('이 환경에서 자동 수집한 원본만 삭제할까요? 가져온 기록은 유지됩니다. 학습 기록과 보석은 유지됩니다.'))try{localStorage.removeItem(key);render();note.textContent='진단 기록을 삭제했습니다.';}catch{note.textContent='삭제하지 못했습니다.';}};
    render();
  }
  function notice(){
    try{return enabled()?'말하기 결과와 인식 문구는 이 기기에 저장돼요. 부모 메뉴에서 끌 수 있어요.':'말하기 진단 기록이 꺼져 있어요.';}
    catch{return '이 기기에 말하기 기록을 저장할 수 없어요.';}
  }
  window.WASpeechLog={begin,show,notice};
})();
