import {bind,damage,track,dv} from '../actions.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const doc=k=>Object.assign(JSON.parse(fs.readFileSync('items/'+k+'.json')),{actor:{},bulletConsumption:r=>r.n});
let h=doc('hammer');for(const n of [8,9,10]){const r={formula:'4d6'};damage(r,h,{system:{stats:{body:{value:n}}}});assert.equal(r.formula,n<9?'4d6':'5d6')}
const g=doc('etack');bind(g);bind(g);g.flags.santa.burst=true;g._source={system:{magazine:{value:3}}};g.system.magazine.value=3;
assert.equal(g.bulletConsumption({n:1}),3);
const change={system:{magazine:{value:0}}};track(g,change);assert.equal(change['flags.santa.burst'],false);assert.equal(change['flags.santa.lastBurst'],true);
g.flags.santa.lastBurst=true;const roll={formula:'2d6',rollCardExtraArgs:{}};damage(roll,g);assert.equal(roll.formula,'3d6');assert.equal(roll.rollCardExtraArgs.ablationValue,2);
g.system.magazine.value=2;assert.equal(g.bulletConsumption({n:1}),1);
const o=doc('ocelot');bind(o);class CPRAutofireRoll{n=10}
assert.equal(o.bulletConsumption(new CPRAutofireRoll()),4);assert.equal(o.bulletConsumption({n:10}),10);assert.equal(o.bulletConsumption({n:1}),1);
assert.deepEqual([-1,0,6,7,12,13,25,26,50,51,101,201,400,401].map(dv),[null,14,14,13,13,14,14,20,20,25,28,30,30,null]);
console.log('Rule tests OK');
