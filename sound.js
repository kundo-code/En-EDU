(()=>{let ctx,enabled=true,streak=0,voices=[],volume=.65,epoch=0;const clips = {
  click: new Audio('sfx/alexzavesa-water-drop-tap-4-463593.mp3'),
  right: new Audio('sfx/sound_garage-cat-meow-8-fx-306184.mp3'),
  wrong: new Audio('sfx/tanweraman-angry-cat-hq-sound-effect-240675.mp3')
};
for (const clip of Object.values(clips)) clip.preload = 'auto';
let activeClip;
try {
  enabled = localStorage.getItem('wa-sound') !== 'off';
  const saved = Number(localStorage.getItem('wa-volume') ?? 65);
  if (Number.isFinite(saved)) volume = Math.max(0, Math.min(1, saved / 100));
} catch {}
const settings = document.createElement('fieldset');
settings.id = 'wa-effects-settings';
const legend = document.createElement('legend');
legend.textContent = '효과음';
const btn = document.createElement('button');
btn.type = 'button';
function label() {
  btn.textContent = enabled ? '🔊 효과음 ON' : '🔇 효과음 OFF';
  btn.setAttribute('aria-pressed', String(enabled));
}
label();
const slider = document.createElement('input');
slider.type = 'range';
slider.min = 0;
slider.max = 100;
slider.value = Math.round(volume * 100);
slider.setAttribute('aria-label', '효과음 음량');
const volumeLabel = document.createElement('label');
volumeLabel.className = 'wa-audio-volume';
const percent = document.createElement('output');
percent.textContent = slider.value + '%';
volumeLabel.append('음량', slider, percent);
slider.oninput = () => {
  volume = Number(slider.value) / 100;
  percent.textContent = slider.value + '%';
  try { localStorage.setItem('wa-volume', slider.value); } catch {}
  stop();
};
settings.append(legend, btn, volumeLabel);
window.waEffectsSettings = settings;
function stop(){epoch++;activeClip?.pause();voices.forEach(o=>{try{o.stop()}catch(e){}});voices=[]}function play(type){window.waCatReact?.(type);if(!enabled||volume===0)return;const clip = clips[type.startsWith('combo') ? 'right' : type];
if (clip) {
  if (window.speechSynthesis?.speaking || window.speechSynthesis?.pending) return;
  stop();
  activeClip = clip;
  clip.currentTime = 0;
  clip.volume = volume;
  clip.play().catch(() => {});
  return;
}
try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;ctx=ctx||new AC();const token=++epoch;const run=()=>{if(!enabled||token!==epoch||(window.speechSynthesis?.speaking||window.speechSynthesis?.pending))return;stop();const t=ctx.currentTime+.012;function tone(f,dur,delay,vol=.13,wave='triangle',end=f){const o=ctx.createOscillator(),g=ctx.createGain(),s=t+delay;o.type=wave;o.frequency.setValueAtTime(f,s);o.frequency.exponentialRampToValueAtTime(end,s+dur);g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(Math.max(.0001,vol*volume*.55),s+.009);g.gain.exponentialRampToValueAtTime(.0001,s+dur);o.connect(g);g.connect(ctx.destination);voices.push(o);o.onended=()=>{voices=voices.filter(x=>x!==o);o.disconnect();g.disconnect()};o.start(s);o.stop(s+dur+.01)}function melody(ns,step=.095){ns.forEach((f,i)=>{tone(f,.24,i*step,.15);tone(f*2,.13,i*step,.045,'sine')})}function chord(ns,d){ns.forEach(f=>tone(f,.45,d,.065,'sine'))}function meow(delay=0,base=420){tone(base,.15,delay,.12,'triangle',base*1.7);tone(base*1.7,.23,delay+.12,.11,'triangle',base*.85)}function purr(){for(let i=0;i<5;i++)tone(85+i*3,.09,i*.065,.045,'sine',65)}switch(type){case 'pet':purr();meow(.25,340);break;case 'chest':meow();melody([659,880,1175,1568],.11);break;case 'reward':purr();melody([523,784,1047,1319],.1);break;case 'perfect':meow();melody([523,523,784,1047,784,1047,1319,1568],.105);chord([523,659,784,1047],.74);tone(130,.22,.74,.12,'triangle',65);break;case 'finish':purr();melody([392,523,659,784,1047],.12);chord([523,659,784],.48);break;case 'start':meow();melody([330,440,660],.075);break;case 'next':tone(450,.12,0,.09,'sine',850);break;default:tone(720,.065,0,.045,'sine',510)}};if(ctx.state!=='running')ctx.resume().then(run).catch(()=>{});else run()}catch(e){}}window.waEvent=type=>{if(type==='start')streak=0;play(type)};window.waSound=ok=>{streak=ok?streak+1:0;play(ok?([3,5,10].includes(streak)?'combo'+streak:'right'):'wrong');return streak};window.waStop=stop;btn.onclick=()=>{enabled=!enabled;try{localStorage.setItem('wa-sound',enabled?'on':'off')}catch(e){}label();if(enabled)play('click');else stop()};document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});window.addEventListener('pagehide',stop);document.addEventListener('click',e=>{const b=e.target.closest('button,a[href],summary');if(!b||b===btn||b.disabled)return;const action=b.getAttribute('onclick')||'';if(/speak\(/.test(action)){stop();return}if(b.closest('#choices,#opts,#spell,.adventure-choices,.pair-grid')||b.id==='submit'||b.id==='next'||/next\(|advance\(|start\(|begin\(|review\(|startReview\(/.test(action))return;play('click')},true)})();