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
  panel.innerHTML = `<summary>🎵 배경 음악 · 효과음 설정</summary>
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
  const style = document.createElement('style');
  style.textContent = `
    #wa-audio-settings { margin:14px 0; padding:12px; background:#fff8e8; border-radius:12px; color:#254438; }
    #wa-audio-settings summary { cursor:pointer; font-weight:700; }
    #wa-audio-settings fieldset { margin:12px 0 0; padding:8px 12px; min-width:0; border:1px solid #decda6; border-radius:10px; }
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
  host.append(panel);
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
