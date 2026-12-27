import {chassis} from '../armor.mjs';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
const id=s=>createHash('sha256').update('santa/'+s).digest('hex').slice(0,16);
const types={weapon:'Оружие',gear:'Снаряжение',cyberware:'Импланты',vehicle:'Транспорт',ammo:'Боеприпасы',armor:'Броня',itemUpgrade:'Улучшения'};
const surfaces={land:'Наземные',air:'Воздушные',sea:'Водные'};
const size={metro:[2,3],armadillo:[3,4.5],med:[3,5],lux:[3,6],trail:[1,2],ad:[4,8],queen:[6,12],copter:[4,4],aero:[4,4],bimac:[1.5,3],raider:[2.5,5],patrol:[3,6],moray:[3,5]};
export const fleet=[
 ...fs.readdirSync('items').map(n=>JSON.parse(fs.readFileSync('items/'+n))).filter(x=>x.type==='vehicle'),
 {name:'Metrocar',flags:{santa:{key:'metro',terrain:'land',sp:0}},system:{sdp:25,seats:2,speedCombat:10,speedNarrative:'30 MPH / 48 KPH'}}
].map((doc,i)=>{
 const {key,sp,terrain}=doc.flags.santa;
 return {key,entry:key==='metro'?'cpFm1nJT5GQoERj4':key,name:doc.name,id:id('fleet/'+key),family:terrain==='land-air'?'air':terrain,sp,move:doc.system.speedCombat,seats:doc.system.seats,hp:doc.system.sdp,speed:doc.system.speedNarrative,art:'modules/santa/tokens/'+key+'/'+i%3+'.webp'};
});
export function folders(kind,path,write){
 const keys=kind==='Item'?types:surfaces;
 return Object.fromEntries(Object.entries(keys).map(([key,name],i)=>{
  const _id=id(kind+'/'+key);
  write(path+'/folder-'+key+'.json',{_id,_key:'!folders!'+_id,name,type:kind,folder:null,sorting:'a',sort:i*1000,flags:{santa:{label:kind==='Item'?key:({land:'groundCars',air:'airCars',sea:'seaCars'})[key]}},color:['#d0443d','#008879','#386fb5','#b47b39'][i%4]});
  return [key,_id];
 }));
}
export function vehicle(x,folder,stats){
 const [width,height]=size[x.key];
 const flags={Rideable:{issetRideableFlag:true,MaxRiderFlag:x.seats,CustomRidingheightFlag:0,RiderPositioningFlag:'RowPlacement',TokenFormFlag:'TokenFormCircle',InsideMovementFlag:true,SpawnRidersFlag:'',canbeGrappledFlag:true,CanbePilotedFlag:false,UseRidingHeightFlag:true,RidersScaleFlag:1,RiderOffsetFlag:[0,0],PilotedbyDefaultFlag:false},splatter:{bloodColor:''},'wall-height':{tokenHeight:0}};
 const t={name:x.name,actorLink:false,displayName:0,displayBars:30,randomImg:true,width,height,lockRotation:false,disposition:0,rotation:0,bar1:{attribute:'derivedStats.hp'},bar2:{attribute:null},sight:{enabled:true,range:0,angle:360,visionMode:'basic'},texture:{src:'modules/santa/tokens/'+x.key+'/*.webp',fit:'height',scaleX:1,scaleY:1},flags};
 const system={stats:Object.fromEntries(['int','ref','dex','tech','cool','will','move','body','emp','luck'].map(k=>[k,{value:k==='move'?x.move:0}])),derivedStats:{hp:{value:x.hp,max:x.hp,transactions:[]}},information:{notes:'<p><b>'+x.name+'</b></p><p>SDP '+x.hp+' · SP '+x.sp+' · MOVE '+x.move+'</p><p>Мест: '+x.seats+' · '+x.speed+'</p><p>Полоса HP показывает прочность этой машины. Применяй урон по корпусу через систему Cyberpunk RED.</p>'}};
 return {_id:x.id,_key:'!actors!'+x.id,type:'mook',name:x.name,ownership:{default:0},img:x.art,folder,sort:0,flags:{santa:{chassisVersion:1,vehicle:x.key,sp:x.sp,seats:x.seats}},system,items:x.sp?[{...chassis(x.sp),_id:id('shell/'+x.key),_key:'!actors.items!'+x.id+'.'+id('shell/'+x.key),_stats:stats}]:[],effects:[],prototypeToken:t,_stats:stats};
}
