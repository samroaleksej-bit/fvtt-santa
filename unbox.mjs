const clips=new Map();
let level=0;
export function audio(volume,image){
 level=Math.min(1,Math.max(0,volume));
 if(image&&!clips.size){
  for(const [cue,name] of Object.entries({incoming:'notify',start:'unlock',open:'reveal'})){
   const player=new Audio(image('modules/santa/sounds/'+name+'.mp3'));
   player.preload='auto';clips.set(cue,player);
  }
 }
 for(const player of clips.values()){
  player.volume=level;
  if(!level)player.pause();
 }
}
export function sound(cue){
 const player=clips.get(cue);
 if(!player||!level)return;
 player.currentTime=0;
 player.play().catch(()=>{}); // Incoming sounds may require a prior user gesture.
}
export function sparkles(){
 return Array.from({length:56},(_,i)=>{
  const angle=i*2.4,l=110+Math.random()*200;
  return '<i style="--x:'+Math.round(Math.cos(angle)*l)+'px;--y:'+Math.round(Math.sin(angle)*l-64)+'px;--d:'+Math.round(Math.random()*170)+'ms;--h:'+['#ff3351','#f9ef08','#28f5ff','#fff'][i%4]+'"></i>';
 }).join('');
}
