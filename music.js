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
  panel.style.cssText = 'margin:12px auto;padding:10px;max-width:520px;background:#fff8e8;border-radius:12px;color:#254438';
  panel.innerHTML = '<summary>🎵 배경 음악 설정</summary><label><input type="checkbox"> 배경 음악 켜기</label> <label>음량 <input type="range" min="0" max="100" aria-label="배경 음악 음량"></label> <output></output>';
  const [toggle, range] = panel.querySelectorAll('input');
  const output = panel.querySelector('output');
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
  audio.addEventListener('error', () => {panel.querySelector('summary').textContent = '🎵 배경 음악 파일을 확인해 주세요.';});
  sync();
})();
