(() => {
  const game = window.WAAdventure;
  const engine = window.WA2;
  const byId = id => document.getElementById(id);
  const content = byId('adventure-content');
  const status = byId('adventure-status');
  const view = new URLSearchParams(location.search).get('view');
  const speechView=view==='parent' && new URLSearchParams(location.search).get('report')==='speech';
  const levels = ['뜻 맞히기', '듣고 단어 고르기', '핵심 철자 찾기', '직접 철자 쓰기'];
  const labels = {pending: '승인 대기', approved: '승인 완료', paid: '지급 완료', declined: '반려'};
  let parentSession = null;
  let sessionTimer;
  let busy = false;

  function element(tag, text, parent = content) {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }

  function button(text, action, parent = content) {
    const node = element('button', text, parent);
    node.type = 'button';
    node.onclick = () => run(action, node);
    return node;
  }

  async function run(action, control) {
    if (busy) return;
    status.textContent = '';
    busy = true;
    control.disabled = true;
    try {
      await action();
    } catch (error) {
      status.textContent = error.message || '저장에 실패했어요. 다시 시도해 주세요.';
    } finally {
      busy = false;
      control.disabled = false;
    }
  }

  function speak(word) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      status.textContent = '이 브라우저에서는 영어 발음을 재생할 수 없어요.';
      return;
    }
    window.waStop?.();
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    const voices = speechSynthesis.getVoices();
    utterance.voice = voices.find(v => v.localService && v.lang === 'en-US')
      || voices.find(v => v.localService && /^en[-_]/i.test(v.lang)) || null;
    utterance.rate = 0.85;
    utterance.onerror = event => {
      if (!['interrupted', 'canceled'].includes(event.error)) {
        status.textContent = '영어 발음을 재생하지 못했어요. 영어 음성이 설치되어 있는지 확인해 주세요.';
      }
    };
    speechSynthesis.speak(utterance);
  }

  function renderMission(state) {
    const date = engine.day();
    const missionKey = state.activeMissions?.[date] || date;
    const mission = state.missions[missionKey];
    if (!mission) {
      element('p', '오늘의 단어 하나를 네 가지 방법으로 연습해요.');
      button('미션 시작', async () => {
        const words = [...window.WA_WORDS, ...(window.waCustomWords?.() || [])];
        await game.update(data => {
          data.missions[date] ??= game.makeMission(words, engine.read('wa-smart-v14', {}));
        });
        window.waEvent?.('start');
        render();
      });
      return;
    }

    if (mission.step === 4) {
      element('h2', '오늘의 미션 완료');
      element('p', '잘했어요! 모은 보석을 가족 상점에서 포인트로 바꿀 수 있어요.');
      element('p', '오늘의 단어 · ' + mission.word.w + ' · ' + mission.word.k);
      button('다음 미션 계속하기', async () => {
        await game.nextMission(date, missionKey, [...window.WA_WORDS, ...(window.waCustomWords?.() || [])], engine.read('wa-smart-v14', {}));
        render();
      });
      element('p', '오늘 ' + Object.entries(state.missions).filter(([key,m]) => key.split('#')[0] === date && m.step === 4).length + '개 미션 완료 · 💎 ' + game.gems(state) + '개');
      element('a', '가족 보상 상점으로 가기').href = 'adventure.html?view=shop';
      return;
    }

    const {step, word, questions} = mission;
    element('h2', (step + 1) + ' / 4 · ' + levels[step]);
    const clue = step === 0 ? word.w : step === 1 ? '영어 발음을 듣고 알맞은 단어를 고르세요.'
      : step === 2 ? word.w.replace(new RegExp(questions[step].answer, 'i'), '___') : word.k;
    element('p', clue).className = 'adventure-clue';
    if (step === 1 || step === 3) button('🔊 영어 발음 듣기', () => speak(word.w));

    async function submit(value) {
      const result = await game.answer(missionKey, step, value);
      if (result.stale) return render();
      engine.record(result.id, result.correct, 'mission-' + (step + 1),
        step === 3 ? result.expected : undefined, step === 3 ? value : undefined);
      window.waSound?.(result.correct);
      if (result.complete) window.waCatReact?.('reward');
      status.textContent = result.complete ? '오늘의 연습을 마쳤어요!'
        : result.correct ? '정답! 보석 ' + result.earned + '개를 받았어요.' : '한 번 더 도전해 봐요.';
      if (result.correct) {
        render();
        content.querySelector('h2')?.focus();
      }
    }

    const question = questions[step];
    if (question.choices) {
      const group = element('div', '');
      group.className = 'adventure-choices';
      for (const value of question.choices) button(value, () => submit(value), group);
    } else {
      const form = element('form', '');
      const label = element('label', '영어 철자 ', form);
      const field = element('input', '', label);
      field.required = true;
      field.maxLength = Math.max(100, question.answer.length);
      field.autocomplete = 'off';
      field.autocapitalize = 'none';
      field.spellcheck = false;
      const send = element('button', '확인', form);
      async function showAnswer() {
        await game.revealSpelling(missionKey);
        render();
      }
      if (mission.revealed) {
        field.disabled = true; send.disabled = true;
        element('p', '정답: ' + question.answer + ' · 정답을 확인한 문제는 보석을 받지 않아요.');
        button('정답 확인했어요 · 다음으로', async () => {await game.revealSpelling(missionKey, true); render();});
      } else button('모르겠어요 · 정답 확인', showAnswer);

      form.onsubmit = event => {
        event.preventDefault();
        run(() => submit(field.value), send);
      };
    }
  }

  function history(state, parent = false) {
    element('h2', '보상 신청·지급 이력');
    if (!state.requests.length) element('p', '아직 신청한 보상이 없어요.');
    for (const item of [...state.requests].reverse()) {
      const row = element('article', '');
      element('strong', item.name + ' · ' + (item.cost * 10) + '포인트', row);
      element('p', labels[item.status] + ' · 신청 ' + new Date(item.requestedAt).toLocaleString('ko-KR'), row);
      for (const [key, label] of [['approvedAt', '승인'], ['paidAt', '지급'], ['declinedAt', '반려']]) {
        if (item[key]) element('p', label + ' ' + new Date(item[key]).toLocaleString('ko-KR'), row);
      }
      if (!parent || !['pending', 'approved'].includes(item.status)) continue;
      const change = next => async () => {
        await parentUpdate(data => game.transition(data, item.id, next));
        if (next === 'paid') window.waEvent?.('reward');
        render();
      };
      button(item.status === 'pending' ? '승인' : '지급 완료',
        change(item.status === 'pending' ? 'approved' : 'paid'), row);
      button('반려하고 포인트 돌려주기', change('declined'), row);
    }
  }

  function renderShop(state) {
    const balance = game.balance(state);
    const wallet = element('div', '');
    wallet.className = 'shop-wallet';
    element('h2', '⭐ ' + (balance * game.pointsPerStamp).toLocaleString('ko-KR') + ' 포인트', wallet);
    element('p', '💎 보석 ' + game.gems(state) + '개', wallet);
    element('p', '보석 ' + state.testEconomy.gemsPerExchange + '개 → 10포인트 · 연습·미션·시험에서 모은 보석을 사용할 수 있어요.', wallet);
    const convert = button('💎 보석을 10포인트로 전환', async () => {
      await game.exchange(); render(); status.textContent = '10포인트로 전환했어요.';
    }, wallet);
    convert.disabled = game.gems(state) < state.testEconomy.gemsPerExchange;
    element('a', '학원마을에서 보석 모으기', wallet).href = 'school.html';
    if (state.testEconomy.conversions.length) {
      const log = element('details', '', wallet);
      element('summary', '포인트 전환 이력', log);
      for (const entry of [...state.testEconomy.conversions].reverse()) element('p',
        new Date(entry.at).toLocaleString('ko-KR') + ' · ' + entry.gems + '💎 → ' + entry.points + '포인트', log);
    }
    element('p', '보상을 신청하면 포인트가 차감돼요. 부모님이 반려하면 다시 돌아와요.');
    if (!state.pin) element('p', '보상을 신청하려면 부모님이 먼저 PIN을 설정해 주세요.');
    element('p', '보상 기준: 1포인트 = 10원 · 체험 가격은 예상 금액이며 부모님이 조정할 수 있어요.');
    const rewards = state.rewards.filter(reward => reward.active);
    const pending = new Set(state.requests.filter(r => ['pending', 'approved'].includes(r.status)).map(r => r.rewardId));

    function collection(title, items) {
      if (!items.length) return;
      const section = element('section', '');
      section.className = 'shop-collection';
      element('h2', title, section);
      const grid = element('div', '', section);
      grid.className = 'shop-grid';
      for (const reward of items) {
        const card = element('article', '', grid);
        const icon = element('span', reward.icon || '🎁', card);
        icon.className = 'shop-icon';
        icon.setAttribute('aria-hidden', 'true');
        element('h3', reward.name, card);
        if (reward.description) element('small', reward.description, card);
        element('strong', '⭐ ' + (reward.cost * game.pointsPerStamp).toLocaleString('ko-KR'), card).className = 'shop-price';
        const request = button(pending.has(reward.id) ? '처리 중' : '신청', async () => {
          await game.request(reward.id);
          status.textContent = '부모님께 보상을 신청했어요.';
          render();
        }, card);
        request.setAttribute('aria-label', reward.name + ' 신청');
        request.disabled = !state.pin || balance < reward.cost || pending.has(reward.id);
      }
    }

    for (const [id, title] of game.collections) collection(title, rewards.filter(reward => reward.category === id));
    collection('🏡 우리 가족이 정한 보상', rewards.filter(reward => !reward.category));
    history(state);
    element('a', '부모 관리').href = 'adventure.html?view=parent';
  }

  function pinForm(label, action, confirmPin = false) {
    const form = element('form', '');
    const createField = text => {
      const field = element('input', '', element('label', text, form));
      field.type = 'password';
      field.inputMode = 'numeric';
      field.pattern = '[0-9]{4,8}';
      field.required = true;
      field.autocomplete = confirmPin ? 'new-password' : 'current-password';
      return field;
    };
    const field = createField(label + ' ');
    const confirm = confirmPin ? createField('PIN 확인 ') : null;
    const send = element('button', label, form);
    form.onsubmit = event => {
      event.preventDefault();
      const pin = field.value;
      if (confirm && confirm.value !== pin) {
        status.textContent = 'PIN 확인 값이 달라요.';
        return;
      }
      form.reset();
      run(() => action(pin), send);
    };
  }

  function unlock(pin) {
    parentSession = pin.hash;
    clearTimeout(sessionTimer);
    sessionTimer = setTimeout(() => {
      parentSession = null;
      render();
    }, 5 * 60 * 1000);
  }

  function parentUpdate(action) {
    return game.update(state => {
      if (!parentSession || state.pin?.hash !== parentSession) throw new Error('부모 PIN을 다시 입력해 주세요.');
      action(state);
    });
  }

  function rewardForm(reward) {
    const form = element('form', '');
    form.className = 'reward-form';
    const name = element('input', '', element('label', '보상 이름 ', form));
    name.value = reward?.name || '';
    name.maxLength = 40;
    name.required = true;
    const cost = element('input', '', element('label', '포인트 (10 단위) ', form));
    cost.type = 'number';
    cost.min = '10'; cost.step = '10';
    cost.max = '9990';
    cost.required = true;
    cost.value = (reward?.cost || 7) * 10;
    const active = element('input', '', element('label', '상점에 표시 ', form));
    active.type = 'checkbox';
    active.checked = reward?.active ?? true;
    const save = element('button', reward ? '저장' : '맞춤 보상 추가', form);
    form.onsubmit = event => {
      event.preventDefault();
      run(async () => {
        const title = name.value.trim();
        const price = Number(cost.value) / 10;
        if (!title || !game.costIsValid(price)) throw new Error('보상 이름과 포인트(10 단위)를 확인해 주세요.');
        await parentUpdate(state => {
          const values = {name: title, cost: price, active: active.checked};
          if (reward) Object.assign(state.rewards.find(r => r.id === reward.id), values);
          else state.rewards.push({id: crypto.randomUUID(), ...values});
        });
        status.textContent = '보상을 저장했어요.';
        render();
      }, save);
    };
  }

  function renderParent(state) {
    if (!state.pin) {
      element('p', '부모님이 사용할 PIN을 처음 한 번 설정해 주세요. 이 기기에서만 사용됩니다.');
      pinForm('부모 PIN 설정', async value => {
        const pin = await game.newPin(value);
        await game.update(data => {
          if (data.pin) throw new Error('이미 PIN이 설정되어 있어요.');
          data.pin = pin;
        });
        unlock(pin);
        render();
      }, true);
      return;
    }

    if (state.pin.hash !== parentSession) {
      pinForm('부모 PIN 입력', async value => {
        if (Date.now() < (state.pin.retryAt || 0)) throw new Error('잠시 후 PIN을 다시 입력해 주세요.');
        const hash = await game.hashPin(value, state.pin.salt);
        const valid = await game.update(data => {
          if (data.pin.hash !== state.pin.hash) return false;
          if (Date.now() < (data.pin.retryAt || 0)) return false;
          if (hash === data.pin.hash) {
            delete data.pin.failures;
            delete data.pin.retryAt;
            return true;
          }
          data.pin.failures = (data.pin.failures || 0) + 1;
          if (data.pin.failures >= 5) data.pin.retryAt = Date.now() + 30000;
          return false;
        });
        if (!valid) throw new Error('PIN을 확인해 주세요. 여러 번 틀리면 30초 후 다시 시도할 수 있어요.');
        unlock(state.pin);
        render();
      });
      return;
    }

    button('부모 화면 잠그기', () => {
      parentSession = null;
      clearTimeout(sessionTimer);
      render();
    });
    if(speechView){
      window.WASpeechLog.show(content);
      element('a','부모 메뉴로 돌아가기').href='index.html#parent';
      return;
    }
    element('a','🎙️ 음성 인식 진단').href='adventure.html?view=parent&report=speech';
    element('h2', '보석 전환 설정');
    const exchangeForm = element('form', '');
    const threshold = element('input', '', element('label', '10포인트로 바꿀 보석 수 ', exchangeForm));
    threshold.type = 'number'; threshold.min = '1'; threshold.max = '10000'; threshold.required = true;
    threshold.value = state.testEconomy.gemsPerExchange;
    const saveExchange = element('button', '전환 기준 저장', exchangeForm);
    exchangeForm.onsubmit = event => {
      event.preventDefault();
      run(async () => {
        const value = Number(threshold.value);
        if (!Number.isInteger(value) || value < 1 || value > 10000) throw new Error('1~10000 사이의 정수를 입력해 주세요.');
        await parentUpdate(data => { data.testEconomy.gemsPerExchange = value; });
        render(); status.textContent = '전환 기준을 저장했어요.';
      }, saveExchange);
    };
    element('p', '기존 포인트와 신청 이력은 보존됩니다. 연습·미션 정답당 보석 10개, 학원 시험 테스트 정답당 20개입니다. 시험은 같은 날 같은 문항 한 번만 지급하고 오답 재도전은 연습입니다.');
    history(state, true);
    element('h2', '보상 설정');
    state.rewards.forEach(rewardForm);
    element('h2', '가족 맞춤 보상');
    rewardForm();
    element('h2', 'PIN 변경');
    pinForm('새 부모 PIN 저장', async value => {
      const pin = await game.newPin(value);
      await parentUpdate(data => { data.pin = pin; });
      unlock(pin);
      status.textContent = 'PIN을 변경했어요.';
      render();
    }, true);
    element('a', '학습 리포트').href = 'index.html#parent';
  }

  function render() {
    content.replaceChildren();
    const state = game.read();
    if (view === 'shop') renderShop(state);
    else if (view === 'parent') renderParent(state);
    else renderMission(state);
    content.querySelector('h2')?.setAttribute('tabindex', '-1');
  }

  if(speechView){
    document.body.classList.add('speech-view');
    window.addEventListener('pagehide',()=>{parentSession=null;clearTimeout(sessionTimer);content.replaceChildren();});
    window.addEventListener('pageshow',e=>{if(e.persisted)render();});
  }
  byId('adventure-title').textContent = speechView?'말하기 리포트':view === 'shop' ? '우리 가족 행복 상점'
    : view === 'parent' ? '부모 관리' : '오늘의 미션';
  document.body.classList.toggle('family-shop', view === 'shop');
  document.body.dataset.scene = ['shop', 'parent'].includes(view) ? 'shop' : 'study';
  window.addEventListener('storage', event => {
    if (event.key === 'wa-adventure-v22' && !busy) render();
  });
  try { render(); } catch (error) { status.textContent = error.message; }
})();
