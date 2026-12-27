// Foundry reloads the client when its language changes. Never use the host OS locale.
export const language=()=>/^ru(?:[-_]|$)/i.test(globalThis.game?.i18n?.lang??'')?'ru':'en';
const tables={};
export async function loadLanguages(fetchFile){
 await Promise.all(['ru','en'].map(async lang=>{
  const native=globalThis.game?.i18n;
  tables[lang]=(native?.lang===lang && native.translations?.SANTA) ||
    JSON.parse(await fetchFile('lang/'+lang+'.json')).SANTA;
 }));
}
export function tr(key,vars={}){
 const native=globalThis.game?.i18n;
 const path='SANTA.'+key;
 const value=tables[language()]?.[key]??native?.translations?.SANTA?.[key]??native?.localize?.(path)??path;
 return value.replace(/\{(\w+)\}/g,(raw,k)=>vars[k]??raw);
}
export function localizeEntry(x){
 const dict=tables[language()]??globalThis.game?.i18n?.translations?.SANTA;
 const n=x.car?.seats;
 const unit=n===1?'oneSeat':n>=2&&n<=4?'fewSeats':'seatUnit';
 const stat=n?x.car.hp+' SDP · '+n+' '+tr(unit)+' · '+x.car.move+' MOVE'
  :x.stat?.replace('патр.',tr('rounds'));
 return {...x,stat,note:dict?.notes[x.key]??tr('stock')};
}

// Only replace exact stock text in prepared client data. Never update the database,
// translate free text, or edit the source used by toObject() when granting an item.
function stock(value,key){
 return Object.values(tables).some(d=>d[key]===value);
}
export function localizeDocument(doc){
 const f=doc?.flags?.santa;
 if(!f||!tables.en||!tables.ru)return;
 const desc=doc.system?.description;
 if(f.key&&typeof desc?.value==='string'&&Object.hasOwn(tables.en.notes,f.key)){
  const note=tables[language()].notes[f.key];
  for(const d of Object.values(tables)){
   const first='<p>'+d.notes[f.key]+'</p>';
   if(desc.value.startsWith(first)){
    desc.value='<p>'+note+'</p>'+desc.value.slice(first.length);
    break;
   }
  }
 }
 if(f.chassis){
  if(stock(doc.name,'chassis'))doc.name=tr('chassis');
  if(desc&&Object.values(tables).some(d=>desc.value==='<p>'+d.damage+'</p>'))desc.value='<p>'+tr('damage')+'</p>';
 }
 if(f.vehicle){
  const info=doc.system?.information;
  if(typeof info?.notes==='string'){
   for(const d of Object.values(tables)){
    info.notes=info.notes.replace('<p>'+d.capacity+': '+f.seats+' · ','<p>'+tr('capacity')+': '+f.seats+' · ')
     .replace('<p>'+d.hp+' '+d.damage+'</p>','<p>'+tr('hp')+' '+tr('damage')+'</p>');
   }
  }
  for(const item of doc.items??[])localizeDocument(item);
 }
 if(f.garage&&stock(doc.name,'garageName'))doc.name=tr('garageName');
}
export function localizeActor(actor){
 if(!actor)return;
 localizeDocument(actor);
 if(!actor.flags?.santa?.vehicle)for(const item of actor.items??[])localizeDocument(item);
}
export function localizeWorld(){
 for(const pack of ['santa.gifts','santa.fleet'].map(id=>game.packs?.get(id)).filter(Boolean)){
  if(pack.collection==='santa.fleet'&&!Object.isFrozen(pack.metadata))pack.metadata.label=tr('garageName');
  for(const folder of pack.folders??[]){
   const key=folder.flags?.santa?.label;
   if(key&&stock(folder.name,key))folder.name=tr(key);
  }
  // Compendium documents are loaded lazily and can expire from the client cache.
  const insert=pack.set;
  pack.set=function(id,doc,...rest){
   localizeDocument(doc);
   return insert.call(this,id,doc,...rest);
  };
  for(const doc of pack.values())localizeDocument(doc);
 }
 for(const folder of game.folders??[])localizeDocument(folder);
 for(const item of game.items??[])localizeDocument(item);
 for(const actor of game.actors)localizeActor(actor);
}
