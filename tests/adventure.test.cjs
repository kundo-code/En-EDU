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

test('four stages use one word, retry holds progress, reload resumes, concurrent completion never awards family points', async () => {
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
  assert.equal(reopened.balance(reopened.read()), 0);
  await assert.rejects(reopened.answer('2000-01-01', 0, word.k), /날짜/);
});

test('reward defaults, PIN hash, approval, payment, decline refund, and duplicate request protection', async () => {
  const {game} = harness();
  assert.deepEqual(Array.from(game.read().rewards.filter(r => r.active && !r.category), r => [r.name, r.cost]),
    [['용돈 1,000원', 10], ['고양이 카페', 200], ['놀이공원',400]]);
  assert.equal(game.read().rewards.length, 25);
  await assert.rejects(game.request('cash-1000'), /PIN/);
  await assert.rejects(game.newPin('123'), /4~8/);
  const pin = await game.newPin('4729');
  assert.notEqual(pin.hash, '4729');
  assert.equal(await game.hashPin('4729', pin.salt), pin.hash);
  assert.notEqual(await game.hashPin('4728', pin.salt), pin.hash);
  await game.update(state => {
    state.pin = pin;
    state.testEconomy.credits = 210;
  });
  await game.request('cash-1000');
  await assert.rejects(game.request('cash-1000'), /처리 중/);
  const first = game.read().requests[0];
  await assert.rejects(game.update(s => game.transition(s, first.id, 'paid')), /이미 처리/);
  await game.update(s => game.transition(s, first.id, 'approved'));
  await game.update(s => game.transition(s, first.id, 'paid'));
  assert.equal(game.balance(game.read()), 200);
  assert.ok(game.read().requests[0].paidAt);
  await game.request('cat-cafe');
  const second = game.read().requests[1];
  assert.equal(game.balance(game.read()), 0);
  await assert.rejects(game.request('cash-1000'), /포인트/);
  await game.update(s => game.transition(s, second.id, 'declined'));
  assert.equal(game.balance(game.read()), 200);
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

test('repricing preserves existing requests and subsequent parent price edits', async () => {
  const key = 'wa-adventure-v22';
  const state = {
    missions: {today: {step: 4}}, pin: null,
    requests: [{rewardId: 'cash-1000', cost: 1, status: 'paid'}],
    rewards: [{id: 'cash-1000', name: '우리집 용돈', cost: 9, active: true}]
  };
  const {game} = harness({[key]: JSON.stringify(state)});
  assert.equal(game.balance(game.read()), 0);
  assert.equal(game.read().rewards.find(r => r.id === 'cash-1000').cost, 10);
  assert.equal(game.collections.length, 6);
  assert.equal(game.read().rewards.filter(r => r.category).length, 18);
  const reward = game.read().rewards.find(r => r.id === 'family-v1-dinner');
  assert.equal(reward.cost * game.pointsPerStamp, 100);
  await game.update(s => { s.rewards.find(r => r.id === reward.id).active = false; });
  assert.equal(game.read().rewards.find(r => r.id === reward.id).active, false);
});

test('successive daily missions retain progress and pay gems once per correct stage, never points', async()=>{
 const {game,window,load}=harness();const date=window.WA2.day();
 await game.update(s=>{s.missions[date]=game.makeMission(fixtures,{});});
 for(let i=0;i<4;i++)await game.answer(date,i,game.read().missions[date].questions[i].answer);
 assert.equal(game.gems(),40);assert.equal(game.balance(game.read()),0);
 const next=await Promise.all([game.nextMission(date,date,fixtures,{}),game.nextMission(date,date,fixtures,{})]);
 assert.equal(next.filter(r=>r.stale).length,1);
 const reopened=load();const key=reopened.read().activeMissions[date];assert.equal(key,date+'#2');
 assert.equal(reopened.read().missions[date].step,4);
 for(let i=0;i<3;i++)await reopened.answer(key,i,reopened.read().missions[key].questions[i].answer);
 const reveal=await reopened.revealSpelling(key);assert.ok(reveal.answer);
 assert.equal((await reopened.answer(key,3,reveal.answer)).earned,0);
 assert.equal(reopened.gems(),70);assert.equal(reopened.balance(reopened.read()),0);
 await reopened.nextMission(date,key,fixtures,{});
 assert.equal(Object.keys(reopened.read().missions).length,3);
});
test('reward repricing keeps request prices and user-created rewards intact and runs once',async()=>{
 const {game}=harness({'wa-adventure-v22':JSON.stringify({missions:{},requests:[{id:'old',name:'고양이 카페',cost:7,status:'paid'}],pin:null,rewards:[{id:'cat-cafe',name:'고양이 카페',cost:7,active:true},{id:'custom-1',name:'우리집 보상',cost:13,active:true}]})});
 await game.update(s=>{});assert.equal(game.read().requests[0].cost,7);
 assert.equal(game.read().rewards.find(r=>r.id==='custom-1').cost,13);
 assert.equal(game.read().rewards.find(r=>r.id==='cat-cafe').cost,200);
 await game.update(s=>{s.rewards.find(r=>r.id==='cat-cafe').cost=210;});
 assert.equal(game.read().rewards.find(r=>r.id==='cat-cafe').cost,210);
});
