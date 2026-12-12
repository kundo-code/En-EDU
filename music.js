(() => {
  const get = (key, fallback) => {try {return localStorage.getItem(key) ?? fallback;} catch {return fallback;}};
  const put = (key, value) => {try {localStorage.setItem(key, value);} catch {}};
  const saved = Number(get('wa-music-volume', '10'));
  let enabled = get('wa-music', 'on') === 'on';
  let volume = Number.isFinite(saved) ? Math.max(0, Math.min(1, saved / 100)) : 0.1;
  let active = true, studying = false, pending = false;
  const page = location.pathname.replace(/\/$/, '').split('/').pop().replace(/\.html$/, '');
  const audio = new Audio((['school','phonics','smart'].includes(page) || (page === 'adventure' && !location.search)) ? 'cozy.mp3' : 'garden.mp3');
  audio.loop = true;
  audio.preload = 'none';
  const panel = document.createElement('details');
  panel.id = 'wa-audio-settings';
  panel.innerHTML = `<summary aria-label="배경 음악 · 효과음 설정" title="배경 음악 · 효과음 설정">⚙</summary>
    <fieldset>
      <legend>배경 음악</legend>
      <label><input type="checkbox"> 배경 음악 켜기</label>
      <label class="wa-audio-volume">음량 <input type="range" min="0" max="100" aria-label="배경 음악 음량"> <output></output></label>
    </fieldset>
    <p role="status" hidden></p>`;
  const [toggle, range] = panel.querySelectorAll('input');
  const output = panel.querySelector('output');
  const error = panel.querySelector('p');
  if (window.waEffectsSettings) panel.append(window.waEffectsSettings);
  const canVibrate = typeof navigator.vibrate === 'function';
  let taps = get('wa-haptic','on') !== 'off';
  function pulse() {
    try { return navigator.vibrate(15); } catch { return false; }
  }
  if (canVibrate) {
    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = taps;
    label.append(check,' 버튼 진동');
    panel.append(label);
    check.onchange = () => {
      taps = check.checked;
      put('wa-haptic', taps ? 'on' : 'off');
      if (taps) pulse();
    };
  }
  // One trusted activation per tap, including controls created during a game.
  document.addEventListener('click', event => {
    if (!event.isTrusted || !event.detail) return;
    const el = event.target.closest('button,a[href],summary,[role="button"],input[type=button],input[type=submit],.academy-games label,.academy-tracks label');
    if (!el || el.closest(':disabled,[aria-disabled="true"]') || el.control?.disabled) return;
    if (canVibrate && taps && pulse()) return;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.animate?.([{filter:'brightness(.92)'},{filter:'brightness(1)'}],120);
    }
  }, true);
  const style = document.createElement('style');
  style.textContent = `
    .wa-toolbar{position:sticky;top:0;z-index:150;display:grid;grid-template-columns:minmax(0,1fr) 44px;align-items:start;gap:6px;padding:6px 0;margin-bottom:10px;background:#f4faf4f5;backdrop-filter:blur(12px);border-radius:15px}
    .wa-toolbar .wa-links{flex:1;display:flex;align-items:stretch;gap:5px;flex-wrap:wrap}
    .wa-toolbar nav,.wa-toolbar .adventure-nav{display:contents;position:static}
    .wa-toolbar .wa-links :is(button,a),#wa-audio-settings summary{box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-decoration:none;min-height:44px;margin:0;padding:6px 9px;border:1px solid #cadfd2;border-radius:13px;background:white;color:#214c3a;font:700 14px system-ui;word-break:keep-all;box-shadow:0 2px 0 #214c3a12}
    .wa-toolbar .wa-main{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
    .wa-toolbar .wa-main nav button{padding:5px 0;font-size:13px;max-width:none;min-width:0;white-space:nowrap}
    .wa-toolbar .wa-context{grid-column:1/-1}
    .wa-toolbar .wa-context:empty{display:none}
    .wa-toolbar .wa-context :is(button,a){min-height:40px;padding:5px 10px;font-size:13px}
    #wa-audio-settings{grid-column:2;grid-row:1}
    @media(max-width:350px){.wa-toolbar .wa-main nav button{font-size:12px}.wa-toolbar .wa-main{gap:2px}}
    .wa-toolbar .wa-links [aria-pressed=true],#wa-audio-settings[open] summary{background:#225b45;color:white}
    #wa-audio-settings{box-sizing:border-box;margin:0;padding:0;flex:none;color:#254438;border:0;background:none}
    #wa-audio-settings summary{font-size:24px;width:44px;list-style:none;margin-left:auto}
    #wa-audio-settings summary::-webkit-details-marker{display:none}
    #wa-audio-settings[open]{position:absolute;right:0;top:6px;width:min(340px,100%);max-height:80vh;overflow:auto;background:#fffaf0;padding:0 10px 12px;border-radius:15px;box-shadow:0 8px 28px #143c3033}
    .wa-toolbar:has(details[open]) #wa-audio-settings{z-index:2;grid-column:auto;grid-row:auto}
    .wa-toolbar:has(details[open]){min-height:56px;box-sizing:border-box}
    body.wa-playing .wa-companion,body.wa-playing #wa-growth,body.wa-unit .wa-companion,body.wa-unit #wa-growth,body.wa-study .wa-companion{display:none!important}
    @media print{.wa-toolbar{display:none}}
    #wa-audio-settings summary { cursor:pointer; font-weight:700; }
    #wa-audio-settings fieldset { margin:12px 0 0; padding:8px 12px; min-width:0; border:1px solid #decda6; border-radius:10px; }
    #wa-audio-settings input[type=checkbox]{width:20px;height:20px;min-height:0;vertical-align:middle;margin:0 6px 0 0;accent-color:#286549}
    #wa-audio-settings legend { font-weight:700; }
    #wa-audio-settings .wa-audio-volume { display:flex; align-items:center; gap:12px; margin-top:8px; }
    #wa-audio-settings input[type="range"] { flex:1; min-width:0; width:auto; margin:0; accent-color:#388c46; }
    #wa-audio-settings output { font-size:0.875em; }
  `;
  document.head.append(style);
  toggle.checked = enabled;
  function updateVolume() {
    const next = !!document.querySelector('#practice-game, #choices, #opts, #spell, #answers, .test-paper, .adventure-clue');
    studying = next;
    document.body.classList.toggle('wa-playing',next);
    document.body.classList.toggle('wa-unit',!!document.querySelector('#unit-scroll'));
    audio.volume = volume;
    toggle.checked = enabled && !studying;
    toggle.disabled = studying;
    range.disabled = studying;
    const value = String(Math.round(audio.volume * 100));
    if (range.value !== value) range.value = value;
    const label = studying ? '게임 중 · 배경음악 꺼짐' : value + '%';
    if (output.textContent !== label) output.textContent = label;
  }
  function sync() {
    updateVolume();
    if (studying || !enabled || !active || document.hidden) {audio.pause(); return;}
    if (audio.paused && !pending) {
      pending = true;
      audio.play().catch(() => {active = false;}).finally(() => {pending = false;});
    }
  }
  toggle.onchange = () => {enabled = toggle.checked; put('wa-music', enabled ? 'on' : 'off'); active = true; sync();};
  range.oninput = () => {
    const value = Number(range.value) / 100;
    if (!studying) {volume = value; put('wa-music-volume', range.value);}
    updateVolume();
  };
  const host = document.querySelector('main') || document.body;
  const bar=document.createElement('div');
  bar.className='wa-toolbar';
  const primary=document.createElement('div');
  primary.className='wa-links wa-main';
  const links=document.createElement('div');
  links.className='wa-links wa-context';
  bar.append(primary,panel,links);
  host.prepend(bar);
  const menu=document.querySelector('body > nav');
  if(menu) primary.append(menu);
  else {
    const nav=document.createElement('nav');
    nav.setAttribute('aria-label','메인 메뉴');
    for(const [tab,label] of [['home','🏠 홈'],['map','🗺️ 모험'],['library','📚 단어장'],['parent','📊 부모']]){
      const item=document.createElement('button');
      item.type='button';
      item.textContent=label;
      item.dataset.tab=tab;
      item.onclick=()=>{
        window.waStopSpeaking?.();
        window.speechSynthesis?.cancel();
        location.assign('index.html#'+tab);
      };
      nav.append(item);
    }
    primary.append(nav);
    // Preserve page-specific navigation, replacing the old duplicate home link.
    const local=host.querySelector('.adventure-nav');
    if(local){
      local.querySelector('a[href="index.html"], a[href="/"]')?.remove();
      links.append(local);
    }
    const oldHome=host.querySelector(':scope > p > a:is([href="index.html"],[href="/"]),:scope > a:is([href="index.html"],[href="/"])');
    if(oldHome){
      const parent=oldHome.parentElement;
      oldHome.remove();
      if(parent.tagName==='P'&&!parent.textContent.trim())parent.remove();
    }
  }
  const phonicsMap=host.querySelector('header button[onclick="home()"]');
  if(phonicsMap)links.append(phonicsMap);
  const screen=host.querySelector('#app,#smart');
  if(screen){
    // Keep the original handlers; a marker expires on every screen replacement.
    let marker,previous;
    const moveBack=()=>{
      if(marker?.isConnected)return;
      previous?.remove();
      const back=screen.querySelector('button[onclick="home()"],#back,#home') ||
        Array.from(screen.children).find(el=>el.tagName==='BUTTON'&&el.textContent==='← 지도') ||
        screen.querySelector('.wa-return');
      if(!back)return;
      if(phonicsMap){back.remove();return;}
      marker=document.createComment('navigation');
      back.replaceWith(marker);
      previous=back;
      links.append(back);
    };
    new MutationObserver(moveBack).observe(screen,{childList:true,subtree:true});
    moveBack();
  }
  document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target))panel.open=false;});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&panel.open){panel.open=false;panel.querySelector('summary').focus();}
  });
  const activate = () => {active = true; sync();};
  document.addEventListener('pointerdown', activate, {passive:true});
  document.addEventListener('keydown', activate);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => {active = false; audio.pause();});
  window.addEventListener('pageshow', activate);
  new MutationObserver(sync).observe(host, {childList:true, subtree:true});
  // Game screens pause music without changing the saved home preference.
  setInterval(sync, 250);
  audio.addEventListener('error', () => {error.hidden = false; error.textContent = '배경 음악 파일을 확인해 주세요.';});
  sync();
})();

