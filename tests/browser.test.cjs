const {test} = require('node:test');
const assert = require('node:assert/strict');
const {mkdirSync} = require('node:fs');
const {chromium} = require('playwright');

test('mobile browser preserves legacy state, completes a mission and runs offline', async () => {
  const root = 'http://127.0.0.1:8000';
  const browser = await chromium.launch();
  try {
    mkdirSync('test-screens', {recursive: true});
    const context = await browser.newContext({viewport: {width: 360, height: 780}, reducedMotion: 'reduce'});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const old = {
      'school200-v1': '{"xp":400}', 'wordAdventure600v1': '{"xp":290}',
      'wa-cat-v21': '{"cat":2,"name":"밀키","outfit":"🎀","pets":14}',
      'wa-growth-v13': '{"gems":26}', 'wa-sound': 'off',
      'wa-volume': '53', 'wa-music': 'off', 'wa-music-volume': '18'
    };
    await page.goto(root);
    await page.evaluate(old => {
      for (const [key, value] of Object.entries(old)) localStorage.setItem(key, value);
    }, old);
    await page.reload();
    await page.getByText('오프라인 학습 준비 완료!', {exact: true}).waitFor();
    assert.equal(await page.locator('.hero-portrait img').getAttribute('src'), 'milky.webp');
    assert.equal(await page.locator('.hero-portrait .cat-portrait').getAttribute('data-stage'), '3');
    await page.screenshot({path: 'test-screens/home-mobile.png'});

    await page.getByRole('button', {name: '🏠 홈', exact: true}).click();
    await page.getByRole('link', {name: '4단계 오늘의 미션'}).click();
    await page.getByRole('button', {name: '미션 시작'}).click();
    const answers = await page.evaluate(() => {
      const date = window.WA2.day();
      return window.WAAdventure.read().missions[date].questions.map(q => q.answer);
    });
    const wrong = page.locator('.adventure-choices button').filter({hasNotText: answers[0]}).first();
    await wrong.click();
    await page.getByText('한 번 더 도전해 봐요.', {exact: true}).waitFor();
    await page.getByRole('button', {name: answers[0], exact: true}).click();
    await page.reload();
    await page.getByRole('heading', {name: /2 \/ 4/}).waitFor();
    await page.getByRole('button', {name: answers[1], exact: true}).click();
    await page.getByRole('button', {name: answers[2], exact: true}).click();
    await page.getByLabel('영어 철자').fill(answers[3]);
    await page.getByRole('button', {name: '확인', exact: true}).click();
    await page.getByRole('heading', {name: '오늘의 미션 완료'}).waitFor();
    await page.getByRole('link', {name: '가족 보상 상점으로 가기'}).click();
    await page.getByRole('heading', {name: '⭐ 0 포인트'}).waitFor();
    await page.screenshot({path: 'test-screens/rewards-mobile.png'});

    for (const [key, value] of Object.entries(old)) {
      if (key !== 'wa-growth-v13') assert.equal(await page.evaluate(k => localStorage.getItem(k), key), value);
    }
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('wa-growth-v13')).gems), 26);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await context.setOffline(true);
    await page.goto(root + '/adventure?view=shop');
    await page.getByRole('heading', {name: '⭐ 0 포인트'}).waitFor();
    await page.goto(root + '/school');
    await page.getByText('WORD ADVENTURE', {exact: false}).first().waitFor();
    const range = await page.evaluate(async () => {
      const response = await fetch('garden.mp3', {headers: {Range: 'bytes=0-19'}});
      return [response.status, (await response.arrayBuffer()).byteLength];
    });
    assert.deepEqual(range, [206, 20]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('cat reactions animate and background music plays independently of effects', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      const AudioConstructor = window.Audio;
      window.Audio = new Proxy(AudioConstructor, {
        construct(target, args) {
          const audio = Reflect.construct(target, args);
          if (/^(cozy|garden)\.mp3$/.test(args[0])) window.testBackgroundMusic = audio;
          return audio;
        }
      });
    });
    await page.goto('http://127.0.0.1:8000/adventure.html');
    const reactions = {
      right: '잘했어냥!', wrong: '괜찮아, 다시 해보자!', combo3: '멋진 콤보!',
      level: '새로운 레벨!', rest: '편안히 쉬어냥', reward: '반짝반짝!'
    };
    for (const [reaction, caption] of Object.entries(reactions)) {
      const running = await page.evaluate(type => {
        window.waCatReact(type);
        return document.querySelector('.wa-companion .cat-portrait').getAnimations()
          .some(animation => ['pending', 'running'].includes(animation.playState));
      }, reaction);
      assert.equal(running, true, reaction);
      await page.getByText(caption, {exact: true}).waitFor();
    }
    await page.locator('#wa-audio-settings summary').click();
    await page.getByLabel('배경 음악 켜기').check();
    await page.waitForFunction(() => window.testBackgroundMusic.currentTime > 0, undefined, {timeout: 8000});
    const settings = await page.evaluate(() => ({
      audio: new URL(window.testBackgroundMusic.currentSrc).pathname,
      volume: window.testBackgroundMusic.volume,
      paused: window.testBackgroundMusic.paused
    }));
    assert.deepEqual(settings, {audio: '/cozy.mp3', volume: 0.1, paused: false});
    assert.equal(await page.locator('#wa-audio-settings').getByLabel('효과음 음량').count(), 1);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#wa-effects-settings input')).position), 'static');
    await page.getByRole('button', {name: '🔊 효과음 ON'}).click();
    await page.getByRole('button', {name: '🔇 효과음 OFF'}).waitFor();
    assert.equal(await page.evaluate(() => window.testBackgroundMusic.paused), false);
  } finally {
    await browser.close();
  }
});

