(() => {
  const game = window.WAAdventure;
  const norm = value => String(value).normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  function correctSpelling(word, value) {
    const entered = norm(value);
    if (!entered) return false;
    const forms = [word.w, word.display].filter(Boolean).map(norm);
    // Imported items may store the entire textbook phrase in both fields.
    if (forms.length === 2 && forms[0] === forms[1]) {
      const match = /^(?:a|an|to) ([a-z][a-z'-]*)$/.exec(forms[0]);
      if (match) forms.push(match[1]);
    }
    return forms.includes(entered);
  }
  const shuffle = list => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  function pool(words, from, to) {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > Math.max(20,...words.map(w=>Number(w.u)||0)) || from > to) throw Error('UNIT 시작과 끝을 확인해 주세요.');
    return words.filter(w => w.u >= from && w.u <= to);
  }
  function questions(words, from, to, count) {
    const selected = pool(words, from, to);
    const metadata = window.WAAcademyData;
    const enriched = selected.map(w => ({...w, ...metadata.find(m => m.word === w.w)}));
    const sheet = from === 1 && to === 2 && (!selected[0]?.book || selected[0].book === 'Junior 1');
    const spelling = sheet ? ['excited','regular','Native American','already','necklace','Indian','piece','country'].map(name => selected.find(w => w.w === name)) : shuffle(selected).slice(0, 8);
    const parts = sheet ? ['class','draw'].map(name => enriched.find(w => w.w === name)) : shuffle(enriched.filter(w => w.pos)).slice(0, 2);
    const sentences = sheet ? ['fun','bring','poster','special','wooden'].map(name => enriched.find(w => w.w === name)) : shuffle(enriched.filter(w => w.sentence)).slice(0, 5);
    const makeSpelling = w => ({key:'spell:'+w.id, type:'spell', prompt:w.k, answer:w.w, display:w.display, unit:w.u});
    const base = [
      ...spelling.filter(Boolean).map(makeSpelling),
      ...parts.filter(Boolean).map(w => ({key: 'pos:' + w.id, type:'pos', prompt:(w.pos === 'verb' ? 'to ' : w.w === 'class' ? 'a ' : '') + w.w, answer:w.pos, unit:w.u})),
      ...sentences.filter(Boolean).map(w => ({key: 'sentence:' + w.id, type:'sentence', prompt:w.sentence, answer:w.w, unit:w.u}))
    ];
    if (count == null) return base;
    const used = new Set(base.map(q => q.key));
    const extra = shuffle(selected).map(makeSpelling).filter(q => !used.has(q.key));
    const bank = [...base, ...extra];
    const size = count === 'all' ? selected.length : Number(count);
    if (!Number.isInteger(size) || size < 1 || size > bank.length) throw Error('선택 범위에서 출제할 수 있는 문제 수를 골라 주세요.');
    const order = {spell:0,pos:1,sentence:2};
    return bank.slice(0,size).sort((a,b)=>order[a.type]-order[b.type]);
  }
  function capacity(words, from, to) {
    const selected = pool(words, from, to);
    return selected.length + questions(words, from, to).filter(q=>q.type!=='spell').length;
  }
  function correct(q, value) {
    if (q.type === 'spell' && q.display) return correctSpelling({w:q.answer,display:q.display}, value);
    let answer = norm(value);
    if (q.type === 'pos') {
      const aliases = {n:'noun','n.':'noun','명사':'noun',v:'verb','v.':'verb','동사':'verb',adj:'adjective','adj.':'adjective','형용사':'adjective',adv:'adverb','adv.':'adverb','부사':'adverb'};
      answer = aliases[answer] || answer;
    } else if (q.type === 'spell') answer = answer.replace(/^(a|an|to) /, '');
    return answer === (q.type === 'spell' ? norm(q.answer).replace(/^(a|an|to) /, '') : norm(q.answer));
  }
  function start(words, from, to, retry, count) {
    return game.update(state => {
      if (state.testEconomy.draft) throw Error('작성 중인 테스트를 이어하거나 종료해 주세요.');
      const qs = retry ? retry.map(q => ({...q})) : questions(words, from, to, count);
      if (!qs.length) throw Error('출제할 문항이 없어요.');
      const choices = qs.filter(q => q.type === 'sentence').map(q => q.answer);
      const distractor = pool(words, from, to).find(w => !choices.includes(w.w));
      state.testEconomy.draft = {id:crypto.randomUUID(), from, to, questions:qs, answers:qs.map(() => ''),
        choices:shuffle([...choices, ...(distractor ? [distractor.w] : [])]), book:words[0]?.book || 'Junior 1', retry:!!retry, startedAt:Date.now()};
      return state.testEconomy.draft;
    });
  }
  function save(id, answers) {
    return game.update(state => {
      const draft = state.testEconomy.draft;
      if (!draft || draft.id !== id) throw Error('다른 화면에서 테스트가 변경되었어요.');
      draft.answers = draft.questions.map((_, i) => String(answers[i] || '').slice(0, 200));
    });
  }
  function submit(id, answers) {
    return game.update(state => {
      const wallet = state.testEconomy;
      const previous = wallet.tests.find(t => t.id === id);
      if (previous) return previous;
      const draft = wallet.draft;
      if (!draft || draft.id !== id) throw Error('작성 중인 테스트가 없어요.');
      const values = draft.questions.map((_, i) => String(answers[i] || '').slice(0, 200));

      const results = draft.questions.map((q, i) => ({...q, value: values[i], correct:correct(q, values[i])}));
      let gems = 0;
      const day = window.WA2.day();
      for (const q of results) {
        const claim = day + ':' + q.key;
        if (!draft.retry && q.correct && !wallet.claims[claim]) {wallet.claims[claim] = true; gems += 20;}
      }
      const score = results.filter(q => q.correct).length;
      const bonusXP = !draft.retry && score === results.length ? 200 : 0;
      wallet.bonusXP = (wallet.bonusXP || 0) + bonusXP;
      const result = {...draft, answers:values, results, gems, bonusXP, completedAt:Date.now(), score};
      wallet.gems += gems; wallet.tests.push(result); wallet.draft = null;
      return result;
    });
  }
  window.WAAcademy = {pool, questions, capacity, correctSpelling, correct, start, save, submit};
})();
