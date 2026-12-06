(() => {
  const key = 'wa-cat-v21';
  const names = ['루루', '모모', '밀키', '코코'];
  const files = ['lulu.webp', 'momo.webp', 'milky.webp', 'coco.webp'];
  const hero = document.querySelector('.hero #fox');
  if (!hero) return;

  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  const state = {cat: 1, name: '모모', outfit: '', pets: 0, ...saved};
  const section = hero.closest('section');
  const portrait = document.createElement('button');
  portrait.type = 'button';
  portrait.className = 'hero-portrait';
  hero.after(portrait);
  hero.hidden = true;
  hero.style.display = 'none';
  const box = document.createElement('section');
  section.after(box);
  box.innerHTML = '<h2>🐾 나의 고양이</h2><div id="cat-picks"></div><p><label>이름 <input id="cat-name" maxlength="20"></label> <button id="cat-save">이름 저장</button> <button id="cat-pet">쓰다듬기</button></p><label>꾸미기 <select id="cat-outfit"><option value="">기본</option><option>🎀</option><option>🧣</option><option>👑</option></select></label><p id="cat-msg" role="status"></p>';
  const byId = id => document.getElementById(id);

  function render() {
    portrait.replaceChildren(window.waCatPortrait('clamp(110px, 22vw, 180px)'));
    portrait.setAttribute('aria-label', '모험 월드맵으로 이동');
    section.querySelector('h1').textContent = state.name + '와 영어 모험을 떠나볼까?';
    byId('cat-name').value = state.name;
    byId('cat-outfit').value = state.outfit;
    byId('cat-msg').textContent = '교감 ' + state.pets + '회';
    for (const button of byId('cat-picks').children) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.cat) === state.cat));
    }
    window.waCatRefresh();
  }

  function change(values) {
    try {
      localStorage.setItem(key, JSON.stringify({...state, ...values}));
      Object.assign(state, values);
      render();
      return true;
    } catch {
      byId('cat-msg').textContent = '고양이 설정을 저장하지 못했어요.';
      return false;
    }
  }

  names.forEach((name, i) => {
    const button = document.createElement('button');
    const image = document.createElement('img');
    image.src = files[i];
    image.alt = '';
    image.width = 54;
    image.height = 54;
    image.style.cssText = 'display:block;object-fit:contain';
    button.type = 'button';
    button.append(image, document.createTextNode(name));
    button.dataset.cat = i;
    button.onclick = () => change({cat: i, name});
    byId('cat-picks').append(button);
  });
  byId('cat-save').onclick = () => change({name: byId('cat-name').value.trim() || names[state.cat] || '모모'});
  byId('cat-outfit').onchange = () => change({outfit: byId('cat-outfit').value});
  function pet() {
    if (change({pets: (Number(state.pets) || 0) + 1})) window.waEvent?.('pet');
  }
  portrait.onclick = () => document.querySelector('[data-tab="map"]')?.click();
  byId('cat-pet').onclick = pet;
  render();
})();
