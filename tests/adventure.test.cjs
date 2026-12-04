const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {webcrypto} = require('node:crypto');
const {createContext, runInContext} = require('node:vm');

const read = path => readFileSync(new URL('../' + path, 'file://' + __filename), 'utf8');
const fixtures = [
  {id: 'a', w: 'cherry', k: '체리', h: 'ch'},
  {id: 'b', w: 'plum', k: '자두', h: 'pl'},
  {id: 'c', w: 'apple', k: '사과', h: 'pp'},
  {id: 'd', w: 'pear', k: '배', h: 'ea'}
];

function harness(initial = {}) {
  const data = new Map(Object.entries(initial));
  const window = {};
  let queue = Promise.resolve();
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
  const context = createContext({
    window, localStorage: storage, crypto: webcrypto, TextEncoder,
    navigator: {locks: {request: (_, action) => {
      const current = queue.then(action);
      queue = current.catch(() => {});
      return current;
    }}}
  });
  const load = () => {
    for (const path of ['v2-engine.js', 'adventure-state.js']) runInContext(read(path), context);
    return window.WAAdventure;
  };
  return {game: load(), window, storage, load};
}

test('four stages use one word, retry holds progress, reload resumes, concurrent completion awards one stamp', async () => {
  const {game, window, load} = harness();
  const date = window.WA2.day();
  await game.update(state => { state.missions[date] = game.makeMission(fixtures, {}); });
  const mission = game.read().missions[date];
  const word = mission.word;
  assert.equal(mission.questions[0].answer, word.k);
  assert.equal(mission.questions[1].answer, word.w);
  assert.ok(word.w.includes(mission.questions[2].answer));
  assert.equal(mission.questions[3].answer, word.w);
  assert.ok(mission.questions.slice(0, 3).every(q => q.choices.length === 4));
  assert.equal((await game.answer(date, 0, '오답')).correct, false);
  assert.equal(game.read().missions[date].step, 0);
  assert.equal((await game.answer(date, 0, word.k)).correct, true);
  const reopened = load();
  assert.equal(reopened.read().missions[date].step, 1);
  assert.equal(reopened.read().missions[date].attempts, 2);
  await reopened.answer(date, 1, word.w);
  await reopened.answer(date, 2, mission.questions[2].answer);
  assert.equal(reopened.balance(reopened.read()), 0);
  const outcomes = await Promise.all([
    reopened.answer(date, 3, ' ' + word.w.toUpperCase() + ' '),
    reopened.answer(date, 3, word.w)
  ]);
  assert.equal(outcomes.filter(r => r.complete).length, 1);
  assert.equal(outcomes.filter(r => r.stale).length, 1);
  assert.equal(reopened.balance(reopened.read()), 1);
  await assert.rejects(reopened.answer('2000-01-01', 0, word.k), /날짜/);
});

test('reward defaults, PIN hash, approval, payment, decline refund, and duplicate request protection', async () => {
  const {game} = harness();
  assert.deepEqual(Array.from(game.read().rewards.filter(r => r.active && !r.category), r => [r.name, r.cost]),
    [['용돈 1,000원', 7], ['고양이 카페', 7]]);
  assert.equal(game.read().rewards.length, 25);
  await assert.rejects(game.request('cash-1000'), /PIN/);
  await assert.rejects(game.newPin('123'), /4~8/);
  const pin = await game.newPin('4729');
  assert.notEqual(pin.hash, '4729');
  assert.equal(await game.hashPin('4729', pin.salt), pin.hash);
  assert.notEqual(await game.hashPin('4728', pin.salt), pin.hash);
  await game.update(state => {
    state.pin = pin;
    for (let i = 1; i <= 14; i++) state.missions[i] = {step: 4};
  });
  await game.request('cash-1000');
  await assert.rejects(game.request('cash-1000'), /처리 중/);
  const first = game.read().requests[0];
  await assert.rejects(game.update(s => game.transition(s, first.id, 'paid')), /이미 처리/);
  await game.update(s => game.transition(s, first.id, 'approved'));
  await game.update(s => game.transition(s, first.id, 'paid'));
  assert.equal(game.balance(game.read()), 7);
  assert.ok(game.read().requests[0].paidAt);
  await game.request('cat-cafe');
  const second = game.read().requests[1];
  assert.equal(game.balance(game.read()), 0);
  await assert.rejects(game.request('cash-1000'), /스탬프/);
  await game.update(s => game.transition(s, second.id, 'declined'));
  assert.equal(game.balance(game.read()), 7);
});

