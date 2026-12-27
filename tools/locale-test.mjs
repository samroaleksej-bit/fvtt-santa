import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadLanguages,tr,language,localizeEntry,localizeDocument} from '../i18n.mjs';
import {fleet,vehicle} from './vehicles.mjs';
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const ru=JSON.parse(read('lang/ru.json')).SANTA,en=JSON.parse(read('lang/en.json')).SANTA;
assert.deepEqual(Object.keys(en).sort(),Object.keys(ru).sort());
assert.deepEqual(Object.keys(en.notes).sort(),Object.keys(ru.notes).sort());
assert.doesNotMatch(JSON.stringify(en),/[а-яё]/i);
for(const s of Object.keys(en)){
 if(s==='notes')continue;
 const params=v=>v.match(/\{\w+\}/g)?.sort();
 assert.deepEqual(params(en[s]),params(ru[s]),s);
}
for(const file of fs.readdirSync('.').filter(f=>f.endsWith('.mjs'))){
 for(const [,key] of read(file).matchAll(/\btr\('([^']+)'/g))assert(Object.hasOwn(en,key),file+' '+key);
}
const entries=JSON.parse(read('catalog.json'));
assert.equal(entries.length,96);
const docs=fs.readdirSync('items').map(f=>JSON.parse(read('items/'+f)));
assert.equal(docs.length,55);
const cars=fleet.map(x=>vehicle(x,null,{}));
globalThis.game={i18n:{lang:'ru',translations:{SANTA:ru}}};
await loadLanguages(read);
for(const lang of ['ru','en','fr','ru-RU','en-US','ru']){
 game.i18n.lang=lang;
 const russian=lang.startsWith('ru');
 assert.equal(language(),russian?'ru':'en');
 assert.equal(tr('volume'),(russian?ru:en).volume);
 assert(tr('address',{name:'$& {name}'}).includes('$& {name}'));
 for(const x of entries){
  const row=localizeEntry({...x,car:fleet.find(v=>v.entry===x.key)});
  assert(row.note);
  if(!russian)assert.doesNotMatch([row.name,row.stat,row.note].join(' '),/[а-яё]/i);
 }
 for(const d of docs){
  localizeDocument(d);
  const expected=(russian?ru:en).notes[d.flags.santa.key];
  assert(expected&&d.system.description.value.startsWith('<p>'+expected+'</p>'),d.name);
  const custom=structuredClone(d);custom.system.description.value='<p>Авторский текст</p>';
  localizeDocument(custom);assert.equal(custom.system.description.value,'<p>Авторский текст</p>');
 }
 for(const car of cars){
  localizeDocument(car);
  assert(car.system.information.notes.includes((russian?ru:en).hp));
  if(car.items.length)assert.equal(car.items[0].name,(russian?ru:en).chassis);
 }
}
console.log('Languages, fallback, placeholders, 96 catalog entries, 55 items, 13 vehicles and custom text OK');
