import {tr,language} from './i18n.mjs';
// Only the GM resolves external items. No pack document or index is broadcast.
const allowed=new Set(['ammo','armor','clothing','cyberdeck','cyberware','drug','gear','itemUpgrade','program','vehicle','weapon']);
const fields=['system.price.market','system.core','system.installedItems.list'];
const available=p=>p?.documentName==='Item'&&p.collection!=='santa.gifts'&&p.visible!==false;
function supported(d){
 return allowed.has(d.type)&&!d.system?.core&&!d.system?.installedItems?.list?.length;
}
export function splitItem(key){
 const m=/^Compendium\.([a-zA-Z0-9_.-]+)\.Item\.([a-zA-Z0-9_-]+)$/.exec(key);
 return m&&{pack:m[1],id:m[2]};
}
function label(p){
 const raw=p.title||p.metadata?.label||p.collection;
 const book=/^cyberpunk-red-core\.(core|black-chrome|dlc)_/.exec(p.collection)?.[1];
 if(!book)return raw;
 const title={core:'Core','black-chrome':'Black Chrome',dlc:'DLC'}[book];
 return raw.startsWith(title)?raw:title+' · '+raw;
}
export function listSources(){
 if(!game.user.isGM||!game.packs)return [];
 return Array.from(game.packs.values()).filter(available)
  .map(p=>({id:p.collection,label:label(p),group:p.metadata?.packageName||p.collection.split('.')[0]}))
  .sort((a,b)=>a.group.localeCompare(b.group,language())||a.label.localeCompare(b.label,language()));
}
function requirePack(id){
 const p=game.user.isGM&&game.packs.get(id);
 if(!available(p))throw Error(tr('packError'));
 return p;
}
function brief(d){
 const cost=d.system?.price?.market;
 return {name:String(d.name||tr('item')),type:d.type,img:d.img||'icons/svg/item-bag.svg',
  cost:cost!=null&&cost!==''&&Number.isFinite(Number(cost))?Number(cost):null};
}
export async function listItems(id){
 const p=requirePack(id),index=await p.getIndex({fields});
 const items=[];
 for(const d of index.values()){
  if(!supported(d))continue;
  const key='Compendium.'+id+'.Item.'+d._id;
  if(!splitItem(key))continue;
  items.push({...brief(d),key,external:true,pool:true,pack:id,origin:label(p),
   note:d.type==='vehicle'?tr('externalCar'):tr('externalItem')});
 }
 return items.sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true}));
}
export async function resolveItem(key){
 const ref=splitItem(key);
 if(!ref)throw Error(tr('invalid'));
 const p=requirePack(ref.pack);
 const doc=await p.getDocument(ref.id);
 if(!doc||doc.documentName!=='Item'||doc.uuid!==key)throw Error(tr('gone'));
 if(!supported(doc))throw Error(tr('nested'));
 return doc;
}
export function describeTicket(r){
 const ref=splitItem(r.key);
 if(!ref)return null;
 // Use the received copy even if the pack is private, renamed, or later removed.
 if(r.state==='done'){
  const item=game.actors.get(r.a)?.items?.get(r.item);
  if(item?.flags?.santa?.delivery===r.id)return brief(item);
  if(r.receipt)return r.receipt;
 }
 if(game.user.isGM){
  const row=game.packs.get(ref.pack)?.index?.get(ref.id);
  if(row)return brief(row);
 }
 return {name:tr('packItem'),img:'icons/svg/item-bag.svg',cost:null,stat:tr('gift')};
}
export function saveReceipt(r,item){
 if(splitItem(r.key))r.receipt=brief(item);
}