test('legacy photo OCR recognizes a synthetic vocabulary sheet', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent('<main style="font: bold 62px Arial; padding: 45px; color: black; background: white">apple : fruit<br>cherry : fruit</main>');
    const sheet = await page.locator('main').screenshot();
    await page.goto('http://127.0.0.1:8000/library.html');
    await page.locator('#ocr-layout').selectOption('one');
    await page.locator('#photo').setInputFiles({name: 'vocabulary.png', mimeType: 'image/png', buffer: sheet});
    await page.getByText(/인식 완료.*검수하세요/).waitFor({timeout: 60000});
    const recognized = await page.locator('#entry').inputValue();
    assert.match(recognized, /apple/i);
    assert.match(recognized, /cherry/i);
  } finally {
    await browser.close();
  }
});

test('tap, wrong answer and correct answer play their assigned MP3 files', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      window.playedEffects = [];
      const AudioConstructor = window.Audio;
      window.Audio = new Proxy(AudioConstructor, {
        construct(target, args) {
          const audio = Reflect.construct(target, args);
          if (args[0]?.startsWith('sfx/')) {
            audio.addEventListener('playing', () => window.playedEffects.push(args[0]));
          }
          return audio;
        }
      });
    });
    await page.goto('http://127.0.0.1:8000/adventure.html');
    await page.locator('#wa-audio-settings summary').click();
    const heard = filename => page.waitForFunction(name =>
      window.playedEffects.some(path => path.endsWith(name)), filename);
    assert.equal(await page.locator('#wa-audio-settings').getByLabel('효과음 음량').count(), 1);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#wa-effects-settings input')).position), 'static');
    await page.getByRole('button', {name: '🔊 효과음 ON'}).click();
    await page.getByRole('button', {name: '🔇 효과음 OFF'}).click();
    await heard('alexzavesa-water-drop-tap-4-463593.mp3');
    await page.getByRole('button', {name: '미션 시작'}).click();
    const answer = await page.evaluate(() =>
      window.WAAdventure.read().missions[window.WA2.day()].questions[0].answer);
    await page.locator('.adventure-choices button').filter({hasNotText: answer}).first().click();
    await heard('tanweraman-angry-cat-hq-sound-effect-240675.mp3');
    await page.getByRole('button', {name: answer, exact: true}).click();
    await heard('sound_garage-cat-meow-8-fx-306184.mp3');
  } finally {
    await browser.close();
  }
});


