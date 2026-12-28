(() => {
  'use strict';
  const $=s=>document.querySelector(s), hiddenKey='motion-lab-hidden-items-v1';
  const CATALOGS=[
    {id:'all',name:'Все анимации',icon:'◫'},{id:'Hover.css',name:'Hover.css',icon:'✣'},
    {id:'Hover Masterclass',name:'Hover Masterclass',icon:'✳'},{id:'CSS Animations',name:'CSS Animations',icon:'◉'},
    {id:'CSS Animations Demo',name:'CSS Animations Demo',icon:'◌'},{id:'UI Projects',name:'UI Projects',icon:'▣'},
    {id:'CSS Animations Showcase',name:'CSS Animations Showcase',icon:'▤'},{id:'CSS Animations Collection',name:'Motion Collection Demo',icon:'▧'}
  ];
  const PAGE_COPY={all:['Коллекция движения.','Все UI-анимации в одном месте. Выбирай, запускай, изучай код и забирай нужное.'],'Hover.css':['Hover.css.','Классические CSS hover-эффекты: трансформации, тени, границы и иконки.'],'Hover Masterclass':['Hover masterclass.','104 самостоятельных эффекта с кодом и индивидуальным скачиванием.'],'CSS Animations':['CSS motion.','Появления, повороты, текстовые эффекты, загрузчики и UI-движение.'],'CSS Animations Demo':['CSS Animations Demo.','Отдельные анимации, эффекты кнопок и наведений на изображения из CSS Animations.'],'UI Projects':['Живые интерфейсы.','Полноценные HTML/CSS/JS-проекты из исходного архива.'],'CSS Animations Showcase':['Showcase pages.','Демонстрационные страницы исходных CSS-коллекций.'],'CSS Animations Collection':['Motion collection.','Полная демонстрационная страница CSS Animations Collection.']};
  let items=[],activeCatalog='all',activeCategory='all',showHidden=false,currentItem=null,codeText='',lastHiddenId=null,toastTimer=null,previewSerial=0,previewObserver=null;
  let hidden=new Set((()=>{try{const value=JSON.parse(localStorage.getItem(hiddenKey)||'[]');return Array.isArray(value)?value:[]}catch{return []}})());
  const enc=p=>String(p||'').split('/').map(encodeURIComponent).join('/');
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const countVisible=c=>items.filter(x=>(c==='all'||x.catalog===c)&&!hidden.has(x.id)).length;
  function saveHidden(){try{localStorage.setItem(hiddenKey,JSON.stringify([...hidden]))}catch{}}
  function pool(){let a=items.filter(x=>showHidden?hidden.has(x.id):!hidden.has(x.id));if(activeCatalog!=='all')a=a.filter(x=>x.catalog===activeCatalog);if(activeCategory!=='all')a=a.filter(x=>x.category===activeCategory);const q=$('#search-input').value.trim().toLocaleLowerCase('ru');if(q)a=a.filter(x=>[x.title,x.description,x.catalog,x.category,x.source,x.className].filter(Boolean).join(' ').toLocaleLowerCase('ru').includes(q));return a.sort((x,y)=>x.title.localeCompare(y.title,'ru'))}
  function renderCatalog(){
    $('#catalog-nav').innerHTML=CATALOGS.map(c=>`<button class="nav-item ${activeCatalog===c.id&&!showHidden?'active':''}" data-cat="${esc(c.id)}"><span class="nav-left"><span class="nav-symbol">${c.icon}</span>${esc(c.name)}</span><span class="nav-count">${countVisible(c.id)}</span></button>`).join('')+`<button class="nav-item ${showHidden?'active':''}" data-hidden><span class="nav-left"><span class="nav-symbol">▱</span>Скрытые</span><span class="nav-count">${hidden.size}</span></button>`;
    $('#catalog-nav').querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{activeCatalog=b.dataset.cat;activeCategory='all';showHidden=false;render();setSidebarOpen(false)});$('#catalog-nav').querySelector('[data-hidden]').onclick=()=>{activeCatalog='all';activeCategory='all';showHidden=true;render();setSidebarOpen(false)};
  }
  function renderCategories(){const all=items.filter(x=>(showHidden?hidden.has(x.id):!hidden.has(x.id))&&(activeCatalog==='all'||x.catalog===activeCatalog));const cats=[...new Set(all.map(x=>x.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));$('#category-nav').innerHTML=`<button class="category-item ${activeCategory==='all'?'active':''}" data-category="all"><span>Все категории</span><span class="nav-count">${all.length}</span></button>`+cats.map(c=>`<button class="category-item ${activeCategory===c?'active':''}" data-category="${esc(c)}"><span>${esc(c)}</span><span class="nav-count">${all.filter(x=>x.category===c).length}</span></button>`).join('');$('#category-nav').querySelectorAll('[data-category]').forEach(b=>b.onclick=()=>{activeCategory=b.dataset.category;render();setSidebarOpen(false)});$('#category-count').textContent=cats.length}
  function cardPreviewToken(item){return 'ml-'+String(item.id||'preview').replace(/[^a-z0-9_-]/gi,'-')}
  function cardPreviewCss(item){
    if(!['hover-css','master-css','motion-css'].includes(item.kind)||!item.code||!item.className)return '';
    const token=cardPreviewToken(item),className=String(item.className).trim().split(/\s+/)[0];
    if(!/^[a-zA-Z_][\w-]*$/.test(className))return '';
    let source=item.code.replace(new RegExp('\\.'+className+'(?![\\w-])','g'),'.'+token);
    const keyframes=[...new Set([...source.matchAll(/@(?:-webkit-)?keyframes\s+([\w-]+)/g)].map(match=>match[1]))];
    keyframes.forEach(name=>{
      const scopedName=token+'-'+name;
      source=source.replace(new RegExp('(@(?:-webkit-)?keyframes\\s+)'+name+'\\b','g'),'$1'+scopedName);
      source=source.replace(/((?:-webkit-)?animation(?:-name)?\s*:\s*)([^;{}]+)/g,(match,property,value)=>property+value.replace(new RegExp('\\b'+name+'\\b','g'),scopedName));
    });
    if(item.kind==='hover-css'||item.kind==='master-css')source=source.replace(/:(?:hover|focus|active)\b/g,'.is-active');
    return '.'+token+'{animation-play-state:paused!important}.'+token+'.is-visible{animation-play-state:running!important}\n'+source;
  }
  function cardLegacySrcdoc(item){
    const css=String(item.previewCss||'').replace(/<\/style/gi,'<\\/style');
    const html=item.previewHtml||'<div class="'+esc(item.className||'')+'">'+esc(item.title)+'</div>';
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}html,body{width:100%;height:100%;margin:0;overflow:hidden}body{display:grid;place-items:center;background:linear-gradient(145deg,#f8f9ff,#e9eaff);font-family:Inter,Arial,sans-serif}.legacy-stage{width:100%;height:100%;display:grid;place-items:center;overflow:hidden;position:relative;padding:8px}.legacy-stage>*{max-width:100%;max-height:100%}'+css+'</style></head><body><main class="legacy-stage">'+html+'</main></body></html>';
  }
  function cardVisual(item,i){
    const label={'Hover.css':'HOVER','Hover Masterclass':'CSS EFFECT','CSS Animations':'MOTION','CSS Animations Demo':'ANIMATION','UI Projects':'UI PROJECT','CSS Animations Showcase':'SHOWCASE','CSS Animations Collection':'COLLECTION'};
    const glyph=item.catalog==='UI Projects'?'UI':item.className?.includes('spinner')?'◌':item.className?.includes('card')?'▣':item.className?.includes('text')?'Aa':'✳';
    const number=String(i+1).padStart(2,'0')+' / '+items.length;
    if(['hover-css','master-css','motion-css'].includes(item.kind)&&item.code&&item.className){
      const token=cardPreviewToken(item),auto=(item.kind==='hover-css'||item.kind==='master-css')?'1':'0',sample=(String(item.className).includes('icon')?'<span class="hvr-icon">✦</span> ':'')+esc(item.title);
      return '<div class="card-visual card-visual-live"><div class="visual-grid"></div><div class="mini-sample '+token+'" data-auto-play="'+auto+'">'+sample+'</div><span class="visual-index">'+number+'</span><span class="visual-label">LIVE PREVIEW</span></div>';
    }
    if(item.kind==='legacy-demo'||item.kind==='project'){
      const previewLabel=item.kind==='project'?'LIVE PROJECT':'LIVE DEMO';
      return '<div class="card-visual card-visual-frame" data-frame-preview="'+esc(item.id)+'"><div class="visual-grid"></div><div class="frame-fallback"><span>▶</span></div><span class="visual-index">'+number+'</span><span class="visual-label">'+previewLabel+'</span></div>';
    }
    return '<div class="card-visual"><div class="visual-grid"></div><span class="visual-index">'+number+'</span><div class="visual-orb">'+glyph+'</div><div class="visual-lines"><i></i><i></i><i></i></div><span class="visual-label">'+(label[item.catalog]||'DEMO')+'</span></div>';
  }
  function renderCards(a){
    $('#cards-grid').innerHTML=a.map((x,i)=>{
      const action=showHidden
        ?'<button class="restore-card" data-restore="'+esc(x.id)+'">↶ Вернуть</button>'
        :'<button class="remove-card" data-hide="'+esc(x.id)+'" title="Убрать из каталога — можно восстановить" aria-label="Убрать '+esc(x.title)+'">⌫</button>';
      const kind=x.kind==='project'?'HTML / JS':x.kind==='hover-css'?'HOVER CSS':x.kind==='master-css'?'CSS':'MOTION';
      return '<article class="animation-card">'+action+'<div class="card-main" role="button" tabindex="0" data-open="'+esc(x.id)+'">'+cardVisual(x,i)+'<div class="card-meta"><div class="card-topline"><span class="card-category">'+esc(x.category||x.catalog)+'</span><span class="card-kind">'+kind+'</span></div><h3 class="card-title">'+esc(x.title)+'</h3><p class="card-desc">'+esc(x.description||'Анимационный эффект из исходной коллекции.')+'</p></div></div><div class="card-bottom"><span class="card-source">'+esc(x.source||x.catalog)+'</span><span class="card-open">Открыть ↗</span></div></article>';
    }).join('');
    const previewStyles=$('#card-preview-styles');
    if(previewStyles)previewStyles.textContent=a.map(cardPreviewCss).filter(Boolean).join('\n');
    if(previewObserver)previewObserver.disconnect();
    const liveCards=$('#cards-grid').querySelectorAll('[data-auto-play],[data-frame-preview]');
    const attachFrame=placeholder=>{
      const item=items.find(x=>x.id===placeholder.dataset.framePreview);
      if(!item||placeholder.querySelector('iframe'))return;
      const frame=document.createElement('iframe');
      frame.className='card-live-frame';
      frame.title=item.title+' — preview';
      frame.setAttribute('sandbox','allow-scripts allow-forms allow-popups allow-pointer-lock');
      frame.setAttribute('loading','lazy');
      frame.setAttribute('tabindex','-1');
      frame.setAttribute('aria-hidden','true');
      if(item.kind==='project')frame.src=enc(item.path);
      else frame.srcdoc=cardLegacySrcdoc(item);
      placeholder.prepend(frame);
      placeholder.classList.add('has-live-frame');
    };
    const detachFrame=placeholder=>{
      const frame=placeholder.querySelector('iframe');
      if(!frame)return;
      frame.src='about:blank';
      frame.remove();
      placeholder.classList.remove('has-live-frame');
    };
    if('IntersectionObserver' in window){
      previewObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
        const el=entry.target,visible=entry.isIntersecting;
        if(el.hasAttribute('data-auto-play')){
          el.classList.toggle('is-visible',visible);
          if(el.dataset.autoPlay==='1')el.classList.toggle('is-active',visible);
        }
        if(el.hasAttribute('data-frame-preview')){
          if(visible)attachFrame(el);
          else detachFrame(el);
        }
      }),{rootMargin:'120px 0px'});
      liveCards.forEach(el=>previewObserver.observe(el));
    }else{
      liveCards.forEach((el,i)=>{
        if(i<8){
          el.classList.add('is-visible');
          if(el.dataset.autoPlay==='1')el.classList.add('is-active');
          if(el.hasAttribute('data-frame-preview'))attachFrame(el);
        }
      });
    }
    const openCard=el=>openViewer(items.find(x=>x.id===el.dataset.open));
    $('#cards-grid').querySelectorAll('[data-open]').forEach(el=>{
      el.onclick=()=>openCard(el);
      el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openCard(el)}};
    });
    $('#cards-grid').querySelectorAll('[data-hide]').forEach(btn=>btn.onclick=e=>{e.stopPropagation();hideItem(btn.dataset.hide)});
    $('#cards-grid').querySelectorAll('[data-restore]').forEach(btn=>btn.onclick=()=>restoreItem(btn.dataset.restore));
  }
  function render(){renderCatalog();renderCategories();const a=pool(),title=showHidden?'Скрытые элементы':activeCatalog==='all'?'Все анимации':activeCatalog,copy=PAGE_COPY[activeCatalog]||PAGE_COPY.all;$('#breadcrumb-current').textContent=title;$('#page-title').innerHTML=activeCatalog==='all'&&!showHidden?'Коллекция <em>движения.</em>':esc(title)+'.';$('#page-description').textContent=showHidden?'Скрытые карточки не удалены из архива. Их можно вернуть в каталог в любой момент.':copy[1];$('#results-title').textContent=activeCategory==='all'?title:activeCategory;$('#results-subtitle').textContent=showHidden?'Нажми «Вернуть», чтобы снова показать элемент.':'Выбери карточку, чтобы открыть полноэкранный просмотр';$('#shown-count').textContent=a.length;$('#total-count').textContent=items.length;$('#hidden-count').textContent=hidden.size;$('#footer-count').textContent=`${items.length} компонентов · ${CATALOGS.length-1} каталогов`;renderCards(a);$('#empty-state').hidden=a.length>0;$('#cards-grid').hidden=a.length===0;$('#all-filter').classList.toggle('active',!showHidden);$('#hidden-filter').classList.toggle('active',showHidden);$('#hidden-filter').querySelector('span').textContent=hidden.size;$('#restore-all').disabled=!hidden.size;$('#restore-all').style.opacity=hidden.size?1:.35}
  function toast(msg,undo=false){$('#toast-message').textContent=msg;$('#toast-undo').hidden=!undo;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500)}
  function hideItem(id){hidden.add(id);lastHiddenId=id;saveHidden();render();toast('Элемент убран из каталога',true)}function restoreItem(id){hidden.delete(id);saveHidden();render();toast('Элемент возвращён в каталог')}function restoreAll(){if(!hidden.size)return;hidden.clear();saveHidden();showHidden=false;render();toast('Все элементы восстановлены')}
  function buildFrame(x){const cls=x.className||'';let content='',css=x.code||'';if(x.kind==='legacy-demo'){content=x.previewHtml||`<div id="sample" class="${esc(cls)}">${esc(x.title)}</div>`;if(x.category?.startsWith('Эффекты кнопок')||x.category==='Эффекты изображений')content=content.replace(/class="([^"]*)"/,(m,c)=>`class="${c} is-playing"`);css=x.previewCss||css}else if(x.kind==='hover-css'){css=css.replace(/:hover/g,'.is-playing').replace(/:focus/g,'.is-playing').replace(/:active/g,'.is-playing');content=`<div class="demo-wrap"><button id="sample" class="sample-button ${esc(cls)}">${cls.includes('icon')?'<span class="hvr-icon">✦</span> ':''}${esc(x.title)}</button><span class="demo-hint">Нажми на элемент, чтобы запустить эффект</span></div>`}else if(x.kind==='master-css'){css=css.replace(/:hover/g,'.is-playing').replace(/:focus/g,'.is-playing').replace(/:active/g,'.is-playing');content=`<div class="demo-wrap"><button id="sample" class="sample-button ${esc(cls)}">${esc(x.title)}</button><span class="demo-hint">Нажми на элемент, чтобы запустить эффект</span></div>`}else{if(cls==='spinner'||cls==='spinner-dual')content=`<div id="sample" class="${esc(cls)}"></div>`;else if(cls==='card-flip')content='<div id="sample" class="card-flip"><div class="card-flip__inner"><div class="card-flip__front">FRONT</div><div class="card-flip__back">BACK</div></div></div>';else if(cls==='card-lift'||cls==='card-lift-strong')content=`<div id="sample" class="${esc(cls)} sample-card">CARD PREVIEW</div>`;else if(cls.includes('typewriter')||cls.includes('gradient-text')||cls.includes('neon')||cls.includes('glitch')||cls.includes('letter-expand'))content=`<div id="sample" class="${esc(cls)} sample-text">${esc(x.title)}</div>`;else content=`<div id="sample" class="${esc(cls)} sample-tile">${esc(x.title)}</div>`}
    const base=`*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden}body{display:grid;place-items:center;background:radial-gradient(ellipse at center,#f0f2ec 0,#e5e9e1 60%,#d7ddd1 100%);font-family:Inter,Arial,sans-serif;color:#1c2419}.stage{width:min(720px,92vw);height:min(500px,78vh);display:grid;place-items:center;position:relative;border:1px solid #cbd4c3;border-radius:24px;background:linear-gradient(145deg,#f8faf5,#e8eee1);box-shadow:0 25px 90px #1c2a151c;overflow:hidden}.stage:before{content:'';position:absolute;inset:0;background-image:linear-gradient(#83966b14 1px,transparent 1px),linear-gradient(90deg,#83966b14 1px,transparent 1px);background-size:26px 26px;pointer-events:none}.stage:after{content:'MOTION LAB / PREVIEW';position:absolute;bottom:18px;right:20px;font:9px monospace;letter-spacing:1.5px;color:#839079;z-index:5}.sample-button,.sample-tile,.sample-card{position:relative;z-index:1;display:grid;place-items:center;min-width:160px;min-height:64px;padding:18px 26px;border:1px solid #78945d;border-radius:14px;background:linear-gradient(140deg,#d5f2b5,#a6d77c);color:#26391c;font-size:14px;font-weight:700;box-shadow:0 14px 28px #709b4b35;text-align:center}.sample-button{cursor:pointer;touch-action:manipulation}.demo-wrap{position:relative;z-index:1;display:grid;justify-items:center;gap:18px;max-width:90%}.demo-hint{font:10px/1.4 Inter,Arial,sans-serif;letter-spacing:.02em;color:#6b7564;text-align:center}.sample-text{position:relative;z-index:1;font-size:clamp(22px,4vw,42px);font-weight:800;color:#496b35}.card-flip{position:relative;z-index:1;width:210px;height:145px}.card-flip__inner{position:relative;width:100%;height:100%;transform-style:preserve-3d}.card-flip__front,.card-flip__back{position:absolute;inset:0;display:grid;place-items:center;border-radius:18px;background:#bce58f;color:#25351a;font-weight:800;backface-visibility:hidden}.card-flip__back{background:#293c20;color:#d7f2bb;transform:rotateY(180deg)}.spinner,.spinner-dual{width:52px;height:52px;border:4px solid #a6c58e;border-top-color:#416b2d;border-radius:50%}${css.replace(/<\/style/gi,'<\\/style')}`;
    const legacy=x.kind==='legacy-demo';return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${base}</style></head><body><main class="stage">${content}</main><script>const sample=document.getElementById('sample');const cls=${JSON.stringify(cls)};const kind=${JSON.stringify(x.kind)};function restartClass(name){if(!sample)return;sample.classList.remove(name);void sample.offsetWidth;sample.classList.add(name)}function replay(){if(kind==='legacy-demo'){const s=document.querySelector('.stage');if(s){const h=s.innerHTML;s.innerHTML='';requestAnimationFrame(()=>s.innerHTML=h)}return}if(!sample)return;if(kind==='hover-css'||kind==='master-css'){restartClass('is-playing');return}restartClass(cls)}if((kind==='hover-css'||kind==='master-css')&&sample){const canHover=window.matchMedia('(hover: hover) and (pointer: fine)').matches;sample.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')sample.classList.add('is-playing')});sample.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')sample.classList.remove('is-playing')});sample.addEventListener('click',e=>{if(e.detail===0||!canHover)sample.classList.toggle('is-playing')})}window.addEventListener('message',e=>{if(e.data?.type==='replay')replay()});window.addEventListener('load',()=>{if((kind==='hover-css'||kind==='master-css')&&sample)requestAnimationFrame(()=>requestAnimationFrame(()=>sample.classList.add('is-playing')));if(kind==='motion-css'&&sample)restartClass(cls)});</script></body></html>`;
  }
  function closeViewer(){previewSerial++;$('#viewer').hidden=true;$('#preview-frame').src='about:blank';$('#preview-frame').srcdoc='';$('#preview-frame').hidden=true;$('#preview-loading').hidden=false;$('#project-note').hidden=true;currentItem=null;document.body.style.overflow=''}
  function openViewer(x){if(!x)return;currentItem=x;const serial=++previewSerial;$('#viewer').hidden=false;document.body.style.overflow='hidden';$('#viewer-title').textContent=x.title;$('#viewer-meta').textContent=`${x.category||x.catalog} · ${x.source||x.catalog}`.toUpperCase();$('#preview-frame').hidden=true;$('#preview-frame').src='about:blank';$('#preview-frame').srcdoc='';$('#preview-loading').hidden=false;$('#project-note').hidden=x.kind!=='project';$('#viewer-status').textContent=x.kind==='project'?'ПРОЕКТ · ЖИВОЕ ПРЕВЬЮ':(x.kind==='hover-css'||x.kind==='master-css'?'НАЖМИ НА ЭЛЕМЕНТ ДЛЯ ЭФФЕКТА':'АНИМАЦИЯ ЗАПУЩЕНА');$('#replay-btn').style.display=x.kind==='project'?'none':'';const f=$('#preview-frame');f.onload=()=>{if(serial!==previewSerial)return;$('#preview-loading').hidden=true;f.hidden=false};if(x.kind==='project')f.src=enc(x.path);else f.srcdoc=buildFrame(x)}
  async function getCode(x){if(x.code)return x.code;if(x.codePath){const r=await fetch(enc(x.codePath));if(!r.ok)throw Error('Не удалось прочитать исходный HTML');return r.text()}return 'Исходный код недоступен. Скачай архив проекта для просмотра всех файлов.'}
  async function openCode(){if(!currentItem)return;$('#code-modal').hidden=false;$('#code-title').textContent=currentItem.title;$('#code-content').textContent='Загрузка исходного кода…';$('#code-file-label').textContent=currentItem.kind==='project'?'HTML · SOURCE FILE':'CSS · SOURCE';$('#code-origin').textContent=(currentItem.source||'LOCAL ARCHIVE').toUpperCase();$('#code-hint').textContent=currentItem.kind==='project'?'Показан главный HTML-файл. Остальные CSS, JS и ресурсы находятся в ZIP.':'Показан CSS выбранной анимации.';try{codeText=await getCode(currentItem);$('#code-content').textContent=codeText}catch(e){codeText='';$('#code-content').textContent=e.message}}
  function download(){if(!currentItem)return;const a=document.createElement('a');a.href=enc(currentItem.download);a.download='';document.body.appendChild(a);a.click();a.remove()}
  $('#search-input').addEventListener('input',render);$('#all-filter').onclick=()=>{showHidden=false;activeCategory='all';render()};$('#hidden-filter').onclick=()=>{showHidden=true;activeCatalog='all';activeCategory='all';render()};$('#restore-all').onclick=restoreAll;$('#clear-search').onclick=()=>{$('#search-input').value='';render()};$('#viewer-back').onclick=closeViewer;$('#code-open').onclick=openCode;$('#download-btn').onclick=download;$('#download-from-code').onclick=download;$('#replay-btn').onclick=()=>{try{$('#preview-frame').contentWindow.postMessage({type:'replay'},'*')}catch{}};$('#code-close').onclick=()=>$('#code-modal').hidden=true;$('#code-backdrop').onclick=()=>$('#code-modal').hidden=true;$('#copy-code').onclick=async()=>{if(!codeText)return;try{await navigator.clipboard.writeText(codeText);toast('Код скопирован')}catch{const t=document.createElement('textarea');t.value=codeText;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();toast('Код скопирован')}};$('#toast-undo').onclick=()=>{if(lastHiddenId)restoreItem(lastHiddenId);$('#toast').classList.remove('show')};function setSidebarOpen(open){$('#sidebar').classList.toggle('open',open);$('#sidebar-scrim')?.classList.toggle('visible',open);document.body.classList.toggle('menu-open',open)}
  $('#mobile-menu').onclick=()=>setSidebarOpen(!$('#sidebar').classList.contains('open'));$('#sidebar-scrim')?.addEventListener('click',()=>setSidebarOpen(false));
  document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search-input').focus()}if(e.key==='Escape'){if(!$('#code-modal').hidden)$('#code-modal').hidden=true;else if(!$('#viewer').hidden)closeViewer();else setSidebarOpen(false)}});
  const catalogPromise=window.UI_CATALOG?Promise.resolve(window.UI_CATALOG):fetch('data/catalog.json').then(r=>{if(!r.ok)throw Error('Catalog not found');return r.json()});catalogPromise.then(d=>{items=d.items||[];render()}).catch(e=>{$('#cards-grid').hidden=true;$('#empty-state').hidden=false;$('#empty-state').innerHTML=`<div class="empty-symbol">!</div><h2>Не удалось загрузить каталог</h2><p>${esc(e.message)}. Проверь, что каталог приложения присутствует в папке.</p>`});
})();
