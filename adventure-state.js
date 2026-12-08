(() => {
  const key = 'wa-adventure-v22';
  const rewards = [
    ['cash-1000', '용돈 1,000원', 7, true], ['cash-2000', '용돈 2,000원', 14, false],
    ['cash-3000', '용돈 3,000원', 21, false], ['cash-5000', '용돈 5,000원', 35, false],
    ['sauna', '찜질방', 10, false], ['cat-cafe', '고양이 카페', 7, true],
    ['park', '놀이공원', 28, false]
  ];

  const collections = [
    ['family', '💗 가족과 함께하는 특별한 시간', [
      ['movie', '🎬', '가족 영화관', '영화 선택권', 120],
      ['outing', '🧺', '가족 나들이', '장소 선택권', 300],
      ['camp', '⛺', '가족 캠핑·피크닉', '특별한 하루', 500]
    ]],
    ['experience', '🎮 내가 좋아하는 경험', [
      ['board', '🎲', '보드게임하기', '', 50],
      ['cook', '👩‍🍳', '내가 고른 요리 만들기', '', 80],
      ['craft', '🎨', '만들기·공예', '레고·미술 등', 100]
    ]],
    ['choices', '👑 나만의 선택권', [
      ['dinner', '🍕', '오늘의 저녁 메뉴 선택', '', 30],
      ['weekend', '🗓️', '주말 활동 선택권', '', 150],
      ['day-plan', '📋', '하루 계획 직접 정하기', '', 200]
    ]],
    ['growth', '📖 배움과 성장', [
      ['book', '📚', '갖고 싶은 책 한 권', '', 800],
      ['hobby', '🥁', '새로운 취미 체험하기', '베이킹·그림·댄스 등', 250],
      ['tools', '✏️', '특별한 공부 도구', '예쁜 필통·스티커 등', 180]
    ]],
    ['little-joys', '🎁 소소하지만 확실한 행복', [
      ['stationery', '🍀', '스티커·문구 선물하기', '', 50],
      ['snack', '🧁', '좋아하는 간식 선택권', '', 70],
      ['accessory', '🎀', '예쁜 소품 고르기', '', 120]
    ]],
    ['celebrate', '🏆 특별 보상', [
      ['party', '🎂', '미니 파티', '가족 축하 시간', 400],
      ['theme', '🎡', '테마 활동 하루', '놀이공원·전시회 등', 600],
      ['special-gift', '🎁', '나만의 특별 선물', '미리 정한 선물', 800]
    ]]
  ];
  const pointsPerStamp = 10;
  const catalog = collections.flatMap(([category, , entries]) =>
    entries.map(([id, icon, name, description, points]) => ({
      id: 'family-v1-' + id, category, icon, name, description,
      cost: points / pointsPerStamp, active: true
    }))
  );

  function read() {
    const raw = localStorage.getItem(key);
    const state = raw ? JSON.parse(raw) : {
      missions: {}, requests: [], pin: null,
      rewards: rewards.map(([id, name, cost, active]) => ({id, name, cost, active}))
    };
    const savedIds = new Set(state.rewards.map(reward => reward.id));
    state.rewards.push(...catalog.filter(reward => !savedIds.has(reward.id)).map(reward => ({...reward})));
    // Freeze earned legacy credit once; future daily missions never mint family points.
    state.testEconomy ??= {legacyCredit: Object.values(state.missions).filter(m => m.step === 4).length,
      gems: 0, credits: 0, claims: {}, conversions: [], tests: [], draft: null,
      gemsPerExchange: 100};
    state.testEconomy.growthSpent ??= 0;
    // One-time price revision. Existing requests retain their original cost.
    if (!state.rewardPricesV2) {
      const prices = {'cash-1000':100,'cash-2000':200,'cash-3000':300,'cash-5000':500,
        'cat-cafe':2000,'park':4000,'sauna':1500,
        'movie':1500,'outing':3000,'camp':5000,'board':50,'cook':1000,'craft':1500,
        'dinner':100,'weekend':150,'day-plan':200,'book':1500,'hobby':2500,'tools':1000,
        'stationery':300,'snack':500,'accessory':1000,'party':3000,'theme':4000,'special-gift':5000};
      for (const reward of state.rewards) {
        const price = prices[reward.id] ?? prices[reward.id.replace('family-v1-', '')];
        if (price) reward.cost = price / 10;
        if (reward.id === 'park') reward.active = true;
      }
      state.rewardPricesV2 = true;
    }
    if (!state.bookPriceV3) {
      const book = state.rewards.find(reward => reward.id === 'family-v1-book');
      if (book) book.cost = 800 / pointsPerStamp;
      state.bookPriceV3 = true;
    }
    return state;
  }

  function update(change) {
    const save = () => {
      const state = read();
      const result = change(state);
      localStorage.setItem(key, JSON.stringify(state));
      return result;
    };
    return navigator.locks ? navigator.locks.request(key, save) : Promise.resolve().then(save);
  }

  const normalize = value => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  const costIsValid = cost => Number.isInteger(cost) && cost >= 1 && cost <= 999;
  const balance = state => state.testEconomy.legacyCredit + state.testEconomy.credits
    - state.requests.filter(r => r.status !== 'declined').reduce((total, r) => total + r.cost, 0);

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function makeMission(words, stats) {
    const eligible = words.filter(w => typeof w.w === 'string' && /[a-z]/i.test(w.w)
      && typeof w.k === 'string' && w.k.trim());
    const recent = new Set(Object.values(read().missions).slice(-7).map(m => m.word?.id));
    const fresh = eligible.filter(w => !recent.has(w.id));
    const pool = shuffle(fresh.length ? fresh : eligible);
    const word = pool.sort((a, b) => Number(stats[b.id]?.due <= Date.now())
      - Number(stats[a.id]?.due <= Date.now()))[0];
    if (!word) throw new Error('학습할 단어를 단어장에 추가해 주세요.');
    const answer = typeof word.h === 'string' && /^[a-z]+$/i.test(word.h)
      && word.w.toLowerCase().includes(word.h.toLowerCase()) ? word.h.toLowerCase()
      : word.w.match(/[a-z]+/i)[0].slice(0, 2).toLowerCase();
    const choices = (correct, values) => shuffle([correct, ...[...new Set(values)]
      .filter(value => normalize(value) !== normalize(correct)).slice(0, 3)]);
    return {
      word: {id: word.id, w: word.w, k: word.k}, step: 0, attempts: 0,
      questions: [
        {answer: word.k, choices: choices(word.k, shuffle(eligible).map(w => w.k))},
        {answer: word.w, choices: choices(word.w, shuffle(eligible).map(w => w.w))},
        {answer, choices: choices(answer, ['sh', 'ch', 'th', 'ea', 'ou', 'st'])},
        {answer: word.w}
      ]
    };
  }

  function answer(date, step, value) {
    return update(state => {
      if (window.WA2.day() !== date.split('#')[0]) throw new Error('날짜가 바뀌었어요. 오늘의 미션을 시작해 주세요.');
      const mission = state.missions[date];
      if (!mission || mission.step !== step || step >= 4) return {stale: true};
      const expected = mission.questions[step].answer;
      const correct = normalize(value) === normalize(expected);
      mission.attempts++;
      let earned = 0;
      if (correct) {
        mission.step++;
        if (!mission.revealed) {earned = 10; state.testEconomy.gems += earned;}
      }
      return {correct, expected, earned, id: mission.word.id, complete: mission.step === 4};
    });
  }

  function request(id) {
    return update(state => {
      const reward = state.rewards.find(r => r.id === id && r.active);
      if (!state.pin) throw new Error('부모님이 먼저 PIN을 설정해 주세요.');
      if (!reward || reward.cost > balance(state)) throw new Error('신청 가능한 보상과 포인트를 확인해 주세요.');
      if (state.requests.some(r => r.rewardId === id && ['pending', 'approved'].includes(r.status))) {
        throw new Error('처리 중인 신청이 있어요.');
      }
      state.requests.push({
        id: crypto.randomUUID(), rewardId: id, name: reward.name, cost: reward.cost,
        status: 'pending', requestedAt: Date.now()
      });
    });
  }

  function gems(state = read()) {
    let growth = {};
    try { growth = JSON.parse(localStorage.getItem('wa-growth-v13')) || {}; } catch {}
    return Math.max(0, (Number(growth.gems) || 0) - state.testEconomy.growthSpent) + state.testEconomy.gems;
  }

  function nextMission(date, expectedKey, words, stats) {
    return update(state => {
      if (date !== window.WA2.day()) throw Error('날짜가 바뀌었어요. 오늘의 미션을 열어 주세요.');
      const current = state.activeMissions?.[date] || date;
      if (current !== expectedKey || state.missions[current]?.step !== 4) return {stale:true};
      const round = Number(current.split('#')[1] || 1) + 1;
      const key = date + '#' + round;
      state.missions[key] = makeMission(words, stats);
      state.activeMissions ??= {}; state.activeMissions[date] = key;
      return {key};
    });
  }

  function revealSpelling(key, finish = false) {
    return update(state => {
      if (key.split('#')[0] !== window.WA2.day()) throw Error('날짜가 바뀌었어요. 오늘의 미션을 열어 주세요.');
      const mission = state.missions[key];
      if (!mission || mission.step !== 3) return {stale:true};
      mission.revealed = true;
      if (finish) {mission.step = 4; mission.skipped = true;}
      return {answer: mission.questions[3].answer};
    });
  }

  function exchange() {
    return update(state => {
      const wallet = state.testEconomy;
      const amount = wallet.gemsPerExchange;
      if (!Number.isInteger(amount) || amount < 1 || gems(state) < amount) throw new Error('전환할 보석이 부족해요.');
      const fromWallet = Math.min(wallet.gems, amount);
      wallet.gems -= fromWallet;
      wallet.growthSpent += amount - fromWallet;
      wallet.credits += 1; // Internal legacy accounting unit = 10 family points.
      wallet.conversions.push({id: crypto.randomUUID(), at: Date.now(), gems: amount, points: 10});
    });
  }

  function transition(state, id, next) {
    const item = state.requests.find(r => r.id === id);
    const allowed = {pending: ['approved', 'declined'], approved: ['paid', 'declined']};
    if (!allowed[item?.status]?.includes(next)) throw new Error('이미 처리된 신청이에요.');
    item.status = next;
    item[next + 'At'] = Date.now();
  }

  async function hashPin(pin, salt) {
    const encoder = new TextEncoder();
    const material = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveBits']);
    const result = await crypto.subtle.deriveBits({
      name: 'PBKDF2', hash: 'SHA-256', iterations: 210000, salt: encoder.encode(salt)
    }, material, 256);
    return Array.from(new Uint8Array(result), b => b.toString(16).padStart(2, '0')).join('');
  }

  async function newPin(pin) {
    if (!/^\d{4,8}$/.test(pin)) throw new Error('PIN은 숫자 4~8자리로 입력해 주세요.');
    const salt = crypto.randomUUID();
    return {salt, hash: await hashPin(pin, salt)};
  }

  window.WAAdventure = {gems, nextMission, revealSpelling, exchange, collections, pointsPerStamp, read, update, balance, makeMission, answer, request, transition, hashPin, newPin, costIsValid};
})();
