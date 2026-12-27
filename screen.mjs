import {audio,sound,sparkles} from './unbox.mjs';
import {createParcel} from './gift.mjs';
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(a,t,c='',off=false)=>`<button type="button" data-a="${esc(a)}" class="${c}" ${off?'disabled':''}>${t}</button>`;
const price=n=>n==null?'Цена не указана':n.toLocaleString('ru')+' eb';
const books={redmas:'REDmas',cutiemas:'Cutiemas',vehiclemas:'Vehiclemas',gunmas:'Gunmas',gearmas:'Gearmas',cybermas:'Cybermas'};
const types={clothing:'Одежда',cyberdeck:'Кибердеки',drug:'Препараты',program:'Программы',weapon:'Оружие',armor:'Броня',cyberware:'Импланты',vehicle:'Транспорт',itemUpgrade:'Улучшения',gear:'Снаряжение',ammo:'Боеприпасы'};
const states={sent:'Ждёт открытия',issuing:'Идёт выдача',done:'В инвентаре',revoked:'Отозвано'};
const options=(dict,val)=>Object.entries(dict).map(([k,v])=>`<option value="${k}" ${val===k?'selected':''}>${v}</option>`).join('');
const mark='<span class="mark"><svg width="32" height="32" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3"><path d="M4 13H36V20H4ZM7 20V34H33V20M20 13V34M20 13C4 13 8 -3 20 13C32 -3 36 13 20 13Z"/></svg></span>';
// Original skyline. Leave the centre clear for the reward.
const skyline=`<svg class="skyline" aria-hidden="true" viewBox="0 0 600 340" preserveAspectRatio="none">
 <defs>
  <pattern id="office" width="12" height="25" patternUnits="userSpaceOnUse">
   <path fill="#2993ac" opacity=".6" d="M0 1h3v2H0zM5 1h3v2H5zM5 6h3v2H5zM0 16h3v2H0zM5 16h3v2H5z"/>
   <path fill="#cefaff" opacity=".55" d="M0 6h3v2H0zM5 21h3v2H5z"/>
  </pattern>
  <path id="towers" d="M0 85H18V62H24V85H39V161H50V128H61V110H70V128H82V217H90V176H115V235H130V155H155V237H203V264H390V221H455V200H490V105H511V100H525V206H541V145H564V65H570V41H572V65H600V271H0Z"/>
 </defs>
 <path fill="#146177" opacity=".65" d="M0 146H38V124H65V162H88V91H96V69H99V91H108V186H146V139H176V205H209V236H405V143H445V178H469V130H523V81H547V184H584V225H0Z"/>
 <use href="#towers" fill="#08131f"/><use href="#towers" fill="url(#office)"/>
 <path fill="#040d16" d="M0 202H20V160H49V211H70V183H107V249H149V219H183V269H416V210H455V235H511V183H535V231H547V197H573V127H600V277H0Z"/>
 <path fill="none" stroke="#43fcfa" stroke-width="2" d="M2 86H38V147M72 189H103M491 178V108H509M548 196H571M575 132V187M130 185V155H155"/>
 <path fill="none" stroke="#ff385d" stroke-width="3" d="M23 163H42M23 169H42M23 175H42M24 59v-4M68 107v-4M571 40v-5M519 104v44M583 220v-75M589 220v-75"/>
 <path fill="#111d2b" d="M0 265H600V340H0Z"/>
 <g stroke="#38cbd9" opacity=".34" stroke-width="1">
  <path d="M0 265H600M0 272H600M0 284H600M0 305H600M0 337H600"/>
  ${Array.from({length:25},(_,i)=>`<path d="M${300+(i-12)*34} 265L${300+(i-12)*85} 340"/>`).join('')}
 </g>
 <path stroke="#64fcff" opacity=".8" d="M0 264H600"/>
</svg>`;
const stamp=r=>new Date(r.at).toLocaleString('ru',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'})+' МСК';
export function makeUI(io){
 const host=document.createElement('div');host.id='santa-special-delivery';
 const shadow=host.attachShadow({mode:'open'}),style=document.createElement('style'),root=document.createElement('div');style.textContent=io.css;shadow.append(style,root);document.body.append(host);
 let shelf='',modal='',tiles=true;let tab='',picked='thermal',selected=[],book='',type='',q='',cap='',day=0,focus='',busy=false,message='',started=0,timeout,finish,volume=io.getSetting('volume'),still=io.getSetting('still'),seen=new Set(),roster=[],restore;
 let parcel;
 audio(volume/100,io.image);
 function mountParcel(){
  const stage=root.querySelector('.stage');
  if(!stage){parcel?.destroy();parcel=null;return}
  try{
   parcel??=createParcel();
   parcel.mount(stage,stage.classList.contains('opened')?'opened':stage.classList.contains('wait')?'wait':'sealed',still||matchMedia('(prefers-reduced-motion:reduce)').matches);
  }catch(e){
   parcel?.destroy();parcel=null;stage.classList.add('fallback');
   console.warn('S.A.N.T.A. • WebGL',e);
  }
 }
 let note='С Рождеством, чумба! В этом году ты вёл себя хорошо. По меркам Найт-Сити.';
 const all=io.entries.slice().sort((a,b)=>Object.keys(books).indexOf(a.book)-Object.keys(books).indexOf(b.book));
 const builtIn=new Map(all.map(x=>[x.key,x]));
 let sourceId='',external=[],loading=false,revision=0,loadError='';
 const get=k=>builtIn.get(k)||external.find(x=>x.key===k);
 const ticketItem=r=>builtIn.get(r.key)||io.describeTicket?.(r)||get(r.key)||{name:'Подарок',img:'icons/svg/item-bag.svg',cost:null};
 function pool(){
  if(loading)return [];
  if(sourceId)return external;
  if(shelf==='cars')return all.filter(x=>x.car);
  if(!shelf)return all;
  return (current()?.keys||[]).map(get).filter(Boolean);
 }
 function packSelect(){
  const sources=io.listSources?.()||[];
  if(!sources.length&&!sourceId)return '';
  let group='',html='';
  for(const p of sources){
   if(p.group!==group){
    if(group)html+='</optgroup>';
    group=p.group;
    html+='<optgroup label="'+esc(group)+'">';
   }
   html+='<option value="'+esc(p.id)+'" '+(p.id===sourceId?'selected':'')+'>'+esc(p.label)+'</option>';
  }
  if(group)html+='</optgroup>';
  const local=shelf?'<option value="" selected disabled>'+esc(current()?.name||'Транспорт')+'</option>':'';
  return '<div class="packbar"><label for="pack">Источник</label><select id="pack" aria-label="Компендиум">'+local+'<option value="@santa">S.A.N.T.A. · Все предметы</option>'+html+'</select>'+'<button type="button" class="refresh" data-a="reloadPack" title="Обновить список" aria-label="Обновить список" '+(loading?'disabled':'')+'>↻</button>'+'</div>';
 }
 async function browse(id='',folder='',reset=true){
  const request=++revision;
  sourceId=id;shelf=folder;external=[];loading=false;message=loadError='';
  if(reset){q=book=type='';picked=undefined}
  const wanted=current()?.keys||[];
  const ids=id?[id]:[...new Set(wanted.map(k=>/^Compendium\.(.+)\.Item\.[^.]+$/.exec(k)?.[1]).filter(Boolean))];
  if(ids.length){
   loading=true;render();
   const loaded=await Promise.allSettled(ids.map(k=>io.listItems(k)));
   if(request!==revision)return;
   loading=false;
   const keep=new Set(wanted);
   external=loaded.flatMap(r=>r.status==='fulfilled'?r.value:[]).filter(x=>id||keep.has(x.key));
   const failed=loaded.find(r=>r.status==='rejected');
   if(failed)loadError=failed.reason?.message||'Ошибка чтения компендиума.';
   if(folder&&wanted.some(k=>!get(k)))message='Часть предметов недоступна. Проверь исходные компендиумы.';
  }
  refreshSelection();render();
  const list=root.querySelector('#items');if(list&&reset)list.scrollTop=0;
 }

 const pic=x=>'<img alt="" src="'+esc(io.image(x.car?.art||x.img))+'">';
 const entry=()=>io.read().find(r=>r.id===focus);
 const candidates=()=>pool().filter(x=>(!book||x.book===book)&&(!type||x.type===type)&&(!cap||x.cost!=null&&x.cost<=Number(cap))&&[x.name,x.note,x.origin,types[x.type]].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
 const inbox=()=>io.read().filter(r=>['sent','issuing'].includes(r.state));
 const key=t=>t.u+'_'+t.a;
 const targets=()=>roster.filter(t=>selected.includes(key(t)));
 const sameDay=t=>day&&io.read().some(r=>r.day===day&&r.a===t.a&&r.state!=='revoked');
 const header=(nav)=>`<header>${mark}<div class="grow"><div class="brand">S.A.N.T.A.</div><small>SPECIAL DELIVERY</small></div>${nav}<div class="tools">${btn('sound',volume?'Звук вкл.':'Без звука','small')}${btn('close','×','close')}</div></header>`;
 const scene=(mode='',x)=>`<div class="stage ${mode}">${skyline}<div class="stars"></div><i class="corners"></i><small class="hud">NIGHT CITY　2045</small><div class="standby">${mark}</div>${x?'<div class="wave"></div><div class="burst">'+sparkles()+'</div><img class="prize '+(x.car?'vehicle':'')+'" alt="" src="'+esc(io.image(x.car?.art||x.img))+'">':''}</div>`;
 function toast(){
  const a=inbox();if(!a.length){close();return}
  tab='toast';audio(volume/100);root.innerHTML=`<aside class="toast"><small class="ice">S.A.N.T.A.　/　ВХОДЯЩИЕ　·　${a.length}</small><h2>Тебе посылка, ${esc(io.name(a[0]))}!</h2><p class="hint">Доставка из Найт-Сити</p><div class="flex">${btn('go','Посмотреть','main grow')}${btn('close','Позже')}</div></aside>`;
 }
 const art=x=>io.image(x.car?.art||x.img);
 const shelves=()=>io.folders?.()||[];
 const current=()=>shelves().find(f=>f.id===shelf);
 function refreshSelection(){
  const a=candidates();if(!a.includes(get(picked)))picked=a[0]?.key;
 }
 function rows(){
  if(loading)return '<div class="empty" role="status">Читаю компендиум…</div>';
  if(loadError&&sourceId)return '<div class="empty">'+esc(loadError)+'</div>';
  if(sourceId&&!external.length)return '<div class="empty">В этом компендиуме нет отдельных предметов для инвентаря. Выбери другой источник.</div>';
  return candidates().map(x=>`<button draggable="false" data-a="pick/${esc(x.key)}" class="row goods ${x.key===picked?'selected':''}">
   <img draggable="false" class="${x.car?'car':''}" alt="" src="${esc(art(x))}">
   <span class="grow"><small>${x.external?esc(types[x.type]||x.type):shelf==='cars'?('SP '+x.car.sp+' · '+x.car.hp+' SDP'):books[x.book]+(type?'':' · '+types[x.type])}</small><b>${esc(x.name)}</b></span>
   <span class="cost">${price(x.cost)}</span></button>`).join('')||`<div class="empty">${current()&&!current().keys.length?'Папка пока пуста. Открой «Все предметы» и перетащи сюда нужные карточки.':'По этим условиям ничего не найдено.'}</div>`;
 }
 function summary(){
  const x=get(picked);
  if(loading||!x)return '<p class="empty">Выбери предмет в библиотеке.</p>';
  const v=x.car;
  return `<div class="display ${v?'transport':''}"><small class="stamp">${x.external?esc(x.origin):books[x.book]+'　/　'+String(x.page).padStart(2,'0')}</small>
   <div class="target" aria-hidden="true"></div><img alt="" src="${esc(art(x))}"><small class="stamp right">${price(x.cost)}</small></div>
   <div class="titleline"><b>${esc(x.name)}</b>${btn('organize','＋ Папка','small',!io.lead())}</div>
   ${v?`<div class="spec">${[['SDP',v.hp],['SP',v.sp],['MOVE',v.move],['МЕСТ',v.seats]].map(([n,z])=>'<div><small>'+n+'</small><b>'+z+'</b></div>').join('')}</div><p class="hint">Предмет и машина в гараже игрока</p>`:`<p class="hint">${esc(x.stat||types[x.type])} · ${esc(x.note)}</p>`}`;
 }
 function folderDialog(){
  if(!modal)return '';
  const f=current();
  const title=modal==='organize'?'Добавить в папки':modal==='rename'?'Переименовать папку':modal==='remove'?'Удалить папку?':'Новая папка';
  return `<div class="back dialog"><div class="panel editor"><div class="flex"><h2 class="grow">${title}</h2>${btn('dismiss','×','close')}</div>
    ${modal==='organize'?`<p class="hint">${esc(get(picked)?.name)}</p><div class="list">${shelves().map(s=>`<label class="row"><input name="folder" type="checkbox" value="${esc(s.id)}" ${s.keys.includes(picked)?'checked':''}>${esc(s.name)}</label>`).join('')}</div>${btn('newFor','＋ Создать папку','wide')}`:modal==='remove'?`<p>Удалить «${esc(f.name)}»? Все предметы останутся в библиотеке.</p>`:`<input class="wide" id="folderName" maxlength="36" placeholder="Например, Для кочевников" value="${esc(modal==='rename'?f.name:'')}">`}
    <p class="hint red">${esc(message)}</p><div class="actions">${btn('dismiss','Отмена')+btn('saveFolder',modal==='remove'?'Удалить':'Сохранить','main grow')}</div></div></div>`;
 }
 function compose(){
  roster=io.players();const f=current();
  return `<div class="grid">
  <section class="panel side"><div class="flex between"><h2>Получатели <em>${targets().length}</em></h2>${btn('all',targets().length&&targets().length===new Set(roster.filter(t=>!sameDay(t)).map(t=>t.a)).size?'Снять':'Все','link')}</div>
  <div class="list people">${roster.map((t,i)=>btn('to/'+i,`<span class="avatar">${esc(t.name[0])}<i class="${t.online?'live':''}"></i></span><span class="grow"><b>${esc(t.name)}</b><small>${esc(t.user)}</small></span><span class="tick">${sameDay(t)?'✓':selected.includes(key(t))?'✓':''}</span>`,'row '+(selected.includes(key(t))?'selected':''),sameDay(t))).join('')||'<p class="hint">Назначь игроку права владельца персонажа.</p>'}</div>
  <div class="flex between"><h2>Мои папки</h2>${btn('new','＋ Создать','link',!io.lead())}</div>
  <div class="list shelves">${[['','Все предметы',all.length],['cars','Транспорт',all.filter(x=>x.car).length],...shelves().map(t=>[t.id,t.name,t.keys.length])].map(([id,n,total])=>btn('folder/'+id,`<span class="folderIcon"></span><span class="grow">${esc(n)}</span><small>${total}</small>`,'row shelf '+(!sourceId&&shelf===id?'active':''))).join('')}</div>
  ${f?`<div class="flex">${btn('rename','Переименовать','link',!io.lead())}${btn('remove','Удалить','link red',!io.lead())}</div>`:'<p class="hint">Перетащи предмет в свою папку или нажми «＋ Папка».</p>'}
  <label class="lim">Лимит на подарок, eb<input class="wide" id="cap" type="number" min="0" value="${esc(cap)}" placeholder="Без лимита"></label>
  </section>
  <section class="panel library"><div class="flex between"><h2>${esc(f?.name|| (sourceId?'Компендиум':shelf==='cars'?'Транспорт':'Библиотека'))} <em id="count">${candidates().length} / ${pool().length}</em></h2>${btn('layout',tiles?'☰ Список':'▦ Сетка','link')}</div>
  ${packSelect()}
  <div class="filters ${sourceId||f?'packfilters':''}"><input id="q" placeholder="Поиск…" aria-label="Поиск" value="${esc(q)}"><select aria-label="Выпуск" id="book" ${sourceId||f?'hidden':''}><option value="">Все выпуски</option>${options(books,book)}</select><select aria-label="Тип" id="type"><option value="">Все типы</option>${options(types,type)}</select></div>
  <div class="list ${tiles?'tiles':''}" id="items">${rows()}</div><div class="actions">${btn('random','↻　Случайный подарок','grow',loading)}${btn('reset','Сбросить')}</div></section>
  <section class="panel preview"><div class="flex between"><h2>${day?'День '+day:'Посылка'}</h2><small class="ice">NIGHT CITY</small></div>
  <div id="summary" class="summary">${summary()}</div><label for="note" class="mono">Послание от S.A.N.T.A.</label><textarea maxlength="300" class="wide" id="note">${esc(note)}</textarea>
  ${btn('send','Отправить подарок'+(targets().length>1?' × '+targets().length:'')+'　→','main wide',busy||!io.lead()||!targets().length||!picked||loading)}<p class="hint status">${!io.lead()?'Отправка доступна активному ведущему.':targets().length?'Получат: '+esc(targets().map(t=>t.name).join(', ')):'Выбери получателей слева'}</p></section></div>${folderDialog()}`;
 }
 async function saveFolder(){
  const data=structuredClone(shelves()),f=data.find(x=>x.id===shelf);
  if(modal==='organize'){
   const chosen=[...root.querySelectorAll('[name=folder]:checked')].map(c=>c.value);
   for(const d of data){d.keys=d.keys.filter(k=>k!==picked);if(chosen.includes(d.id))d.keys.push(picked)}
  }else if(modal==='remove')data.splice(data.indexOf(f),1);
  else{
    const name=root.querySelector('#folderName').value.trim();
    if(!name||data.some(d=>d.name.toLowerCase()===name.toLowerCase()&&(modal!=='rename'||d!==f)))throw Error('Нужно непустое уникальное имя.');
    if(modal==='rename')f.name=name;
    else data.push({id:Date.now().toString(36),name,keys:modal==='newFor'?[picked]:[]});
  }
  await io.saveFolders(data);if(modal==='remove'){shelf='';external=[]}
  modal='';message='Папки сохранены';refreshSelection();
 }
 let drag=null,skipClick=false;
 function clearDrag(){
  drag?.ghost?.remove();drag?.target?.classList.remove('drop');drag=null;
 }
 function handleDown(e){
  const el=e.target.closest('.goods');
  if(!el||!io.lead()||busy||e.button!==0||e.pointerType==='touch')return;
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,k:el.dataset.a.slice(5),el};
 }
 root.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.ghost){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
   drag.el.setPointerCapture(e.pointerId);
   drag.ghost=document.createElement('div');drag.ghost.className='dragging';drag.ghost.textContent=get(drag.k).name;
   root.append(drag.ghost);
  }
  e.preventDefault();e.stopPropagation();
  Object.assign(drag.ghost.style,{left:(e.clientX+12)+'px',top:(e.clientY+8)+'px'});
  drag.target?.classList.remove('drop');
  const el=shadow.elementFromPoint(e.clientX,e.clientY)?.closest('.shelf');
  drag.target=el&&shelves().some(s=>s.id===el.dataset.a.slice(7))?el:null;
  drag.target?.classList.add('drop');
 };
 root.onpointercancel=clearDrag;
 root.onpointerup=async e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const {ghost,k,target}=drag;clearDrag();
  if(!ghost)return;
  e.preventDefault();e.stopPropagation();skipClick=true;setTimeout(()=>skipClick=false,0);
  const data=structuredClone(shelves()),f=data.find(s=>s.id===target?.dataset.a.slice(7));
  if(!f)return;
  try{busy=true;if(!f.keys.includes(k)){f.keys.push(k);await io.saveFolders(data)}message='В папке «'+f.name+'» — '+get(k).name}catch(err){message=err.message}finally{busy=false;render()}
 };
 function log(){
  return io.read().slice().reverse().map(r=>{
   const x=ticketItem(r),known=io.gm||r.state==='done';
   const control=io.gm?(r.state==='sent'?btn('cancel/'+r.id,'Отозвать','small')+btn('grant/'+r.id,'Выдать','small'):r.state==='issuing'?btn('grant/'+r.id,'Сверить','small'):''):r.state==='sent'||r.state==='issuing'?btn('see/'+r.id,'Посмотреть','small'):'';
   return `<div class="flex log">${known&&x?pic(x):mark}<div class="grow"><b>${esc(io.name(r))} / ${known?esc(x?.name):'Секретная посылка'}</b><small>${stamp(r)}${r.day?' · День '+r.day:''}</small></div><small class="ice">${states[r.state]}</small>${control}${r.car?btn('garage/'+r.id,'Гараж','small'):''}${r.state==='done'?btn('sheet/'+r.id,'Открыть лист','small'):''}</div>`
  }).join('')||'<p class="hint">Доставок пока нет.</p>';
 }
 function receiver(){
  const r=entry();if(!r||r.state==='revoked')return '<p class="hint">Посылка недоступна.</p>'+btn('journal','Все посылки');
  const x=ticketItem(r),done=tab==='result'&&r.state==='done',waiting=tab==='waiting';
  if(done)return `${scene('opened',x)}<div class="info"><small class="ice">ДОСТАВЛЕНО　/　${esc(io.name(r))}</small><h1>${esc(x.name)}</h1><p class="cost">${price(x.cost)}　·　${esc(x.stat||types[x.type])}</p><p class="hint">${esc(x.note)}</p><p>${r.car?'Транспорт добавлен в инвентарь и гараж.':'Предмет уже в инвентаре.'}</p><div class="actions">${r.car?btn('garage/'+r.id,'Открыть гараж','main'):''}${btn('sheet/'+r.id,'Открыть лист',r.car?'':'main')}${inbox().length?btn('go','Следующий подарок'):btn('close','Готово')}</div></div>`;
  return `<h1>${esc(io.name(r))}, тебе посылка!</h1><p class="message">${esc(io.note(r))}</p>${scene(waiting?'wait':'')}<small class="ice">${waiting?'ОТКРЫВАЕМ ЗАМКИ':r.state==='issuing'?'ВЕДУЩЕМУ НУЖНО СВЕРИТЬ ВЫДАЧУ':'ПОСЫЛКА　№ '+esc(r.id.slice(-6))}</small><div class="actions">${btn('unwrap',waiting?'Открываем…':'Открыть подарок','main',waiting||r.state!=='sent')}${btn('journal','Мои посылки')}</div><p class="hint">После вскрытия подарок автоматически попадёт в инвентарь.</p>`;
 }
 function render(){
  if(!tab)return;
  if(tab==='toast'){toast();return}
  const saved=['#items','.shelves','.people'].map(sel=>[sel,root.querySelector(sel)?.scrollTop]);
  const desk=io.gm,win=root.querySelector('.win')?.scrollTop||0;
  const nav=desk?`<nav class="tabs">${btn('compose','Доставка',tab==='compose'?'on':'')}${btn('calendar','12 дней',tab==='calendar'?'on':'')}${btn('journal','Журнал',tab==='journal'?'on':'')}</nav>`:'';
  let body='';
  if(tab==='compose')body+=compose();
  else if(tab==='calendar')body+='<p>Выбери день для ручной выдачи. Одному персонажу полагается один подарок в ячейке.</p><div class="calendar">'+Array.from({length:12},(_,i)=>{const n=io.read().filter(r=>r.day===i+1&&r.state!=='revoked').length;return btn('day/'+(i+1),String(i+1).padStart(2,'0')+'<small>'+(n?'Выдано · '+n:'Выбрать')+'</small>',n?'ice':'')}).join('')+'</div>';
  else if(tab==='journal')body+=(desk?'':'<h1>Мои посылки</h1>')+log();
  else body+=receiver();
  root.innerHTML=`<div class="back ${still?'still':''}"><section role="dialog" aria-label="S.A.N.T.A." class="win ${desk?'':'player'}">${header(nav)}${body}<p aria-live="polite" class="ice foot">${esc(message)}</p></section></div>`;
  mountParcel();
  for(const [sel,pos] of saved){const list=root.querySelector(sel);if(pos&&list)list.scrollTop=pos}
  root.querySelector('.win').scrollTop=win;
  if(nav&&!shadow.querySelector('#santa-lens'))installLens(shadow);
 }
 function timers(){clearTimeout(timeout);clearTimeout(finish)}
 function close(){++revision;loading=false;timers();modal='';tab='';root.replaceChildren();mountParcel();restore?.focus?.()}
 function open(){
  timers();message='';volume=io.getSetting('volume');still=io.getSetting('still');restore=document.activeElement;
  if(io.gm){tab='compose';day=0;selected=[];if(sourceId||shelf){browse(sourceId,shelf,false);return}refreshSelection()}
  else{const a=inbox();tab=a.length?'sealed':'journal';focus=a[0]?.id}
  audio(volume/100);render();root.querySelector('[data-a="unwrap"]')?.focus({preventScroll:true});
 }
 function sync(){
  const fresh=inbox().some(r=>!seen.has(r.id));seen=new Set(inbox().map(r=>r.id));
  if(io.gm){if(tab==='journal'||tab==='calendar')render();return}
  if(tab==='waiting'&&entry()?.state==='done'){
    clearTimeout(timeout);clearTimeout(finish);
    finish=setTimeout(()=>{if(tab==='waiting'){tab='result';sound('open');render()}},Math.max(0,(still?0:610)-(Date.now()-started)));return;
  }
  if(fresh&&(!tab||tab==='toast')){toast();sound('incoming');return}
  if(tab==='sealed'&&entry()?.state==='done')tab='result';
  if(['journal','toast','sealed'].includes(tab))render();
 }
 root.oninput=e=>{
  const {id,value}=e.target;
  if(id==='pack'){
   if(!busy)browse(value==='@santa'?'':value);
   return;
  }
  if(id==='folderName'||e.target.name==='folder')return;
  if(id==='note'){note=value;return}
  if(id==='cap')cap=value;
  if(id==='type')type=value;
  if(id==='book')book=value;
  if(id==='q')q=value;
  const list=candidates();if(!list.includes(get(picked)))picked=list[0]?.key;
  root.querySelector('#items').innerHTML=rows();root.querySelector('#count').innerText=list.length+' / '+pool().length;
  root.querySelector('#summary').innerHTML=summary();
  root.querySelector('[data-a="send"]').disabled=!picked||!targets().length||!io.lead()||busy||loading;
 };
 root.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){if(modal){modal='';render()}else close()}if(e.key==='Enter'&&e.target.id==='folderName')root.querySelector('[data-a=saveFolder]').click()};
 root.onpointerdown=e=>{e.stopPropagation();handleDown(e);audio(volume/100)};
 root.onclick=async e=>{
  e.stopPropagation();const b=e.target.closest('button');if(!b)return;
  const [a,v]=b.dataset.a.split('/');
  if(a==='close'){close();return}
  if(busy||skipClick)return;
  message='';audio(volume/100);
  try{
   if(a==='sound'){volume=volume?0:55;audio(volume/100);await io.setSetting('volume',volume);sound('incoming');b.innerText=volume?'Звук вкл.':'Без звука';return}
   if(a==='layout')tiles=!tiles;
   if(a==='folder'){await browse('',v);return}
   if(a==='reloadPack'){await browse(sourceId,shelf,false);return}
   if(['organize','rename','new','newFor','remove'].includes(a)){modal=a;render();root.querySelector('#folderName')?.focus();return}
   if(a==='dismiss')modal='';
   if(a==='saveFolder'){busy=true;await saveFolder()}
   if(a==='garage'){io.showCar(io.read().find(r=>r.id===v));close();return}
   if(a==='go'){open();return}
   if(a==='sheet'){io.show(io.read().find(r=>r.id===v));close();return}
   if(a==='see'){focus=v;tab='sealed'}
   if(a==='journal'||a==='calendar'||a==='compose'){timers();tab=a;day=0;selected=[]}
   if(a==='to'){const t=roster[Number(v)],k=key(t);selected=selected.includes(k)?selected.filter(j=>j!==k):[...targets().filter(j=>j.a!==t.a).map(key),k]}
   if(a==='all'){const set=new Set();const full=roster.filter(t=>!sameDay(t)&&!set.has(t.a)&&set.add(t.a)).map(key);selected=selected.length===full.length?[]:full}
   if(a==='pick'&&!loading)picked=v;
   if(a==='day'){day=Number(v);selected=[];tab='compose'}
   if(a==='reset'){cap='';await browse(sourceId,shelf);return}
   if(a==='random'){const pool=candidates().filter(x=>x.pool);if(!pool.length)throw Error('Нет подходящих подарков.');picked=pool[Math.floor(Math.random()*pool.length)].key;sound('incoming')}
   if(a==='send'&&!loading&&picked){
    busy=true;b.disabled=true;b.innerText='Отправляем…';
    const sent=await io.send(targets(),picked,note,day);
    message='Отправлено посылок: '+sent.length;selected=[];sound('incoming');
   }
   if(a==='cancel'||a==='grant'){
    if(!confirm(a==='cancel'?'Отозвать посылку?':'Сверить инвентарь и выдать подарок сейчас, если отметка не найдена? При сбое сначала убедись, что предмет ещё не потрачен.'))return;
    busy=true;b.disabled=true;
    if(a==='cancel')await io.revoke(v);else await io.claim(v);
   }
   if(a==='unwrap'&&tab==='sealed'){
    if(!io.canClaim())throw Error('Ведущий не в сети. Посылка сохранена.');
    const id=focus;started=Date.now();tab='waiting';render();sound('start');
    timeout=setTimeout(()=>{if(tab==='waiting'&&focus===id){tab='sealed';message='Подтверждение задержалось. Проверь журнал или свяжись с ведущим.';render()}},12000);
    await io.claim(id);return;
   }
  }catch(e){message=e.message||String(e);if(tab==='waiting'){timers();tab='sealed'}}
  finally{busy=false}
  render();if(a==='random'||a==='reset'||a==='folder')root.querySelector('#items .selected')?.scrollIntoView({block:'nearest'});
 };
 return {open,sync};
}

// Neutral centre, displacement only along the capsule edge. Works without SVG filters too.
function installLens(shadow){
 if(!CSS.supports('backdrop-filter','url("#santa-lens") blur(1px)')||matchMedia('(prefers-reduced-transparency:reduce)').matches)return;
 const bitmap=document.createElement('canvas');bitmap.width=300;bitmap.height=44;
 const c=bitmap.getContext('2d'),map=c.createImageData(300,44);
 for(let y=0;y<44;y++)for(let x=0;x<300;x++){
  const dx=x-Math.min(278,Math.max(22,x)),dy=y-22;
  const r=Math.hypot(dx,dy),lens=Math.max(0,Math.min(1,(r-12)/9));
  map.data.set([128-dx*lens*5,128-dy*lens*5,128,255],4*(y*300+x));
 }
 c.putImageData(map,0,0);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.style.cssText='position:absolute;width:0;height:0;pointer-events:none';
 svg.innerHTML='<filter id="santa-lens" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage href="'+bitmap.toDataURL()+'" width="100%" height="100%" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="10" xChannelSelector="R" yChannelSelector="G"/></filter>';
 shadow.prepend(svg);
}
