import * as THREE from 'three';
import './style.css';
import { signInGoogle, watchUser, firebaseReady } from './firebase';

const el=(id:string)=>document.getElementById(id)!;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x080d14);
scene.fog=new THREE.FogExp2(0x080d14,.014);
const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,220);
camera.position.set(0,9,13);
const renderer=new THREE.WebGLRenderer({canvas:el('world') as HTMLCanvasElement,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
scene.add(new THREE.HemisphereLight(0xb8d5f2,0x20232a,2));
const sun=new THREE.DirectionalLight(0xd5e2f5,2.1);sun.position.set(-30,55,20);scene.add(sun);
const mat=(c:number,r=.88)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
const basic=(c:number)=>new THREE.MeshBasicMaterial({color:c});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(110,110),mat(0x343b40));ground.rotation.x=-Math.PI/2;ground.position.y=-.16;scene.add(ground);

function box(parent:THREE.Group|THREE.Scene,g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
function human(top:number,pants:number,skin:number,coat:number,scale=1){
 const root=new THREE.Group();root.scale.setScalar(scale);
 const torso=new THREE.Group();root.add(torso);
 box(torso,new THREE.CylinderGeometry(.19,.23,.48,8),mat(top),0,1.05,0);
 box(torso,new THREE.SphereGeometry(.22,10,8),mat(coat),0,1.22,0);
 const head=box(torso,new THREE.SphereGeometry(.145,12,10),mat(skin),0,1.52,0);head.scale.set(.9,1.12,.9);
 const hair=box(torso,new THREE.SphereGeometry(.15,10,8),mat(0x17191d),0,1.62,-.012);hair.scale.set(1,.55,1);
 box(torso,new THREE.BoxGeometry(.19,.055,.025),basic(0x11151b),0,1.52,-.13);
 const arms:THREE.Group[]=[];
 for(const side of [-1,1]){
  const arm=new THREE.Group();arm.position.set(side*.25,1.28,0);torso.add(arm);arms.push(arm);
  box(arm,new THREE.CylinderGeometry(.065,.055,.39,7),mat(coat),0,-.19,0).rotation.z=side*-.12;
  box(arm,new THREE.SphereGeometry(.06,7,6),mat(skin),side*-.035,-.41,0);
 }
 const legs:THREE.Group[]=[];
 for(const side of [-1,1]){
  const leg=new THREE.Group();leg.position.set(side*.105,.83,0);root.add(leg);legs.push(leg);
  box(leg,new THREE.CylinderGeometry(.09,.075,.43,7),mat(pants),0,-.21,0);
  box(leg,new THREE.BoxGeometry(.14,.11,.28),mat(0x171b20),0,-.44,-.055);
 }
 return {root,legs,arms,torso};
}
const playerModel=human(0x273747,0x171d27,0xb98568,0x111923,1.12);
const player=playerModel.root;scene.add(player);
const hoodie=box(player,new THREE.BoxGeometry(.28,.13,.12),mat(0x252d39),0,1.34,.15);hoodie.rotation.x=-.3;
const visor=box(player,new THREE.BoxGeometry(.2,.045,.025),basic(0xff304f),0,1.55,-.135);
const lamp=new THREE.SpotLight(0x9bcfff,28,20,Math.PI/5,.55,1.5);lamp.position.set(0,2.1,.2);lamp.target.position.set(0,1,-7);player.add(lamp,lamp.target);

// Street grid, sidewalks, intersections, crossings and city blocks.
const roadMat=mat(0x171d23),sidewalkMat=mat(0x777b79),lineMat=mat(0xd7d0b7);
function groundPlane(w:number,d:number,m:THREE.Material,x:number,z:number,y=-.105){const o=new THREE.Mesh(new THREE.PlaneGeometry(w,d),m);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);scene.add(o);return o}
groundPlane(110,14,roadMat,0,0);groundPlane(14,110,roadMat,0,0);
for(const p of [-10,10]){groundPlane(110,3,sidewalkMat,0,p);groundPlane(3,110,sidewalkMat,p,0)}
for(let v=-50;v<=50;v+=4){if(Math.abs(v)<8)continue;groundPlane(1.8,.16,lineMat,v,0,-.09);groundPlane(.16,1.8,lineMat,0,v,-.09)}
// Crosswalks at the central intersection.
for(let i=-3;i<=3;i++){groundPlane(.72,5,lineMat,i*1.05,-8,-.08);groundPlane(.72,5,lineMat,i*1.05,8,-.08);groundPlane(5,.72,lineMat,-8,i*1.05,-.08);groundPlane(5,.72,lineMat,8,i*1.05,-.08)}
const buildings:THREE.Group[]=[];
const facade=[0x59616a,0x555d66,0x6c6862,0x3e4b56,0x746e66,0x49545c];
for(let bx=-40;bx<=40;bx+=20)for(let bz=-40;bz<=40;bz+=20){
 if(Math.abs(bx)<12||Math.abs(bz)<12)continue;
 const block=new THREE.Group();scene.add(block);buildings.push(block);
 // Multiple buildings per block create real streets and varied rooflines.
 for(let j=0;j<3;j++){
  const x=bx+(j%2?4:-4),z=bz+(j===2?5:-5),w=7+Math.random()*2,d=7+Math.random()*2,h=9+Math.random()*21;
  const shell=box(block,new THREE.BoxGeometry(w,h,d),mat(facade[Math.floor(Math.random()*facade.length)]),x,h/2-.1,z);
  box(block,new THREE.BoxGeometry(w+.25,.22,d+.25),mat(0x303940),x,h,z);
  // Repeated lit windows on the street-facing facades.
  const windowMat=[basic(0x8aa5b2),basic(0xd0b58a),basic(0x293d4a)][Math.floor(Math.random()*3)];
  for(let floor=1;floor<h/2.5;floor++)for(let col=0;col<3;col++){
   const wx=x-w*.32+col*w*.32,wy=floor*2.35;
   box(block,new THREE.PlaneGeometry(1.05,1.35),windowMat,wx,wy,z+d/2+.012);
   box(block,new THREE.PlaneGeometry(1.05,1.35),windowMat,x+w/2+.012,wy,z-d*.3+col*2.1).rotation.y=Math.PI/2;
  }
  // Shopfronts and awnings at street level.
  if(j===0){box(block,new THREE.BoxGeometry(w*.72,1.5,.08),basic(0x182a35),x,.9,z+d/2+.07);box(block,new THREE.BoxGeometry(w*.85,.22,.55),mat(0x9c3545),x,2,z+d/2+.25)}
 }
}
// Streetlights, trees, benches, bollards and parked cars.
for(let axis=-40;axis<=40;axis+=20)for(const side of [-1,1]){
 const x=axis===0?side*8:axis,z=axis===0?side*8:axis;
 const pole=new THREE.Group();scene.add(pole);
 box(pole,new THREE.CylinderGeometry(.07,.1,4,7),mat(0x252e36),0,2,0);
 box(pole,new THREE.BoxGeometry(.8,.09,.12),mat(0x252e36),.32,3.9,0);
 const bulb=box(pole,new THREE.SphereGeometry(.13,8,6),new THREE.MeshBasicMaterial({color:0xffd99a}),.65,3.85,0);
 pole.position.set(x,0,z);
 const light=new THREE.PointLight(0xffc77d,4,9);light.position.set(x+.65,3.7,z);scene.add(light);
}
for(let x=-38;x<=38;x+=12)for(let z=-38;z<=38;z+=12){
 if(Math.abs(x)<13||Math.abs(z)<13)continue;
 const tree=new THREE.Group();scene.add(tree);tree.position.set(x,0,z);
 box(tree,new THREE.CylinderGeometry(.16,.22,1.5,6),mat(0x514438),0,.75,0);
 box(tree,new THREE.IcosahedronGeometry(1.05,1),mat(0x294b3c),0,2,0);
}
function makeCar(color:number,x:number,z:number,rot:number){
 const g=new THREE.Group();scene.add(g);g.position.set(x,0,z);g.rotation.y=rot;
 box(g,new THREE.BoxGeometry(2, .62, 3.8),mat(color,.55),0,.65,0);
 box(g,new THREE.BoxGeometry(1.55,.58,1.75),mat(0x253b4a,.35),0,1.2,-.1);
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const wheel=box(g,new THREE.CylinderGeometry(.34,.34,.18,12),mat(0x111315),sx*1,.38,sz*1.15);wheel.rotation.z=Math.PI/2;
 }
 for(const sx of [-.65,.65])box(g,new THREE.BoxGeometry(.28,.18,.06),basic(0xffd89a),sx,.65,-1.91);
 return g;
}
makeCar(0x344c5c,-14,-4,Math.PI/2);makeCar(0x5c343b,14,5,Math.PI/2);makeCar(0x77736a,4,14,0);

