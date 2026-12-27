import {tr,loadLanguages,localizeActor,localizeDocument,localizeWorld} from './i18n.mjs';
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
function open(){if(screen)screen.open();else ui.notifications.warn(tr('starting'))}
function whisper(whisper,content,flags){
 return chat().create({whisper:[...new Set(whisper)],content,flags:{santa:flags},speaker:{alias:'S.A.N.T.A.'},sound:null});
}
Hooks.once('init',()=>{
 game.settings.register('santa','shelves',{scope:'world',config:false,type:Object,default:{folders:[]}});
 game.settings.register('santa','shipments',{scope:'world',config:false,type:Object,default:{rows:[]},onChange:()=>queueMicrotask(()=>screen?.sync())});
 game.settings.register('santa','volume',{scope:'client',config:true,type:Number,range:{min:0,max:100,step:5},name:'SANTA.volume',default:55});
 game.settings.register('santa','still',{scope:'client',config:true,type:Boolean,name:'SANTA.still',default:false});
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
function translateWhisper(message,html){
 const f=message.flags?.santa;
 if(!f)return;
 const node=(html?.[0]??html)?.querySelector?.('.message-content');
 if(!node)return;
 if(f.ticket)node.textContent=tr('incoming');
 else if(typeof f.claim==='string')node.textContent=tr('claim')+f.claim.slice(-5);
 else if(f.shock){
  const label=(html?.[0]??html)?.querySelector?.('.flavor-text');
  if(label)label.textContent=tr('shock');
 }
}
Hooks.on('renderChatMessage',translateWhisper);
Hooks.on('renderChatMessageHTML',translateWhisper);
for(const action of ['create','update']){
 Hooks.on(action+'Item',item=>item.actor?localizeActor(item.actor):localizeDocument(item));
 Hooks.on(action+'Folder',localizeDocument);
 Hooks.on(action+'Actor',localizeActor);
 Hooks.on(action+'Token',token=>{if(!token.actorLink)localizeActor(token.actor)});
}
Hooks.on('deleteItem',item=>localizeActor(item.actor));
Hooks.on('canvasReady',()=>{
 for(const token of globalThis.canvas?.tokens?.placeables??[])if(!token.document.actorLink)localizeActor(token.actor);
});
Hooks.once('ready',async()=>{
 try{
  const path=f=>route('modules/santa/'+f);
  const fetchFile=async f=>{const r=await fetch(path(f));if(!r.ok)throw Error(f+' • '+r.status);return r.text()};
  const [catalog,css]=await Promise.all([fetchFile('catalog.json'),fetchFile('ui.css'),loadLanguages(fetchFile)]);
  localizeWorld();
  entries=JSON.parse(catalog.replace(/^\uFEFF/,''));
  const source=async key=>{
   if(splitItem(key))return resolveItem(key);
   const entry=entries.find(x=>x.key===key);
   if(!entry)throw Error(tr('unknown'));
   const d=await fromUuid(entry.uuid);
   if(!d||d.type!==entry.type)throw Error(tr('notFound',{name:entry.name}));
   return d;
  };
  const garage=async(r,actor,item)=>{
    if(!lead()||!owner(actor,r.u))throw Error(tr('owner'));
    const model=entries.find(x=>x.key===r.key)?.car;
    if(!model)throw Error(tr('prototype'));
    let car=game.actors.find(a=>a.flags?.santa?.ticket===r.id);
    if(!car){
      const template=await fromUuid('Compendium.santa.fleet.Actor.'+model.id);
      if(template?.type!=='mook')throw Error(tr('checkGarage'));
      const data=template.toObject();delete data._stats;delete data._key;
      const folder=game.folders.find(f=>f.type==='Actor'&&f.flags?.santa?.garage===true)??await CONFIG.Folder.documentClass.create({name:tr('garageName'),type:'Actor',color:'#338d85',flags:{santa:{garage:true}}});
      data.folder=folder.id;data._id=r.id;data.ownership={default:0,[r.u]:3};
      data.name=model.name+' · '+actor.name;
      data.flags.santa.ticket=r.id;data.flags.santa.driver=actor.id;
      if(!lead()||!owner(actor,r.u))throw Error(tr('permissions'));
      // Some CPR builds resolve Actor.create without returning the created document.
      const created=await CONFIG.Actor.documentClass.create(data,{keepId:true});
      car=created?.id?created:game.actors.find(a=>a.flags?.santa?.ticket===r.id);
      if(!car){
        await new Promise(resolve=>setTimeout(resolve,250));
        car=game.actors.find(a=>a.flags?.santa?.ticket===r.id);
      }
    }
    if(!car?.id)throw Error(tr('carError'));
    if(item.flags?.santa?.car!==car.id)await item.setFlag('santa','car',car.id);
    return car.id;
  };
  engine=courier({
    garage,saveReceipt,hasGarage:key=>entries.some(x=>x.key===key&&x.car),
    read,lead,source,actorFor:a=>game.actors.get(a),canReceive:owner,
    randomID:()=>foundry.utils.randomID(16),
    write:rows=>game.settings.set('santa','shipments',{rows}),
    notify:async(r,note)=>{
     const msg=await whisper([...gms(),r.u],tr('incoming'),{ticket:r.id,note,standard:note===tr('greeting')});
     if(!msg)throw Error(tr('notifyError'));
     return msg.id;
    }
  });
  screen=makeUI({
   listSources,listItems,describeTicket,
   folders:()=>game.settings.get('santa','shelves').folders,
   saveFolders:async folders=>{
     if(!lead())throw Error(tr('gmFolders'));
     await game.settings.set('santa','shelves',{folders});
   },
   showCar:r=>{
     const car=game.actors.get(r.car);
     if(!car?.isOwner)throw Error(tr('missingCar'));
     car.sheet.render(true);
   },
   css,entries,read:records,lead,gm:game.user.isGM,players,
   canClaim:()=>!!active(),
   name:r=>game.actors.get(r.a)?.name??tr('deleted'),
   note:r=>{
     const flags=game.messages.get(r.message)?.flags?.santa;
     return flags?.standard ? tr('greeting') : flags?.note ?? tr('shortGreeting');
   },
   image:s=>/^(?:https?:|data:|blob:|\/)/i.test(s)?s:route(s),
   send:engine.send,revoke:engine.revoke,
   async claim(id){
    const r=records().find(x=>x.id===id);
    if(!r||!active())throw Error(tr('needGM'));
    if(game.user.isGM)return engine.claim(id,game.user.id,true);
    if(r.state!=='sent')throw Error(tr('processed'));
    const msg=await whisper(gms(),tr('claim')+id.slice(-5),{claim:id});
    if(!msg)throw Error(tr('aborted'));
   },
   show:r=>{
     const doc=game.actors.get(r.a)?.items.get(r.item);
     if(doc?.isOwner||game.user.isGM&&doc)doc.sheet.render(true);
     else ui.notifications.info(tr('moved'));
   },
   getSetting:k=>game.settings.get('santa',k),
   setSetting:(k,v)=>game.settings.set('santa',k,v)
  });
  screen.sync();
  if(lead())await upgradeFleet(lead,entries);
 }catch(e){console.error('S.A.N.T.A.',e);ui.notifications.error('S.A.N.T.A. • '+e.message)}
});

