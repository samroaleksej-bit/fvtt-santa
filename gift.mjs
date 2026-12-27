import * as T from './vendor/three.module.min.js';

// One scene follows the current parcel through Foundry document updates.
export function createParcel(){
 const canvas=document.createElement('canvas');
 canvas.className='parcel';canvas.setAttribute('aria-label','Подарок S.A.N.T.A.');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.1,40);
 cam.position.set(0,2.95,6.65);cam.lookAt(0,.23,0);
 const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
 };
 const base=group(scene),hinge=group(base,0,.58,-.91),lid=group(hinge,0,0,.91);
 const enamel=(color,shininess=38,specular=0x4b5961)=>new T.MeshPhongMaterial({color,shininess,specular});
 const graphite=enamel(0x192732),edge=enamel(0x334553),steel=enamel(0x10161e,26),black=enamel(0x070d14,40,0x0f161f);
 const yellow=enamel(0xffe300,52,0xfff884),rim=enamel(0xfff93d,60,0xfffecf);
 const hazard=enamel(0xffdf00,40,0xffff83);
 const glow=new T.MeshBasicMaterial({color:0x24f8ff}),inside=new T.MeshBasicMaterial({color:0xa8ffff});
 const shapes=new Map();
 function box(g,x,y,z,w,h,d,m,b=.018){
  const key=[w,h,d,b].join();
  if(!shapes.has(key)){
   if(!b)shapes.set(key,new T.BoxGeometry(w,h,d));
   else{
    const a=w/2-b,c=h/2-b;
    const path=new T.Shape();path.moveTo(-a,-c);path.lineTo(a,-c);path.lineTo(a,c);path.lineTo(-a,c);path.closePath();
    const geo=new T.ExtrudeGeometry(path,{depth:d-2*b,bevelEnabled:true,bevelSegments:3,bevelSize:b,bevelThickness:b});
    geo.center();shapes.set(key,geo);
   }
  }
  const o=new T.Mesh(shapes.get(key),m);o.position.set(x,y,z);g.add(o);return o;
 }
 // Hollow graphite case, liners and protective foot plates.
 box(base,0,-.75,0,2.62,.18,1.96,steel,.055);
 box(base,0,-.63,0,2.55,.14,1.90,hazard);
 const locks=[];
 for(const s of [-1,1]){
  box(base,0,-.04,.903*s,2.50,1.15,.13,graphite,.04);
  box(base,1.23*s,-.04,0,.14,1.15,1.88,graphite,.04);
  box(base,0,.515,.897*s,2.52,.09,.14,steel);
  box(base,1.22*s,.515,0,.15,.09,1.75,steel);
  box(base,1.31*s,-.05,0,.036,1.12,1.47,edge,.012);
  for(let n=0;n<5;n++)box(base,1.337*s,-.29+n*.125,0,.04,.06,1.24,graphite,.012);
  for(const f of [-1,1]){
   box(base,1.18*s,-.53,.9*f,.31,.48,.23,steel,.033);
   box(base,1.21*s,-.75,.85*f,.33,.24,.39,black,.034);
   box(base,1.19*s,.33,.91*f,.29,.37,.19,steel,.033);
   box(base,1.19*s,.32,1.01*f,.075,.075,.03,glow,.012);
   box(lid,1.19*s,.22,.91*f,.31,.32,.25,steel,.035);
   box(lid,1.19*s,.388,.91*f,.29,.04,.21,black,.013);
  }
  box(base,1.36*s,-.06,0,.046,1.24,.32,yellow,.014);
  box(base,0,-.06,.982*s,.37,1.23,.042,yellow,.012);
  for(const n of [-1,1])box(base,.15*n,-.06,1.008*s,.012,1.21,.009,rim,0);
  const clasp=group(base,.768*s,.49,1.003);locks.push(clasp);
  box(clasp,0,-.02,0,.32,.47,.105,black);
  box(clasp,0,0,.061,.228,.32,.06,steel);
  box(clasp,0,.02,.099,.16,.04,.022,glow,0);
  box(clasp,0,-.12,.102,.235,.053,.045,rim,.009);
 }
 for(const side of [-1,1]){
  box(base,0,.437,side*.978,1.96,.03,.016,glow,0);
  box(base,1.342*side,.397,0,.024,.036,1.45,glow,0);
 }
 box(base,0,.385,0,2.39,.045,1.74,inside,0);
 box(lid,0,.035,0,2.64,.094,1.98,black,.028);
 box(lid,0,.213,0,2.66,.309,2,hazard,.055);
 box(lid,0,.388,0,2.37,.055,1.75,graphite,.017);
 box(lid,0,.241,0,.39,.417,2.04,yellow,.018);
 box(lid,0,.24,0,2.72,.43,.32,yellow,.018);
 for(const n of [-1,1]){
  box(lid,.15*n,.452,0,.017,.012,1.99,rim,0);
  box(lid,0,.462,.123*n,2.68,.012,.016,rim,0);
 }
 // Curved, double-sided satin ribbon, with yellow selvage on both edges.
 yellow.side=T.DoubleSide;
 for(const s of [-1,1]){
  const curve=new T.CatmullRomCurve3([[0,.51,0],[.34,.84,-.06],[.73,.93,-.04],[.91,.74,0],[.78,.54,.03],[.45,.51,.06],[0,.55,0]].map(([x,y,z])=>new T.Vector3(s*x,y,z*s)));
  const points=curve.getPoints(48),v=[],idx=[];
  for(const [i,p] of points.entries()){
   for(const t of [-1,1])v.push(p.x,p.y+.036*t*s,p.z+.15*t);
   const j=i*2;if(i)idx.push(j-2,j-1,j,j,j-1,j+1);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();lid.add(new T.Mesh(geo,yellow));
  for(const t of [-1,1]){
   const line=new T.CatmullRomCurve3(points.map(p=>p.clone().add(new T.Vector3(0,.036*t*s,.15*t))));
   lid.add(new T.Mesh(new T.TubeGeometry(line,48,.011,5,false),rim));
  }
 }
 box(lid,0,.595,0,.39,.28,.41,yellow,.09);
 const label=document.createElement('canvas');label.width=512;label.height=169;
 const ctx=label.getContext('2d');ctx.fillStyle='#e3f8fc';ctx.fillRect(0,0,512,169);
 ctx.fillStyle='#0b1318';ctx.font='italic 900 80px Arial';ctx.fillText('S.A.N.T.A.',18,83);
 for(let i=20;i<490;i+=7)ctx.fillRect(i,103,1+i%5,44);
 const decal=new T.CanvasTexture(label);decal.colorSpace=T.SRGBColorSpace;
 const tag=new T.Mesh(new T.PlaneGeometry(.765,.26),new T.MeshBasicMaterial({map:decal}));tag.position.set(-.62,-.26,.979);base.add(tag);
 for(let i=0;i<5;i++)box(base,.36+i*.13,-.275,.98,.074,.20,.012,rim,0).rotation.z=-.4;
 scene.add(new T.HemisphereLight(0xedf7ff,0x5081b4,1.25));
 function light(x,y,z,color,k){const l=new T.DirectionalLight(color,k);l.position.set(x,y,z);scene.add(l)}
 light(4,6,3,0xfff9dc,2.1);light(-4,3,-5,0x22e9ff,3.8);light(-5,2,3,0xa6d9ff,1.1);
 const flash=new T.PointLight(0x2deaff,0,5);flash.position.y=1;scene.add(flash);
 let raf,mode,staticFrame,then=performance.now(),change=then,yaw=0,target=0,last=0;
 const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 function frame(now){
  if(!staticFrame&&now-last<26){raf=requestAnimationFrame(frame);return}
  last=now;const age=staticFrame?0:(now-then)/1000,t=staticFrame?3:(now-change)/1000;
  const open=mode==='opened'?ease(t/.78):0,unlock=mode==='opened'?1:mode==='wait'?ease(t/.28):0;
  yaw+=(target-yaw)*.12;
  base.rotation.y=(-.52+.105*Math.sin(age*1.25)+yaw)*(1-open)+.17*open;
  base.position.y=.055*Math.sin(age*2.2)*(1-open)-1.055*open;
  base.scale.setScalar(1.075-.475*open);
  hinge.rotation.x=-2.64*open;hinge.position.y=.58+.043*unlock+.28*Math.sin(open*Math.PI);
  locks.forEach(o=>o.rotation.x=unlock*-1.35);
  flash.intensity=7*Math.sin(Math.PI*open)+open*1.6;
  renderer.render(scene,cam);
  if(!staticFrame&&(mode!=='opened'||t<1))raf=requestAnimationFrame(frame);
 }
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas;if(!w||!h)return;
  renderer.setSize(w,h,false);cam.aspect=w/h;cam.zoom=Math.min(1,cam.aspect/1.02);cam.updateProjectionMatrix();
  cancelAnimationFrame(raf);last=0;frame(performance.now());
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 canvas.onpointermove=e=>{if(!staticFrame)target=(e.offsetX/canvas.clientWidth-.5)*1.5};
 canvas.onpointerleave=()=>target=0;
 return {mount(el,next,still){
  el.append(canvas);if(next!==mode){mode=next;change=performance.now()}staticFrame=still;resize();
 },destroy(){
  cancelAnimationFrame(raf);observer.disconnect();
  const assets=new Set([decal]);scene.traverse(o=>{if(o.isMesh){assets.add(o.geometry);assets.add(o.material)}});
  assets.forEach(o=>o.dispose());renderer.dispose();renderer.forceContextLoss();canvas.remove();
 }};
}
