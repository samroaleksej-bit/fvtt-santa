import {fleet,folders,vehicle} from './vehicles.mjs';
import {compilePack,extractPack} from '@foundryvtt/foundryvtt-cli';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const write=(f,x)=>fs.writeFileSync(f,JSON.stringify(x,null,2));
fs.mkdirSync('.work',{recursive:true});
const root=fs.mkdtempSync('.work/release-');
for(const [gen,core,sys] of [[12,'12.343','v0.92.4'],[13,'13.351','v0.93.2'],[14,'14.369','v0.1.3']]){
 const base=root+'/'+gen,dir=base+'/santa';
 fs.mkdirSync(dir+'/packs',{recursive:true});
 fs.mkdirSync(base+'/src');fs.mkdirSync(dir+'/items');
 const meta=read('module.json');
 meta.compatibility={minimum:String(gen),verified:core,maximum:String(gen)};
 meta.manifest=meta.url+'/releases/latest/download/module-v'+gen+'.json';
 meta.download=meta.url+'/releases/download/v'+meta.version+'/santa-v'+gen+'-'+meta.version+'.zip';
 write('module-v'+gen+'.json',meta);
 write(dir+'/module.json',meta);
 for(const f of ['lang','i18n.mjs','compendiums.mjs','armor.mjs','gift.mjs','vendor','sounds','icons','tokens','ui.css','screen.mjs','unbox.mjs','santa.mjs','delivery.mjs','actions.mjs','catalog.json','README.md'])fs.cpSync(f,dir+'/'+f,{recursive:true});
 const catalog=read('catalog.json');
 for(const v of fleet){
  const x=catalog.find(x=>x.key===v.entry);
  x.car=v;x.stat=v.hp+' SDP · '+v.seats+' мест · '+v.move+' MOVE';
 }
 write(dir+'/catalog.json',catalog);
 fs.mkdirSync(base+'/actors');
 const itemFolders=folders('Item',base+'/src',write),garage=folders('Actor',base+'/actors',write);
 for(const v of fleet)write(base+'/actors/'+v.key+'.json',vehicle(v,garage[v.family],{coreVersion:core,systemVersion:sys,systemId:'cyberpunk-red-core'}));
 await compilePack(base+'/actors',dir+'/packs/fleet');
 for(const f of fs.readdirSync('items')){
  const x=read('items/'+f);
  x._stats.coreVersion=core;x._stats.systemVersion=sys;
  if(gen<14)for(const e of x.effects){
   e.changes=e.system.changes.map(c=>({key:c.key,mode:2,priority:null,value:String(c.value)}));
   e.system={};e.duration={};delete e.start;delete e.showIcon;
  }
  write(dir+'/items/'+f,x);
  x.folder=itemFolders[x.type];x._key='!items!'+x._id;
  for(const e of x.effects)e._key='!items.effects!'+x._id+'.'+e._id;
  write(base+'/src/'+f,x);
 }
 await compilePack(base+'/src',dir+'/packs/gifts');
 const zip='santa-v'+gen+'-'+meta.version+'.zip';
 execFileSync('python',['-c',`import sys,zipfile,pathlib
src=pathlib.Path(sys.argv[1])
with zipfile.ZipFile(sys.argv[2],'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
 for f in src.rglob('*'):
  if f.is_file() and f.name not in ['LOCK','LOG','LOG.old']:z.write(f,f.relative_to(src.parent).as_posix())
with zipfile.ZipFile(sys.argv[2]) as z:
 assert z.testzip() is None
 z.extractall(src.parent/'check')`,dir,zip]);
 const test=base+'/check/santa';
 assert.deepEqual(read(test+'/module.json'),meta);
 for(const lang of meta.languages)assert.deepEqual(read(test+'/'+lang.path),read(lang.path));
 for(const f of meta.esmodules)assert(fs.existsSync(test+'/'+f));
 await extractPack(test+'/packs/gifts',base+'/read',{documentType:'Item'});
 const docs=fs.readdirSync(base+'/read').map(f=>read(base+'/read/'+f)).filter(x=>x._key.startsWith('!items!'));
 await extractPack(test+'/packs/fleet',base+'/checkcars',{documentType:'Actor'});
 const actors=fs.readdirSync(base+'/checkcars').map(f=>read(base+'/checkcars/'+f)).filter(x=>x.type==='mook');
 assert.equal(actors.length,13);
 for(const a of actors){
   const v=fleet.find(v=>v.id===a._id);assert(v&&a.folder&&v.hp===a.system.derivedStats.hp.max);
   assert.equal(a.items.length,v.sp?1:0);
   if(v.sp){assert.equal(a.items[0].system.bodyLocation.sp,v.sp);assert.equal(a.items[0].system.equipped,'equipped')}
   assert.equal(fs.readdirSync(test+'/tokens/'+v.key).length,3);
 }
 assert(docs.every(d=>d.folder));
 assert.equal(docs.length,55);
 const list=read(test+'/catalog.json');
 assert.equal(list.length,96);
 for(const d of docs){
  const x=read(test+'/items/'+d.flags.santa.key+'.json');assert.deepEqual(d.system,x.system);
  assert.equal(d._stats.coreVersion,core);assert.equal(d.effects.length,x.effects.length);
  assert(fs.existsSync(test+'/'+d.img.slice('modules/santa/'.length)));
  assert(list.some(item=>item.uuid==='Compendium.santa.gifts.Item.'+d._id));
  for(const e of d.effects)assert.equal((gen<14?e.changes:e.system.changes)[0].key,'bonuses.contortionist');
 }
 console.log(zip,docs.length,'items, icons, effect, UUIDs OK');
}