test('existing XP, custom library, growth, character, events and sound settings remain byte-for-byte intact', async () => {
  const initial = {
    'school200-v1': '{"xp":400}', 'wordAdventure600v1': '{"xp":290}',
    'wa-cat-v21': '{"cat":2,"name":"밀키","outfit":"🎀","pets":14}',
    'wa-growth-v13': '{"gems":26}', 'wa-smart-v14': '{"s0":{"due":1}}',
    'wa-custom-v15': '{"words":[],"exams":{}}', 'wa-v2-events': '[{"id":"s0","ok":true}]',
    'wa-sound': 'off', 'wa-volume': '53', 'wa-music': 'on', 'wa-music-volume': '18'
  };
  const {game, storage} = harness(initial);
  await game.update(s => { s.missions.sample = game.makeMission(fixtures, {}); });
  for (const [key, value] of Object.entries(initial)) assert.equal(storage.getItem(key), value);
});

test('versioned service worker caches real core assets and serves offline navigation and audio ranges', async () => {
  const scope = 'https://story.example/';
  const listeners = {};
  const entries = new Map();
  const key = path => new URL(typeof path === 'string' ? path : path.url, scope).href;
  const root = new URL('../', 'file://' + __filename);
  const cache = {
    async add(path) { this.put(path, new Response(readFileSync(new URL(path === './' ? './index.html' : path, root)))); },
    async addAll(paths) { for (const path of paths) await this.add(path); },
    async put(path, response) { entries.set(key(path), response); },
    async match(path, options) {
      const url = new URL(key(path));
      if (options?.ignoreSearch) url.search = '';
      return entries.get(url.href)?.clone();
    }
  };
  const worker = {
    location: {origin: new URL(scope).origin}, registration: {scope},
    skipWaiting() {}, clients: {claim() {}},
    addEventListener: (type, handler) => { listeners[type] = handler; }
  };
  runInContext(read('sw.js'), createContext({
    self: worker, caches: {open: async () => cache, keys: async () => []}, Response, URL,
    fetch: async () => { throw new Error('offline'); }
  }));
  for (const type of ['install', 'activate']) {
    let settled;
    listeners[type]({waitUntil: promise => { settled = promise; }});
    await settled;
  }
  function request(path, mode, headers = {}) {
    let response;
    listeners.fetch({request: {url: scope + path, mode, method: 'GET', headers: new Headers(headers)},
      respondWith: promise => { response = promise; }});
    return response;
  }
  assert.match(await (await request('adventure.html?view=parent', 'navigate')).text(), /오늘의 미션/);
  assert.match(await (await request('adventure?view=shop', 'navigate')).text(), /오늘의 미션/);
  assert.equal((await request('school', 'navigate')).status, 200);
  for (const scene of ['garden', 'study', 'map', 'shop']) assert.equal((await request('scenes/' + scene + '.webp')).status, 200);
  const audio = await request('garden.mp3', 'same-origin', {range: 'bytes=0-19'});
  assert.equal(audio.status, 206);
  assert.equal((await audio.arrayBuffer()).byteLength, 20);
  assert.equal((await request('garden.mp3', 'same-origin', {range: 'bytes=invalid'})).status, 416);
});

test('family catalog preserves legacy requests and customized prices', async () => {
  const key = 'wa-adventure-v22';
  const state = {
    missions: {today: {step: 4}}, pin: null,
    requests: [{rewardId: 'cash-1000', cost: 1, status: 'paid'}],
    rewards: [{id: 'cash-1000', name: '우리집 용돈', cost: 9, active: true}]
  };
  const {game} = harness({[key]: JSON.stringify(state)});
  assert.equal(game.balance(game.read()), 0);
  assert.equal(game.read().rewards.find(r => r.id === 'cash-1000').cost, 9);
  assert.equal(game.collections.length, 6);
  assert.equal(game.read().rewards.filter(r => r.category).length, 18);
  const reward = game.read().rewards.find(r => r.id === 'family-v1-dinner');
  assert.equal(reward.cost * game.pointsPerStamp, 30);
  await game.update(s => { s.rewards.find(r => r.id === reward.id).active = false; });
  assert.equal(game.read().rewards.find(r => r.id === reward.id).active, false);
});
