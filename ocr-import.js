/* Table-aware OCR import. Never commits unreviewed OCR text. */
(() => {
  const canonicalBook = s => s.trim().replace(/juni[oa]r/ig,'Junior').replace(/basic/ig,'Basic').replace(/\s+/g,' ');
  function parse(text, defaultBook='', defaultUnit='') {
    let book=canonicalBook(defaultBook),unit=defaultUnit,rows=[],warnings=[];
    for(const raw of text.split(/\r?\n/)){
      const line=raw.trim().replace(/[✓✔√♥]/g,'').replace(/^\d+[.)]\s*/,'').trim();if(!line)continue;
      const embeddedBook=line.match(/(?:Basic|Juni[oa]r)\s*\d+/i);
      if(embeddedBook&&!/[가-힣]/.test(line)&&/Pine English|Vocab List/i.test(line)){book=canonicalBook(embeddedBook[0]);continue;}
      const b=line.match(/^(?:BOOK\s*:\s*)?((?:Basic|Juni[oa]r)\s*\d+)$/i)||line.match(/^BOOK\s*:\s*(.+)$/i);
      if(b){const next=canonicalBook(b[1]);if(book&&book!==next)unit='';book=next;continue;}
      const u=line.match(/^\[?UNIT\s*(\d+)\b/i);if(u){unit=u[1];continue;}
      if(/^(Pine English School|Read.*Vocab List|Bricks Reading.*|Page\s*\d+)$/i.test(line))continue;
      const m=line.match(/^(.*?)\s*(?:[:：|\t]+|\s+(?=[(~～가-힣]))\s*(.*[가-힣].*)$/);
      if(!m){warnings.push(raw);continue;}
      const english=m[1].replace(/\s*\b(?:n|v|adj|adv|prep|pron)\.?\s*$/i,'').replace(/[|]/g,'').trim();
      const korean=m[2].replace(/^(?:n|v|adj|adv|prep|pron)\.?\s*/i,'').replace(/^[:：|\s]+/,'').trim();
      if(!/[a-z]/i.test(english)||/[가-힣]/.test(english)||!korean||!book||!unit){warnings.push(raw);continue;}
      rows.push({book,u:String(unit),w:english,k:korean});
    }
    return {rows,warnings};
  }
  window.WAOCRImport={parse,canonicalBook};
  const $=id=>document.getElementById(id);if(!$('library'))return;
  const status=s=>$('status').textContent=s;
  const options=document.createElement('label');options.textContent='사진 구성';
  const layout=document.createElement('select');layout.id='ocr-layout';
  for(const [v,t] of [['two','좌우 2열 단어표 (첨부 학원 교재)'],['one','한 열 단어표 / 잘라낸 사진']]){const o=document.createElement('option');o.value=v;o.textContent=t;layout.append(o);}options.append(layout);$('photo').parentElement.after(options);
  let pending=false,busy=false,worker;
  const oldSave=$('save').onclick;
  $('save').onclick=()=>{
    if(!pending)return oldSave();
    try{
      const parsed=parse($('entry').value,$('book').value,$('unit').value);
      if(parsed.warnings.length)throw Error('확인이 필요한 '+parsed.warnings.length+'줄이 있어요. 영어 : 뜻 형식으로 수정하거나 불필요한 줄을 지워 주세요. 첫 줄: '+parsed.warnings[0]);
      if(!parsed.rows.length)throw Error('저장할 단어가 없어요. 교재와 UNIT, 영어와 뜻을 확인해 주세요.');
      const data=JSON.parse(localStorage.getItem('wa-custom-v15'))||{words:[],exams:{}};let added=0;
      for(const row of parsed.rows){
        if(row.w.length>200||row.k.length>300||row.book.length>100||!/^(?:UNIT\s*)?\d+$/i.test(row.u))throw Error('교재, UNIT 또는 단어 길이를 확인해 주세요.');
        row.u=String(Number(row.u.replace(/UNIT\s*/i,'')));
        if(Number(row.u)<1||Number(row.u)>200)throw Error('UNIT은 1~200으로 입력해 주세요.');
        const norm=s=>s.toLowerCase().replace(/^(a|an|to) /,'').replace(/\s+/g,' ').trim();
        if(data.words.some(w=>canonicalBook(w.book)===row.book&&String(w.u)===row.u&&norm(w.w)===norm(row.w)))continue;
        data.words.push({...row,id:'c'+crypto.randomUUID(),p:'📘',h:row.w.match(/[a-z]/i)?.[0]||'',src:'c'});added++;
      }
      localStorage.setItem('wa-custom-v15',JSON.stringify(data));pending=false;$('entry').value='';$('book').value='';$('unit').value='';$('book').dispatchEvent(new Event('change'));
      status(added+'개 저장 완료 · 학원마을 모험지도에 교재·UNIT별로 반영했어요.');
    }catch(e){status(e.message);}
  };
  const oldCancel=$('cancel').onclick;$('cancel').onclick=()=>{pending=false;oldCancel();};
  async function recognize(files){
    if(busy||!files.length)return;busy=true;pending=true;
    const previous=$('entry').value;
    oldCancel();$('entry').value=previous;
    $('save').disabled=true;$('cancel').disabled=true;$('photo').disabled=true;$('camera').disabled=true;
    try{
      status('사진 인식 준비 중…');
      if(!window.Tesseract)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=resolve;s.onerror=()=>reject(Error('OCR 파일이 준비되지 않았어요. 인터넷 연결 또는 서버 OCR 파일을 확인해 주세요.'));document.head.append(s);});
      worker=await Tesseract.createWorker('eng+kor',1,{workerPath:'ocr/worker.min.js',corePath:'ocr/tesseract-core.wasm.js',langPath:'ocr',workerBlobURL:false,logger:m=>status('사진 인식 중 · '+Math.round((m.progress||0)*100)+'%')});
      await worker.setParameters({preserve_interword_spaces:'1',tessedit_pageseg_mode:'6'});
      const chunks=[];
      for(const file of files){
        const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
        try{
          const cols=layout.value==='two'?2:1;
          // Read the full header separately so both halves share the book name.
          const header=document.createElement('canvas');header.width=Math.min(2200,bitmap.width);header.height=Math.max(1,Math.round(header.width*bitmap.height/bitmap.width*.10));
          header.getContext('2d').drawImage(bitmap,0,0,bitmap.width,bitmap.height*.10,0,0,header.width,header.height);
          const head=(await worker.recognize(header)).data.text;
          const match=head.match(/(?:Basic|Juni[oa]r)\s*\d+/i);const book=canonicalBook(match?.[0]||$('book').value);
          if(book)chunks.push('BOOK: '+book);
          for(let col=0;col<cols;col++){
            const width=bitmap.width/cols,scale=Math.min(2,2200/width),canvas=document.createElement('canvas');
            canvas.width=Math.round(width*scale);canvas.height=Math.round(bitmap.height*scale);
            const ctx=canvas.getContext('2d');ctx.filter='grayscale(1) contrast(1.35)';ctx.drawImage(bitmap,col*width,0,width,bitmap.height,0,0,canvas.width,canvas.height);
            const text=(await worker.recognize(canvas)).data.text;
            const clean=text.split('\n').map(s=>s.trim()).filter(Boolean).filter(s=>!/^Pine English|Vocab List|^Page\s*\d+/i.test(s));
            chunks.push(...clean);
          }
        }finally{bitmap.close();}
      }
      $('entry').value=[previous,...chunks].filter(Boolean).join('\n');
      const parsed=parse($('entry').value,$('book').value,$('unit').value);
      status('인식 완료 · 인식 후보 '+parsed.rows.length+'개 · 확인 필요 '+parsed.warnings.length+'줄. BOOK: 교재명 / UNIT 번호와 단어를 검수하세요. 확인 후 검수 완료·저장을 눌러 주세요.');
    }catch(e){status('OCR 실패: '+e.message+' 기존 입력은 유지했어요.');}
    finally{try{await worker?.terminate();}finally{worker=null;busy=false;$('save').disabled=false;$('cancel').disabled=false;$('photo').disabled=false;$('camera').disabled=false;}}
  }
  $('photo').multiple=true;$('photo').onchange=e=>recognize([...e.target.files]);$('camera').onchange=e=>recognize([...e.target.files]);
  const map=document.createElement('a');map.href='school.html';map.textContent='🗺️ 등록한 단어를 학원마을 지도에서 보기';$('list').before(map);
})();