// Fit text-only controls after layout, including newly rendered UNITs and labels.
(() => {
  const selector='button, .academy-exchange, .shop-wallet > a, a.action';
  const dirty=new Set();
  let frame=0;
  function fit(){
    frame=0;
    const visible=[...dirty].filter(b=>b.isConnected&&!b.childElementCount&&b.clientWidth&&b.textContent.trim());
    dirty.clear();
    for(const b of visible){
      b.style.removeProperty('font-size');
      b.style.whiteSpace='nowrap';
      b.style.minWidth='0';
    }
    const sizes=visible.map(b=>{
      if(b.scrollWidth<=b.clientWidth)return 0;
      const css=getComputedStyle(b), pad=parseFloat(css.paddingLeft)+parseFloat(css.paddingRight);
      return Math.max(10,Math.floor(parseFloat(css.fontSize)*(b.clientWidth-pad-1)/Math.max(1,b.scrollWidth-pad)*10)/10);
    });
    visible.forEach((b,i)=>{if(sizes[i])b.style.fontSize=sizes[i]+'px';});
    for(const b of visible){
      if(b.scrollWidth>b.clientWidth+1){
        b.style.whiteSpace='normal';
        b.style.overflowWrap='anywhere';
      }
    }
  }
  function queue(b){
    dirty.add(b);
    if(!frame)frame=requestAnimationFrame(fit);
  }
  const width=new WeakMap();
  const observer=new ResizeObserver(items=>{
    for(const {target:b} of items){
      if(width.get(b)!==b.clientWidth){width.set(b,b.clientWidth);queue(b);}
    }
  });
  function attach(node){
    if(node.nodeType!==1)return;
    if(node.matches(selector)){observer.observe(node);queue(node);}
    for(const b of node.querySelectorAll(selector)){observer.observe(b);queue(b);}
  }
  attach(document.body);
  new MutationObserver(records=>{
    for(const r of records){
      if(r.target.matches?.(selector))queue(r.target);
      r.addedNodes.forEach(attach);
      for(const n of r.removedNodes)if(n.nodeType===1&&!n.isConnected){
        observer.unobserve(n);
        for(const b of n.querySelectorAll(selector))observer.unobserve(b);
      }
    }
  }).observe(document.body,{childList:true,subtree:true});
  document.fonts?.ready.then(()=>document.querySelectorAll(selector).forEach(queue));
})();