// Pedestrians: distinct human models following sidewalk routes.
type Ped={model:ReturnType<typeof human>;phase:number;speed:number;route:number;origin:THREE.Vector3;};
const pedestrians:Ped[]=[];
const outfits:[number,number,number,number][]=[[0x42586a,0x202832,0xc58c6b,0x273747],[0x6c5145,0x292d35,0x8e614a,0x493b36],[0x53664d,0x252b31,0xd2a17e,0x3c5144],[0x5c5268,0x252630,0xb77d62,0x463d55],[0x8a7655,0x30333a,0x9b6d51,0x62543e]];
for(let i=0;i<18;i++){
 const outfit=outfits[i%outfits.length],model=human(...outfit,.92+Math.random()*.13);
 const horizontal=i%2===0,side=i%4<2?-1:1;
 const origin=new THREE.Vector3(horizontal?-34+Math.random()*68:side*8,0,horizontal?side*8:-34+Math.random()*68);
 model.root.position.copy(origin);scene.add(model.root);
 pedestrians.push({model,phase:Math.random()*Math.PI*2,speed:1+Math.random()*.45,route:horizontal?0:1,origin});
}

// Hackable objects are placed in the actual urban environment.
type Device={group:THREE.Group;name:string;desc:string;kind:string;pos:THREE.Vector3;hacked:boolean};
const devices:Device[]=[];
function addDevice(name:string,desc:string,kind:string,x:number,z:number){
 const g=new THREE.Group();
 box(g,kind==='camera'?new THREE.BoxGeometry(.55,.25,.25):new THREE.CylinderGeometry(.22,.3,.4,8),mat(0x303d49),0,.45,0);
 box(g,new THREE.SphereGeometry(.07,8,6),basic(0xff304f),.2,.52,-.12);
 const halo=box(g,new THREE.TorusGeometry(.48,.018,4,20),basic(0xff304f),0,.05,0);halo.rotation.x=Math.PI/2;
 g.position.set(x,0,z);scene.add(g);devices.push({group:g,name,desc,kind,pos:g.position.clone(),hacked:false});
}
addDevice('CAM-04 // CCTV','Câmera urbana. Ao assumir o feed, você amplia o campo de visão.','camera',-5,-7);
addDevice('NODE-17 // ACCESS POINT','Nó de rede público que revela conexões próximas.','node',7,4);
addDevice('VEH-09 // AUTONOMOUS','Veículo conectado com módulos de bordo simulados.','car',-13,8);
addDevice('DRN-02 // PATROL','Drone de patrulha com sensores e feed de vídeo.','drone',13,-12);
addDevice('MOB-21 // DEVICE','Celular detectado nas proximidades.','phone',3,-15);
let facing=0,active:Device|null=null,cameraHacked=false;
const keys=new Set<string>();let touchForward=0,touchSide=0;
const loginButton=document.getElementById('login') as HTMLButtonElement;
if(loginButton){loginButton.addEventListener('click',async()=>{try{const user=await signInGoogle();loginButton.textContent=user.displayName||'CONECTADO';notify('IDENTIDADE AUTENTICADA')}catch(error){notify(error instanceof Error?error.message:'Falha no login Google')}});if(!firebaseReady)loginButton.title='Configure .env.local com as credenciais do Firebase';watchUser(user=>{if(user&&loginButton)loginButton.textContent=user.displayName||'CONECTADO'})}
function notify(s:string){const t=el('toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2400)}
function selectDevice(d:Device|null){active=d;el('hint').textContent=d?'[ E ] INTERAGIR · '+d.name:''}
function openDevice(d:Device){active=d;el('device-name').textContent=d.name;el('device-desc').textContent=d.desc;el('device').classList.add('open')}
function closePanels(){el('device').classList.remove('open');el('puzzle').classList.remove('open')}
function startPuzzle(){if(!active)return;el('device').classList.remove('open');el('puzzle').classList.add('open');const values=['07','03','19','11','23','02'],root=el('sequence');root.innerHTML='';const chosen:string[]=[];(window as any).__chosen=chosen;values.forEach(v=>{const b=document.createElement('button');b.textContent=v;b.className='packet';b.onclick=()=>{if(chosen.includes(v)){chosen.splice(chosen.indexOf(v),1);b.classList.remove('chosen')}else if(chosen.length<4){chosen.push(v);b.classList.add('chosen')}el('feedback').textContent=chosen.join(' → ')||'03 → 11 → 07 → 19'};root.append(b)});el('feedback').textContent='SELECIONE: 03 → 11 → 07 → 19'}
function hack(){if(!active)return;active.hacked=true;active.group.traverse(o=>{if(o instanceof THREE.Mesh){const m=o.material;if(m instanceof THREE.MeshBasicMaterial)m.color.set(0x27e6a0)}});el('puzzle').classList.remove('open');notify('ACESSO CONCEDIDO // '+active.name);if(active.kind==='camera'){cameraHacked=true;scene.fog=new THREE.FogExp2(0x080d14,.008);lamp.distance=42;el('mission-status').textContent='CONCLUÍDO: câmera comprometida · visão expandida';el('mission-status').classList.add('done')}selectDevice(active)}
el('hack').addEventListener('click',startPuzzle);el('validate').addEventListener('click',()=>{const a=(window as any).__chosen as string[];if(a.join(',')==='03,11,07,19')hack();else{el('feedback').textContent='ACESSO NEGADO · SEQUÊNCIA INCORRETA';notify('FALHA DE AUTENTICAÇÃO')}});
el('close-device').addEventListener('click',closePanels);el('close-puzzle').addEventListener('click',closePanels);
function scan(){const nearest=devices.filter(d=>d.pos.distanceTo(player.position)<15).sort((a,b)=>a.pos.distanceTo(player.position)-b.pos.distanceTo(player.position))[0];if(nearest){selectDevice(nearest);notify('SINAL DETECTADO: '+nearest.name)}else notify('NENHUM SINAL NO ALCANCE')}
el('scan').addEventListener('click',scan);
addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key.toLowerCase()==='e'&&active)openDevice(active);if(e.key.toLowerCase()==='r')scan();if(e.key==='Escape')closePanels()});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>{const k=b.dataset.key!;const update=(on:boolean)=>{if(k==='w')touchForward=on?1:0;if(k==='s')touchForward=on?-1:0;if(k==='a')touchSide=on?-1:0;if(k==='d')touchSide=on?1:0};b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);update(true)});b.addEventListener('pointerup',()=>update(false));b.addEventListener('pointercancel',()=>update(false))});
let dragging=false,lastX=0;renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){dragging=true;lastX=e.clientX}});addEventListener('pointerup',()=>dragging=false);renderer.domElement.addEventListener('pointermove',e=>{if(dragging){facing-=(e.clientX-lastX)*.006;lastX=e.clientX;player.rotation.y=facing}});
let last=performance.now();
function loop(now:number){requestAnimationFrame(loop);const dt=Math.min((now-last)/1000,.05);last=now;
 const f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))+touchForward,s=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'))+touchSide;
 const v=new THREE.Vector3(s,0,-f);if(v.lengthSq()){v.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),facing);player.position.addScaledVector(v,dt*5);facing=Math.atan2(-v.x,-v.z);player.rotation.y=facing;const stride=now*.012;playerModel.legs[0].rotation.x=Math.sin(stride)*.65;playerModel.legs[1].rotation.x=-Math.sin(stride)*.65;playerModel.arms[0].rotation.x=-Math.sin(stride)*.45;playerModel.arms[1].rotation.x=Math.sin(stride)*.45}else{playerModel.legs.forEach(l=>l.rotation.x=THREE.MathUtils.damp(l.rotation.x,0,8,dt));playerModel.arms.forEach(a=>a.rotation.x=THREE.MathUtils.damp(a.rotation.x,0,8,dt))}
 player.position.x=THREE.MathUtils.clamp(player.position.x,-48,48);player.position.z=THREE.MathUtils.clamp(player.position.z,-48,48);
 pedestrians.forEach(p=>{const t=now*.001*p.speed+p.phase,dist=Math.sin(t)*22;p.model.root.position.copy(p.origin);if(p.route===0){p.model.root.position.x+=dist;p.model.root.rotation.y=dist>=0?Math.PI/2:-Math.PI/2}else{p.model.root.position.z+=dist;p.model.root.rotation.y=dist>=0?0:Math.PI};const swing=Math.sin(t*3)*.38;p.model.legs[0].rotation.x=swing;p.model.legs[1].rotation.x=-swing;p.model.arms[0].rotation.x=-swing*.6;p.model.arms[1].rotation.x=swing*.6});
 const target=new THREE.Vector3(player.position.x+Math.sin(facing)*8,7.2,player.position.z+Math.cos(facing)*9);camera.position.lerp(target,1-Math.exp(-dt*3.5));camera.lookAt(player.position.x,.8,player.position.z);
 const near=devices.filter(d=>d.pos.distanceTo(player.position)<3.4).sort((a,b)=>a.pos.distanceTo(player.position)-b.pos.distanceTo(player.position))[0]||null;if(near!==active)selectDevice(near);
 devices.forEach(d=>d.group.rotation.y+=dt*.2);renderer.render(scene,camera)}
requestAnimationFrame(loop);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))});
notify('BEM-VINDO À CIDADE.');