test('music defaults to 10%, pauses throughout games and speech, restores home settings',async()=>{
 const browser=await chromium.launch();try{
 const page=await browser.newPage();
 await page.addInitScript(()=>{
  const NativeAudio=window.Audio;
  window.Audio=new Proxy(NativeAudio,{construct(target,args){const a=Reflect.construct(target,args);if(/^(cozy|garden)\.mp3$/.test(args[0]))window.testMusic=a;return a;}});
 });
 await page.goto('http://127.0.0.1:8000/school.html');
 assert.equal(await page.getByLabel('배경 음악 켜기').isChecked(),true);
 await page.locator('#wa-audio-settings summary').click();
 await page.waitForFunction(()=>window.testMusic.currentTime>0);
 assert.equal(await page.evaluate(()=>window.testMusic.volume),0.1);
 await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 await page.waitForFunction(()=>window.testMusic.paused);
 assert.equal(await page.getByLabel('배경 음악 켜기').isEnabled(),false);
 // Force speech-busy state and invoke speech to detect any audio pause hook.
 await page.evaluate(()=>{
  window.musicPauses=0; window.testMusic.addEventListener('pause',()=>window.musicPauses++);
  Object.defineProperty(speechSynthesis,'speaking',{configurable:true,get:()=>true});
  Object.defineProperty(speechSynthesis,'pending',{configurable:true,get:()=>true});
  window.beforeSpeech=window.testMusic.currentTime;
  speechSynthesis.speak(new SpeechSynthesisUtterance('Hello, welcome to our learning garden.'));
 });
 await page.waitForTimeout(800);
 assert.equal(await page.evaluate(()=>window.testMusic.currentTime),await page.evaluate(()=>window.beforeSpeech));
 assert.equal(await page.evaluate(()=>window.musicPauses),0);
 assert.equal(await page.evaluate(()=>window.testMusic.paused),true);
 await page.getByRole('button',{name:'← 지도',exact:true}).click();
 await page.waitForFunction(()=>window.testMusic.volume===0.1 && !window.testMusic.paused);
 await page.getByRole('radio',{name:'📝 학원 시험 테스트'}).check();
 await page.getByRole('button',{name:'선택한 범위로 시작'}).click();
 await page.waitForFunction(()=>window.testMusic.paused);
 assert.equal(await page.getByLabel('배경 음악 켜기').isEnabled(),false);
 await page.getByRole('button',{name:'← 학원마을 지도',exact:true}).click();
 await page.locator('#wa-audio-settings summary').click();
 await page.getByLabel('배경 음악 켜기').uncheck();
 await page.reload();assert.equal(await page.getByLabel('배경 음악 켜기').isChecked(),false);
 assert.equal(await page.evaluate(()=>localStorage.getItem('wa-music')),'off');
 }finally{await browser.close();}
});

test('adventure is the default tab and home hero links directly back to the map', async()=>{
 const browser=await chromium.launch();try {
 const page=await browser.newPage({viewport:{width:390,height:844}});await page.goto('http://127.0.0.1:8000/');
 const map = await page.locator('[data-page="map"] section').first().boundingBox();
 const profile = await page.locator('#wa-growth').boundingBox();
 const cat = await page.locator('#wa-growth .cat-portrait').boundingBox();
 const info = await page.locator('#wa-growth .wa-info').boundingBox();
 assert.ok(Math.abs(map.width-profile.width)<=1);
 assert.ok(cat.width>76 && cat.x+cat.width<=info.x);
 assert.equal(await page.locator('#wa-growth .wa-info .wa-track').count(),1);
 assert.equal(await page.locator('[data-page="map"]').isVisible(),true);
 assert.equal(await page.getByRole('button',{name:'🗺️ 모험',exact:true}).getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:'🏠 홈',exact:true}).click();
 await page.getByRole('button',{name:'모험 월드맵으로 이동',exact:true}).click();
 assert.equal(await page.locator('[data-page="map"]').isVisible(),true);
 await page.getByRole('button',{name:'🏠 홈',exact:true}).click();
 await page.getByRole('link',{name:/영어 모험을 떠나볼까/}).press('Enter');
 assert.equal(await page.locator('[data-page="map"]').isVisible(),true);
 await page.reload();assert.equal(await page.locator('[data-page="map"]').isVisible(),true);
 await page.goto('http://127.0.0.1:8000/#parent');
 assert.equal(await page.locator('[data-page="parent"]').isVisible(),true);
 }finally{await browser.close();}
});
