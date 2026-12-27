// Only the designated GM writes the ledger. The request carries a ticket ID,
// never document data, a target actor or a player-supplied item UUID.
export function courier(env) {
  const {read,write,randomID,actorFor,canReceive,lead,source,notify} = env;
  let tail=Promise.resolve();
  function exclusive(fn){
    const task=tail.then(async()=>{
      if(!lead())throw Error('Отправить может только активный ведущий.');
      const rows=structuredClone(read());
      const commit=async()=>{
        if(!lead())throw Error('Сменился активный ведущий.');
        await write(structuredClone(rows));
      };
      return fn(rows,commit);
    });
    tail=task.catch(()=>{});
    return task;
  }
  function validate(a,u){
    const actor=actorFor(a);
    if(!actor||!canReceive(actor,u))throw Error('У получателя нет прав владельца персонажа.');
    return actor;
  }
  function checkSource(doc){
    if(!doc||doc.documentName!=='Item'||doc.system?.core||doc.system?.installedItems?.list?.length)
      throw Error('Карточка недоступна или содержит вложения. Проверь компендиум.');
    return doc;
  }
  function send(targets,key,note,day=0){
    return exclusive(async(rows,commit)=>{
      if(!targets.length||new Set(targets.map(t=>t.a)).size!==targets.length)throw Error('Выбери по одному владельцу на персонажа.');
      if(!Number.isInteger(day)||day<0||day>12)throw Error('Неверный день.');
      checkSource(await source(key));
      const batch=targets.map(({a,u})=>{
        validate(a,u);
        if(day&&rows.some(r=>r.day===day&&r.a===a&&r.state!=='revoked'))throw Error('Для этого персонажа уже есть подарок на выбранный день.');
        return {id:randomID(),a,u,key,day,at:Date.now(),state:'sent'};
      });
      // Whisper greetings separately. No free-form message is stored in shared settings.
      for(const r of batch)r.message=await notify(r,String(note).slice(0,300));
      rows.push(...batch);
      await commit();
      return batch;
    });
  }
  function revoke(id){
    return exclusive(async(rows,commit)=>{
      const r=rows.find(r=>r.id===id);
      if(r?.state!=='sent')throw Error('Отозвать можно только нераспакованную посылку.');
      r.state='revoked';await commit();
    });
  }
  function claim(id,userId,manual=false){
    return exclusive(async(rows,commit)=>{
      const r=rows.find(r=>r.id===id);
      if(!r||(!manual&&userId!==r.u)||r.state==='revoked')throw Error('Посылка недоступна.');
      if(r.state==='done')return r;
      const actor=validate(r.a,r.u);
      const lookup=()=>actor.items.find(d=>d.flags?.santa?.delivery===id);
      let item=lookup();
      if(!item){
        if(r.state==='issuing'&&!manual)throw Error('Ведущему нужно сверить выдачу.');
        if(actor.items.get(id))throw Error('Идентификатор уже занят. Нужна сверка.');
        const doc=checkSource(await source(r.key));
        const data=doc.toObject();
        delete data._stats;delete data._key;delete data.ownership;
        data._id=r.id;data.folder=null;data.sort=0;
        data.flags??={};data.flags.santa={...data.flags.santa,delivery:r.id,source:doc.uuid};
        if('equipped' in data.system)data.system.equipped='owned';
        if(data.system.concealable)data.system.concealable.isConcealed=false;
        r.state='issuing';await commit();
        if(!lead())throw Error('Сменился активный ведущий.');
        validate(r.a,r.u);
        // Separate stacks preserve the ticket even when a character sheet is open.
        try{
          const created=await actor.createEmbeddedDocuments('Item',[data],{keepId:true,CPRsplitStack:true,createInstalled:false});
          item=lookup()||created?.find(d=>d.flags?.santa?.delivery===id);
        }catch(e){
          item=lookup();
          if(!item)throw e; // Uncertain outcome. Only the GM may explicitly retry.
        }
        if(!item)throw Error('Не удалось подтвердить выдачу. Нужна сверка.');
      }
      if(item.type==='vehicle'&&env.garage&&(!env.hasGarage||env.hasGarage(r.key))){
        r.car=await env.garage(r,actor,item);
      }
      env.saveReceipt?.(r,item);
      r.item=item.id;r.state='done';r.doneAt=Date.now();await commit();
      return r;
    });
  }
  return {send,revoke,claim};
}
export function sceneTool(controls,open){
  const tool={name:'santa',title:'S.A.N.T.A. • Подарки',icon:'fas fa-gift',button:true};
  if(Array.isArray(controls)){
    const group=controls.find(c=>c.name==='token'||c.name==='tokens');
    if(group&&!group.tools.some(t=>t.name===tool.name))group.tools.push({...tool,onClick:open});
  }else if(controls.tokens?.tools){
    const t=controls.tokens.tools;
    t.santa={...tool,order:Object.keys(t).length+1,onChange:open};
  }
}
