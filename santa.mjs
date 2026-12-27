import {listSources,listItems,splitItem,resolveItem,describeTicket,saveReceipt} from './compendiums.mjs';
import {upgradeFleet} from './armor.mjs';
import {courier,sceneTool} from './delivery.mjs';
import {makeUI} from './screen.mjs';

let screen,engine,entries=[];
const read=()=>game.settings.get('santa','shipments').rows;
const active=()=>game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
const route=s=>(foundry.utils.getRoute??globalThis.getRoute??(v=>v))(s);
const lead=()=>game.user.isGM&&active()?.id===game.user.id;
const gms=()=>game.users.filter(u=>u.isGM).map(u=>u.id);
const chat=()=>globalThis.CONFIG?.ChatMessage?.documentClass??foundry.documents?.ChatMessage??ChatMessage;
const owner=(actor,uid)=>{
 const user=game.users.get(uid);
 return !!user&&!user.isGM&&actor?.type==='character'&&actor.testUserPermission(user,'OWNER');
};
const records=()=>read().filter(r=>game.user.isGM||r.u===game.user.id&&owner(game.actors.get(r.a),r.u));
function players(){
 const result=[];
 for(const user of game.users){
  if(user.isGM)continue;
  for(const actor of game.actors){
   if(!owner(actor,user.id))continue;
   result.push({a:actor.id,u:user.id,name:actor.name,user:user.name,online:user.active,primary:user.character?.id===actor.id});
  }
 }
 return result.sort((a,b)=>Number(b.primary)-Number(a.primary)||a.name.localeCompare(b.name));
}
function open(){if(screen)screen.open();else ui.notifications.warn('S.A.N.T.A. ещё загружается.')}
function whisper(whisper,content,flags){
 return chat().create({whisper:[...new Set(whisper)],content,flags:{santa:flags},speaker:{alias:'S.A.N.T.A.'},sound:null});
}
Hooks.once('init',()=>{
 game.settings.register('santa','shelves',{scope:'world',config:false,type:Object,default:{folders:[]}});
 game.settings.register('santa','shipments',{scope:'world',config:false,type:Object,default:{rows:[]},onChange:()=>queueMicrotask(()=>screen?.sync())});
 game.settings.register('santa','volume',{scope:'client',config:true,type:Number,range:{min:0,max:100,step:5},name:'S.A.N.T.A. • Громкость',default:55});
 game.settings.register('santa','still',{scope:'client',config:true,type:Boolean,name:'S.A.N.T.A. • Без движения',default:false});
 game.modules.get('santa').api={open};
});
Hooks.on('getSceneControlButtons',controls=>sceneTool(controls,open));
Hooks.on('chatMessage',(_log,text)=>{if(text.trim().toLowerCase()==='/santa'){open();return false;}});
Hooks.on('createChatMessage',(m,_options,initiator)=>{
 const id=m.flags?.santa?.claim;
 if(!id||!lead()||!engine||!initiator||m.author?.id!==initiator||!m.whisper?.includes(game.user.id))return;
 const ticket=read().find(x=>x.id===id);
 if(ticket?.state!=='sent'||ticket.u!==initiator)return;
 engine.claim(id,initiator).catch(e=>ui.notifications.warn('S.A.N.T.A. • '+e.message));
});
Hooks.once('ready',async()=>{
 try{
  const path=f=>route('modules/santa/'+f);
  const fetchFile=async f=>{const r=await fetch(path(f));if(!r.ok)throw Error(f+' • '+r.status);return r.text()};
  const [catalog,css]=await Promise.all([fetchFile('catalog.json'),fetchFile('ui.css')]);
  entries=JSON.parse(catalog.replace(/^\uFEFF/,''));
  const source=async key=>{
   if(splitItem(key))return resolveItem(key);
   const entry=entries.find(x=>x.key===key);
   if(!entry)throw Error('Неизвестная карточка.');
   const d=await fromUuid(entry.uuid);
   if(!d||d.type!==entry.type)throw Error('Не найден предмет '+entry.name+'. Проверь установленную версию системы.');
   return d;
  };
  const garage=async(r,actor,item)=>{
    if(!lead()||!owner(actor,r.u))throw Error('Проверь владельца транспорта.');
    const model=entries.find(x=>x.key===r.key)?.car;
    if(!model)throw Error('Нет прототипа для этой машины.');
    let car=game.actors.find(a=>a.flags?.santa?.ticket===r.id);
    if(!car){
      const template=await fromUuid('Compendium.santa.fleet.Actor.'+model.id);
      if(template?.type!=='mook')throw Error('Проверь компендиум гаража.');
      const data=template.toObject();delete data._stats;delete data._key;
      const folder=game.folders.find(f=>f.type==='Actor'&&f.flags?.santa?.garage===true)??await CONFIG.Folder.documentClass.create({name:'S.A.N.T.A. • Гараж',type:'Actor',color:'#338d85',flags:{santa:{garage:true}}});
      data.folder=folder.id;data._id=r.id;data.ownership={default:0,[r.u]:3};
      data.name=model.name+' · '+actor.name;
      data.flags.santa.ticket=r.id;data.flags.santa.driver=actor.id;
      if(!lead()||!owner(actor,r.u))throw Error('Проверь права на выдачу машины.');
      // Some CPR builds resolve Actor.create without returning the created document.
      const created=await CONFIG.Actor.documentClass.create(data,{keepId:true});
      car=created?.id?created:game.actors.find(a=>a.flags?.santa?.ticket===r.id);
      if(!car){
        await new Promise(resolve=>setTimeout(resolve,250));
        car=game.actors.find(a=>a.flags?.santa?.ticket===r.id);
      }
    }
    if(!car?.id)throw Error('Не удалось создать машину в гараже.');
    if(item.flags?.santa?.car!==car.id)await item.setFlag('santa','car',car.id);
    return car.id;
  };
  engine=courier({
    garage,saveReceipt,hasGarage:key=>entries.some(x=>x.key===key&&x.car),
    read,lead,source,actorFor:a=>game.actors.get(a),canReceive:owner,
    randomID:()=>foundry.utils.randomID(16),
    write:rows=>game.settings.set('santa','shipments',{rows}),
    notify:async(r,note)=>{
     const msg=await whisper([...gms(),r.u],'<b>Special Delivery</b> • Входящая посылка. Открой 🎁 в инструментах токена или введи /santa.',{ticket:r.id,note});
     if(!msg)throw Error('Не удалось отправить уведомление.');
     return msg.id;
    }
  });
  screen=makeUI({
   listSources,listItems,describeTicket,
   folders:()=>game.settings.get('santa','shelves').folders,
   saveFolders:async folders=>{
     if(!lead())throw Error('Изменять папки может активный ведущий.');
     await game.settings.set('santa','shelves',{folders});
   },
   showCar:r=>{
     const car=game.actors.get(r.car);
     if(!car?.isOwner)throw Error('Транспорт не найден в гараже.');
     car.sheet.render(true);
   },
   css,entries,read:records,lead,gm:game.user.isGM,players,
   canClaim:()=>!!active(),
   name:r=>game.actors.get(r.a)?.name??'Персонаж удалён',
   note:r=>game.messages.get(r.message)?.flags.santa?.note??'С Рождеством, чумба!',
   image:s=>/^(?:https?:|data:|blob:|\/)/i.test(s)?s:route(s),
   send:engine.send,revoke:engine.revoke,
   async claim(id){
    const r=records().find(x=>x.id===id);
    if(!r||!active())throw Error('Нужен активный ведущий.');
    if(game.user.isGM)return engine.claim(id,game.user.id,true);
    if(r.state!=='sent')throw Error('Запрос уже обработан.');
    const msg=await whisper(gms(),'Вскрываю посылку • '+id.slice(-5),{claim:id});
    if(!msg)throw Error('Запрос отменён.');
   },
   show:r=>{
     const doc=game.actors.get(r.a)?.items.get(r.item);
     if(doc?.isOwner||game.user.isGM&&doc)doc.sheet.render(true);
     else ui.notifications.info('Карточка ещё не обновилась или предмет перемещён.');
   },
   getSetting:k=>game.settings.get('santa',k),
   setSetting:(k,v)=>game.settings.set('santa',k,v)
  });
  screen.sync();
  if(lead())await upgradeFleet(lead,entries);
 }catch(e){console.error('S.A.N.T.A.',e);ui.notifications.error('S.A.N.T.A. • '+e.message)}
});

