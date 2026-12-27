// ND Core v0.1.3 — special rules are scoped to the new S.A.N.T.A. items.
const key=i=>i?.flags?.santa?.key;
const wrapped=new WeakSet(),rollWrapped=new WeakSet();
const modes={
 aero:[['Земля',20,'100 MPH / 161 KPH'],['Воздух',40,'200 MPH / 322 KPH']],
 moray:[['Поверхность',20,'60 MPH / 97 KPH'],['Погружение',20,'60 MPH / 97 KPH']]
};
export function dv(distance){
 if(!Number.isFinite(distance)||distance<0)return null;
 return [[6,14],[12,13],[25,14],[50,20],[100,25],[200,28],[400,30]].find(([m])=>distance<=m)?.[1]??null;
}
export function bind(item){
 const k=key(item);
 if(item?.actor&&['hammer','etack','fisher'].includes(k)&&!rollWrapped.has(item)&&Number(globalThis.game?.release?.generation)<14&&typeof item._createDamageRoll==='function'){
  const baseDamage=item._createDamageRoll;
  item._createDamageRoll=function(type,actor){
   const roll=baseDamage.call(this,type,actor);
   if(roll?.rollCardExtraArgs)damage(roll,this,actor);
   return roll;
  };
  rollWrapped.add(item);
 }
 if(!item?.actor||wrapped.has(item)||!['etack','ocelot'].includes(k)||typeof item.bulletConsumption!=='function')return;
 const base=item.bulletConsumption;
 item.bulletConsumption=function(roll){
  const n=base.call(this,roll);
  if(key(this)==='ocelot'&&n===10&&roll?.constructor?.name==='CPRAutofireRoll')return 4;
  if(key(this)==='etack'&&n===1&&this.flags.santa.burst&&this.system.magazine.value>=3)return 3;
  return n;
 };
 wrapped.add(item);
}
export function damage(roll,item,actor){
 const k=key(item);
 if(k==='hammer'&&actor?.system?.stats?.body?.value>=9&&roll.formula==='4d6')roll.formula='5d6';
 if(k==='etack'&&item.flags.santa.lastBurst&&roll.formula==='2d6'){
  roll.formula='3d6';roll.rollCardExtraArgs.ablationValue=2;
 }
 if(k==='fisher'){roll.bonusDamage=0;roll.wasCritSuccess=()=>false;}
}
export function track(item,change){
 if(key(item)!=='etack'||!item.actor)return;
 const left=change.system?.magazine?.value??change['system.magazine.value'];
 if(!Number.isFinite(left))return;
 const prev=item._source.system.magazine.value;
 if(left===prev)return;
 // Damage is usually rolled separately, after the magazine update.
 if(prev>left)change['flags.santa.lastBurst']=!!item.flags.santa.burst&&prev-left===3;
 if(left<3)change['flags.santa.burst']=false;
}
async function control(doc,btn){
 if(!doc.isOwner||!doc.actor)return;
 const k=key(doc),f=doc.flags.santa;
 if(k==='etack'){
  if(doc.system.magazine.value<3&&!f.burst)return ui.notifications.warn('Нужно хотя бы 3 патрона.');
  await doc.setFlag('santa','burst',!f.burst);
 }else if(modes[k]){
  const i=f.alt?0:1,[label,m,km]=modes[k][i];
  await doc.update({'system.speedCombat':m,'system.speedNarrative':km,'flags.santa.alt':!!i});
  ui.notifications.info(label);
 }else if(k==='fisher'){
  const n=Number(btn.dataset.pins);
  if(!n)return doc.update({'system.magazine.value':4});
  await new Roll(n===2?'2d6':'3d6').toMessage({speaker:ChatMessage.getSpeaker({actor:doc.actor}),flavor:'Fisher Kitty · разряд прямо по HP'});
 }else if(k==='nat'){
  const n=btn.parentNode.querySelector('input[data-range]').value;
  const target=n===''?null:dv(Number(n));
  btn.innerText=target?'DV '+target:'Вне шкалы';
 }else if(k==='titan'){
  const n=Number(btn.parentNode.querySelector('input[data-range]').value);
  btn.innerText=n>=1&&Number.isInteger(n)?'+'+(n<5?100:n<9?180:n<13?250:380)+' SDP':'Укажи комнаты';
 }
}
export function toolbar(app){
 const doc=app.document,k=key(doc);
 if(doc?.documentName!=='Item'||!doc.actor||!doc.isOwner||!['etack','aero','moray','nat','titan','fisher'].includes(k))return;
 const host=app.element?.querySelector('.window-content');
 if(!host)return;
 host.querySelector('[data-santa-tools]')?.remove();
 const bar=document.createElement('div');
 bar.dataset.santaTools='1';bar.style.cssText='flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:5px 9px;background:#1b1f21;color:#ff7369;font:bold 12px monospace';
 bar.innerText='S.A.N.T.A.';
 const add=(title,pins=0)=>{
  const b=document.createElement('button');b.type='button';b.innerText=title;b.dataset.pins=pins;
  b.style.cssText='flex:1;background:#442928;color:#fff;border:1px solid #e64539;height:28px;font-size:12px;';
  b.onclick=async ev=>{ev.preventDefault();ev.stopPropagation();b.disabled=true;try{await control(doc,b)}catch(e){ui.notifications.error(e.message)}finally{b.disabled=false}};
  bar.append(b);
 };
 if(k==='etack')add(doc.flags.santa.burst?'Очередь ×3 → одиночный':'Одиночный → очередь ×3');
 if(modes[k])add('Переключить → '+modes[k][doc.flags.santa.alt?0:1][0]);
 if(k==='fisher'){add('Вернуть гарпуны');add('Разряд ×2',2);add('Разряд ×3+',3)}
 if(['nat','titan'].includes(k)){
  const input=document.createElement('input');input.type='number';input.min=k==='nat'?0:1;input.dataset.range='1';input.placeholder=k==='nat'?'Метры':'Комнаты';input.style.cssText='width:120px;background:white;color:black';bar.append(input);
  add(k==='nat'?'Узнать DV':'Бонус SDP');
 }
 host.prepend(bar);
}
if(globalThis.Hooks){
 Hooks.once('ready',()=>{
  for(const a of game.actors)for(const i of a.items)bind(i);
 });
 Hooks.on('canvasReady',()=>{for(const t of canvas.tokens.placeables)for(const i of t.actor?.items??[])bind(i)});
 Hooks.on('createItem',bind);
 Hooks.on('renderApplicationV2',app=>{
  if(app.document?.documentName==='Actor')for(const i of app.document.items)bind(i);
  toolbar(app);
 });
 Hooks.on('renderItemSheet',(app,html)=>toolbar({document:app.document??app.object,element:html?.[0]??app.element?.[0]??app.element}));
 Hooks.on('preUpdateItem',track);
 Hooks.on('cprDamageRollCreated',damage);
}



