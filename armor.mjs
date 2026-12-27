// Native CPR armor lets the system handle penetration, ablation and undo.
export function chassis(sp) {
 return {type:'armor', name:'Броня корпуса',img:'icons/svg/shield.svg',
  flags:{santa:{chassis:true}},effects:[],
  system:{equipped:'equipped',usage:'equipped',penalty:0,isShield:false,
   isBodyLocation:true,isHeadLocation:true,bodyLocation:{sp,ablation:0},headLocation:{sp,ablation:0},
   description:{value:'<p>Применяй урон по корпусу через систему Cyberpunk RED.</p>'}}
 };
}
export async function upgradeFleet(lead,entries){
 for(const car of game.actors){
  const s=car.flags?.santa;
  if(!lead())return;
  if(car.type!=='mook'||!s?.vehicle||s.chassisVersion||!entries.some(x=>x.car?.key===s.vehicle&&x.car.sp===s.sp&&s.sp>0))continue;
  try{
   if(!car.items.some(i=>i.type==='armor'&&i.system.isBodyLocation)){
    const made=await car.createEmbeddedDocuments('Item',[chassis(s.sp)]);
    if(!made?.length)continue;
   }
   const changes={'flags.santa.chassisVersion':1};
   const notes=car.system.information?.notes;
   if(typeof notes==='string'&&notes.includes('Броня учитывается вручную.'))changes['system.information.notes']=notes.replace('Броня учитывается вручную.','Применяй урон по корпусу через систему Cyberpunk RED.');
   await car.update(changes);
  }catch(error){console.warn('S.A.N.T.A. • Проверь броню машины',car.name,error)}
 }
}
