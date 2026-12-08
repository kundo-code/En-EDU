(() => {
  const files = ['lulu.webp', 'momo.webp', 'milky.webp', 'coco.webp'];
  const ranks = [1, 3, 5, 10, 20, 30];
  const stages = ['🌱', '🍀', '🧣', '🧭', '🌟', '👑'];
  const stageColors = ['#d7e3b5', '#96bc92', '#81c1bc', '#a8b4df', '#eac275', '#e8a691'];
  const messages = {
    right: '잘했어냥!', wrong: '괜찮아, 다시 해보자!', combo3: '멋진 콤보!',
    combo5: '최고다냥!', combo10: '전설의 콤보!', level: '새로운 레벨!',
    chest: '보물 발견!', finish: '오늘도 수고했어!', perfect: '완벽해!',
    reward: '반짝반짝!', pet: '골골골 ♥', rest: '편안히 쉬어냥'
  };
  const art={'🎀':'<path d="M50 20L29 10Q20 23 29 34L50 24L71 34Q80 23 71 10Z" fill="#e98aa7" stroke="#a94d75" stroke-width="2"/><circle cx="50" cy="22" r="6" fill="#ffcadb"/>','🧣':'<path d="M23 72Q50 85 77 72L75 84Q50 94 25 84Z" fill="#438d83" stroke="#27645c" stroke-width="2"/><path d="M62 83L76 98L85 91L73 80" fill="#438d83"/>','👑':'<path d="M30 25L25 7L41 16L50 3L59 16L75 7L70 25Z" fill="#f5cc69" stroke="#a77b32" stroke-width="2"/><circle cx="50" cy="17" r="4" fill="#d8758c"/>'};
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  }

  function portrait(width) {
    const cat = read('wa-cat-v21');
    const xp = ['school200-v1', 'wordAdventure600v1'].reduce((sum, key) => sum + (Number(read(key).xp) || 0), 0);
    const level = 1 + Math.floor(xp / 100);
    const stage = Math.max(0, ranks.filter(rank => level >= rank).length - 1);
    const el = document.createElement('span');
    el.className = 'cat-portrait';
    el.style.width = width;
    el.style.setProperty('--stage-color', stageColors[stage]);
    el.dataset.stage = stage + 1;
    const img = document.createElement('img');
    img.src = files[cat.cat] || files[1];
    img.alt = cat.name || '모모';
    img.width = img.height = 192;
    const accessory = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    accessory.setAttribute('viewBox', '0 0 100 100');
    accessory.setAttribute('aria-hidden', 'true');
    accessory.innerHTML = art[cat.outfit] || '';
    const badge = document.createElement('span');
    badge.className = 'cat-stage';
    badge.textContent = stages[stage];
    badge.setAttribute('aria-label', '성장 ' + (stage + 1) + '단계');
    el.append(img, accessory, badge);
    return el;
  }

  window.waCatPortrait = portrait;
  window.waCatRefresh = () => {
    for (const el of document.querySelectorAll('.wa-fox,.wa-companion-pet')) {
      const next = portrait(el.matches('.wa-fox') ? '100%' : '96px');
      if (el.firstElementChild?.outerHTML !== next.outerHTML) el.replaceChildren(next);
    }
  };

  let lastAnimation;
  let timer;
  window.waCatReact = type => {
    if (!messages[type]) return;
    window.waCatRefresh();
    const el = document.querySelector('.hero-portrait .cat-portrait')
      || document.querySelector('.wa-companion .cat-portrait') || document.querySelector('#wa-growth .cat-portrait');
    if (!el) return;
    const host = el.closest('.hero,.wa-companion,#wa-growth');
    let caption = host.querySelector('.cat-caption');
    if (!caption) {
      caption = document.createElement('span');
      caption.className = 'cat-caption';
      caption.setAttribute('role', 'status');
      host.append(caption);
    }
    caption.textContent = messages[type];
    clearTimeout(timer);
    timer = setTimeout(() => { caption.textContent = ''; }, 2200);
    lastAnimation?.cancel();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const frames = type === 'wrong' ? ['rotate(0)', 'rotate(-7deg)', 'rotate(5deg)', 'rotate(0)']
      : type === 'rest' ? ['scale(1)', 'scale(.95)', 'scale(1)']
      : ['translateY(0)', 'translateY(-13px) scale(1.06)', 'translateY(0)'];
    lastAnimation = el.animate?.(frames.map(transform => ({transform})), {duration: type === 'rest' ? 1100 : 650});
  };

  if (!document.querySelector('.hero #fox')) {
    const companion = document.createElement('div');
    companion.className = 'wa-companion';
    const pet = document.createElement('button');
    pet.type = 'button';
    pet.className = 'wa-companion-pet';
    pet.setAttribute('aria-label', '고양이 쓰다듬기');
    pet.onclick = () => (window.waEvent || window.waCatReact)('pet');
    const host = document.querySelector('main') || document.body;
    companion.append(pet);
    const banner = document.querySelector('.adventure-banner');
    if (banner) banner.after(companion);
    else host.prepend(companion);
    document.body.classList.toggle('wa-study', /\/(?:school|phonics|smart|library)(?:\.html)?\/?$/.test(location.pathname));
  }
  window.waCatRefresh();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) window.waCatReact('rest');
  });
})();
