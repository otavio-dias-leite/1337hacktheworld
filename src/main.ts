import * as THREE from 'three';
import './style.css';
import { signInGoogle, watchUser, firebaseReady } from './firebase';

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('world') as HTMLCanvasElement;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91a9a0);
scene.fog = new THREE.Fog(0x91a9a0, 38, 82);

const VIEW_W = 480, VIEW_H = 270; // fixed 16:9 internal framebuffer; CSS uses nearest-neighbour scaling
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);\nrenderer.shadowMap.enabled=false;\nrenderer.setScissorTest(false);
renderer.setSize(VIEW_W, VIEW_H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const camera = new THREE.OrthographicCamera(-13, 13, 7.3125, -7.3125, .1, 120);
camera.position.set(20, 23, 20);
camera.lookAt(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xfff1d7, 0x53634c, 1.65));
const sun = new THREE.DirectionalLight(0xffe0ac, 1.8);
sun.position.set(-15, 28, 12);
scene.add(sun);

// Pixel-art material pipeline: deliberately tiny hand-built palettes, nearest filtering and no mipmaps.
const pixelTextureCache=new Map<number,THREE.CanvasTexture>();
function pixelTexture(base:number,seed:number){
  const cached=pixelTextureCache.get(base);if(cached)return cached;
  const size=32,canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d',{alpha:false})!;
  const r=(base>>16)&255,g=(base>>8)&255,b=base&255;
  const hash=(x:number,y:number)=>{const n=Math.sin((x+seed*13)*127.1+(y+seed*7)*311.7)*43758.5453;return n-Math.floor(n)};
  for(let y=0;y<size;y+=2)for(let x=0;x<size;x+=2){
    const v=hash(x,y),shade=v>.82?1.18:v<.18?.72:.92;
    ctx.fillStyle='rgb('+Math.min(255,Math.round(r*shade))+','+Math.min(255,Math.round(g*shade))+','+Math.min(255,Math.round(b*shade))+')';
    ctx.fillRect(x,y,2,2);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.magFilter=THREE.NearestFilter;texture.minFilter=THREE.NearestFilter;
  texture.generateMipmaps=false;texture.colorSpace=THREE.SRGBColorSpace;
  pixelTextureCache.set(base,texture);return texture;
}
let materialSeed=1;
const mat = (color: number, roughness = 1) => new THREE.MeshStandardMaterial({ color:0xffffff, map:pixelTexture(color,materialSeed++), roughness, flatShading:true });
const flat = (color: number) => new THREE.MeshBasicMaterial({ color });
const grassMat = mat(0x637e45), pathMat = mat(0x8d8064), stoneMat = mat(0xaaa18a);
const woodMat = mat(0x67452f), roofMat = mat(0x79452f), creamMat = mat(0xd7c29a);
const exterior = new THREE.Group(); scene.add(exterior);
const interiorRoot = new THREE.Group(); scene.add(interiorRoot); interiorRoot.visible = false;
const staticColliders: THREE.Box3[] = [];
const houseTriggers: { x:number; z:number; group:THREE.Group; interior:THREE.Group; name:string }[] = [];
let insideHouse: typeof houseTriggers[number] | null = null;

function addBox(parent: THREE.Object3D, w:number, h:number, d:number, material:THREE.Material, x:number, y:number, z:number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
  mesh.position.set(x,y,z); parent.add(mesh); return mesh;
}
function collider(x:number,z:number,w:number,d:number) {
  staticColliders.push(new THREE.Box3(new THREE.Vector3(x-w/2,0,z-d/2),new THREE.Vector3(x+w/2,2.8,z+d/2)));
}
function ground(parent:THREE.Group,w:number,d:number,material:THREE.Material,x:number,z:number,y=-.12) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w,d),material); m.rotation.x=-Math.PI/2; m.position.set(x,y,z); parent.add(m); return m;
}
ground(exterior,90,90,grassMat,0,0,-.22);
ground(exterior,7,90,pathMat,0,0,-.17);
ground(exterior,90,7,pathMat,0,0,-.16);
ground(exterior,7,34,stoneMat,0,0,-.12);
ground(exterior,34,7,stoneMat,0,0,-.11);
for(let i=-12;i<=12;i++){
  if(i%2===0) continue;
  ground(exterior,.28,.28,flat(0xc4b99b),i*.72,0,-.095);
  ground(exterior,.28,.28,flat(0xc4b99b),0,i*.72,-.09);
}

// Character proportions and every interactive object use the same world scale.
function makePerson(shirt:number, trousers:number, skin:number, hair:number, scale=1) {
  const root = new THREE.Group(); root.scale.setScalar(scale);
  const body = new THREE.Group(); root.add(body);
  addBox(body,.38,.48,.24,mat(shirt),0,1.02,0);
  addBox(body,.31,.15,.25,mat(shirt),0,1.30,0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.25,.28,.24),mat(skin)); head.position.set(0,1.55,0); body.add(head);
  addBox(body,.27,.11,.26,mat(hair),0,1.70,-.015);
  addBox(body,.07,.035,.018,flat(0x292b32),0,1.55,-.13);
  const legs:THREE.Group[]=[];
  for(const side of [-1,1]){
    const leg=new THREE.Group(); leg.position.set(side*.105,.79,0); root.add(leg); legs.push(leg);
    addBox(leg,.14,.42,.16,mat(trousers),0,-.2,0);
    addBox(leg,.16,.10,.22,mat(0x302c2b),0,-.44,-.035);
  }
  const arms:THREE.Group[]=[];
  for(const side of [-1,1]){
    const arm=new THREE.Group(); arm.position.set(side*.25,1.22,0); body.add(arm); arms.push(arm);
    addBox(arm,.12,.38,.14,mat(shirt),0,-.17,0);
    addBox(arm,.12,.11,.13,mat(skin),0,-.39,0);
  }
  return {root,legs,arms};
}
const playerModel=makePerson(0x354b61,0x242c35,0xc48e6a,0x30221e,1.05);
const player=playerModel.root; scene.add(player);
player.position.set(0,0,2.5);
addBox(player,.31,.10,.22,flat(0x9d293b),0,1.37,.01);

function makeHouse(x:number,z:number,index:number){
  const g=new THREE.Group(); exterior.add(g); g.position.set(x,0,z);
  const wall=mat(index%2?0xd2bd91:0xc6b18a), trim=mat(0x553b2c), roof=mat(index%2?0x70412f:0x51483b);
  // Back and side walls; front is split to leave a real doorway.
  addBox(g,5.2,2.8,.22,wall,0,1.4,-2.0);
  addBox(g,.22,2.8,4.0,wall,-2.5,1.4,0);
  addBox(g,.22,2.8,4.0,wall,2.5,1.4,0);
  addBox(g,1.85,2.8,.22,wall,-1.675,1.4,2.0);
  addBox(g,1.85,2.8,.22,wall,1.675,1.4,2.0);
  // Gabled roof as two clean sloped planes.
  const left=addBox(g,2.95,.22,4.6,roof,-1.35,3.02,0); left.rotation.z=-.47;
  const right=addBox(g,2.95,.22,4.6,roof,1.35,3.02,0); right.rotation.z=.47;
  addBox(g,5.25,.16,.18,trim,0,1.0,2.14);
  addBox(g,.82,1.85,.12,trim,0,.94,2.17);
  addBox(g,.12,1.7,.04,mat(0xc69a4b),.29,.94,2.24);
  // Windows and flower boxes.
  for(const sx of [-1,1]){
    addBox(g,.66,.7,.06,mat(0x42616a),sx*1.45,1.75,2.13);
    addBox(g,.76,.10,.18,trim,sx*1.45,1.36,2.18);
    addBox(g,.07,.72,.08,creamMat,sx*1.45,1.75,2.18);
  }
  addBox(g,5.0,.18,.18,trim,0,2.8,2.0);
  // Interior is an independent room; every house gets a usable one.
  const room=new THREE.Group(); interiorRoot.add(room);
  ground(room,9,9,mat(0x806b51),0,0,-.16);
  addBox(room,9,.25,.22,wall,0,1.4,-4.5);
  addBox(room,.22,2.8,9,wall,-4.5,1.4,0);
  addBox(room,.22,2.8,9,wall,4.5,1.4,0);
  addBox(room,9,2.8,.22,wall,0,1.4,4.5);
  // Open ceiling keeps the interior readable from the isometric camera.
  addBox(room,2.2,.75,1.0,woodMat,-1.5,.38,-1.1);
  addBox(room,1.0,1.1,.65,trim,2.4,.55,-2.2);
  addBox(room,.8,.08,.8,mat(0xb68b55),-2.5,.08,2.4);
  addBox(room,.5,.75,.5,mat(0x9c754a),2.8,.38,2.5);
  addBox(room,1.0,.08,.2,flat(0x9b2f3d),0,2.35,-4.34);
  room.visible=false;
  houseTriggers.push({x,z,group:g,interior:room,name:['CASA DA VILA','OFICINA','RESIDÊNCIA','LOJA','CASA DO GUARDA'][index%5]});
  // Exterior collision leaves a doorway opening in the front wall.
  const cx=x,cz=z;
  collider(cx,cz-2.0,5.2,.22); collider(cx-2.5,cz, .22,4);
  collider(cx+2.5,cz,.22,4);
  collider(cx-1.675,cz+2,1.85,.22); collider(cx+1.675,cz+2,1.85,.22);
  collider(cx,cz-2.1,5.2,.18); // rear wall thickness
  return g;
}
const houseSpots=[[-12,-12],[0,-17],[12,-12],[-17,0],[17,0],[-12,14],[0,18],[13,14]];
houseSpots.forEach(([x,z],i)=>makeHouse(x,z,i));

// Small coherent village props.
function tree(x:number,z:number){
  const group=new THREE.Group(); exterior.add(group); group.position.set(x,0,z);
  addBox(group,.28,1.15,.28,mat(0x60452f),0,.57,0);
  const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.9,0),mat(0x3e6942)); crown.position.y=1.55; group.add(crown);
  const crown2=new THREE.Mesh(new THREE.IcosahedronGeometry(.55,0),mat(0x5a8048)); crown2.position.set(.35,1.9,.1); group.add(crown2);
  collider(x,z,.8,.8);
}
[[-22,-20],[22,-19],[-23,18],[22,21],[-8,24],[8,-25]].forEach(([x,z])=>tree(x,z));
for(let i=0;i<12;i++){
  const x=(i%4-1.5)*1.6, z=(Math.floor(i/4)-1)*1.5;
  const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.28,0),stoneMat); rock.position.set(x,.12,z); exterior.add(rock);
}
for(let i=0;i<4;i++){
  const bench=new THREE.Group(); exterior.add(bench); bench.position.set(-5+i*3,0,5);
  addBox(bench,1.4,.12,.38,woodMat,0,.55,0);
  addBox(bench,1.4,.12,.38,woodMat,0,.82,-.12);
  for(const x of [-.55,.55])addBox(bench,.12,.55,.12,trim,x,.28,0);
}

type Device={name:string;desc:string;kind:string;mesh:THREE.Group;hacked:boolean};
const devices:Device[]=[];
function addDevice(name:string,desc:string,x:number,z:number){
 const g=new THREE.Group(); exterior.add(g); g.position.set(x,0,z);
 addBox(g,.38,.35,.3,mat(0x35424b),0,.35,0);
 addBox(g,.16,.12,.04,flat(0xff4964),0,.39,.18);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.42,.035,4,12),flat(0xff4964)); ring.rotation.x=Math.PI/2; ring.position.y=.08; g.add(ring);
 devices.push({name,desc,kind:'node',mesh:g,hacked:false});
}
addDevice('CAM-04 // CCTV','Câmera de segurança da vila. O feed revela uma área maior.',-5,-4);
addDevice('NODE-17 // ACCESS POINT','Ponto de acesso da rede local.',5,4);
addDevice('TERM-03 // MERCHANT','Terminal de pagamento da loja.',13,2);

const npcModels:ReturnType<typeof makePerson>[]=[];
for(let i=0;i<7;i++){
 const npc=makePerson([0x9a6047,0x526b55,0x52627a,0x8b794d][i%4],[0x34333b,0x4a4037,0x293642][i%3],[0xc28a68,0x8f624b,0xd3a47e][i%3],0x382a25,.94);
 npc.root.position.set(-8+i*2.7,0,i%2?7:-7); exterior.add(npc.root); npcModels.push(npc);
}

let facing=0,activeDevice:Device|null=null;
const keys=new Set<string>();
let touchForward=0,touchSide=0;
let lastMove=0;
function notify(message:string){const toast=$('toast');toast.textContent=message;toast.classList.add('show');window.setTimeout(()=>toast.classList.remove('show'),2100)}
function setHint(message:string){$('hint').textContent=message}
function openHouse(house:typeof houseTriggers[number]){
 insideHouse=house; exterior.visible=false; interiorRoot.visible=true;
 houseTriggers.forEach(h=>h.interior.visible=h===house);
 player.position.set(0,0,3.1); player.rotation.y=Math.PI;
 setHint('E · SAIR DA CASA'); notify('ENTROU: '+house.name);
}
function exitHouse(){if(!insideHouse)return;const house=insideHouse;insideHouse=null;interiorRoot.visible=false;exterior.visible=true;player.position.set(house.x,0,house.z+3.3);setHint('');notify('VOCÊ SAIU DO INTERIOR')}
function currentColliders(){
 if(insideHouse){
  return [
   new THREE.Box3(new THREE.Vector3(-4.5,0,-4.5),new THREE.Vector3(4.5,2.8,-4.3)),
   new THREE.Box3(new THREE.Vector3(-4.5,0,-4.5),new THREE.Vector3(-4.3,2.8,4.5)),
   new THREE.Box3(new THREE.Vector3(4.3,0,-4.5),new THREE.Vector3(4.5,2.8,4.5)),
   new THREE.Box3(new THREE.Vector3(-4.5,0,4.3),new THREE.Vector3(4.5,2.8,4.5))
  ];
 }
 return staticColliders;
}
function blocked(x:number,z:number){
 const radius=.24;
 return currentColliders().some(b=>x+radius>b.min.x&&x-radius<b.max.x&&z+radius>b.min.z&&z-radius<b.max.z);
}
function movePlayer(dx:number,dz:number){
 const nx=player.position.x+dx,nz=player.position.z+dz;
 // Axis-separated resolution prevents corner snagging and tunnelling at normal walk speeds.
 if(!blocked(nx,player.position.z))player.position.x=nx;
 if(!blocked(player.position.x,nz))player.position.z=nz;
 if(!insideHouse){player.position.x=THREE.MathUtils.clamp(player.position.x,-42,42);player.position.z=THREE.MathUtils.clamp(player.position.z,-42,42)}
 else {player.position.x=THREE.MathUtils.clamp(player.position.x,-4,4);player.position.z=THREE.MathUtils.clamp(player.position.z,-4,4)}
}
function nearestHouse(){
 if(insideHouse)return null;
 return houseTriggers.find(h=>Math.hypot(player.position.x-h.x,player.position.z-(h.z+2.7))<1.35)??null;
}
function nearestDevice(){
 if(insideHouse)return null;
 return devices.map(d=>({d,dist:d.mesh.position.distanceTo(player.position)})).filter(x=>x.dist<2.1).sort((a,b)=>a.dist-b.dist)[0]?.d??null;
}
function scan(){
 const d=devices.map(v=>({v,dist:v.mesh.position.distanceTo(player.position)})).sort((a,b)=>a.dist-b.dist)[0];
 if(d&&d.dist<12){activeDevice=d.v;notify('SINAL: '+d.v.name)}else notify('NENHUM SINAL PRÓXIMO');
}
function openDevice(d:Device){
 activeDevice=d;$('device-name').textContent=d.name;$('device-desc').textContent=d.desc;$('device').classList.add('open');
}
function closePanels(){$('device').classList.remove('open');$('puzzle').classList.remove('open')}
function startPuzzle(){
 if(!activeDevice)return;
 $('device').classList.remove('open');$('puzzle').classList.add('open');
 const values=['07','03','19','11','23','02'];const root=$('sequence');root.innerHTML='';
 const selected:string[]=[];(window as any).__sequence=selected;
 values.forEach(v=>{const b=document.createElement('button');b.textContent=v;b.className='packet';b.onclick=()=>{const i=selected.indexOf(v);if(i>=0){selected.splice(i,1);b.classList.remove('chosen')}else if(selected.length<4){selected.push(v);b.classList.add('chosen')}$('feedback').textContent=selected.join(' → ')||'03 → 11 → 07 → 19'};root.append(b)});
 $('feedback').textContent='SELECIONE: 03 → 11 → 07 → 19';
}
function hack(){
 if(!activeDevice)return;activeDevice.hacked=true;
 activeDevice.mesh.traverse(o=>{if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshBasicMaterial)o.material.color.set(0x38e0a0)});
 $('puzzle').classList.remove('open');$('mission-status').textContent='CONCLUÍDO: primeiro dispositivo comprometido';$('mission-status').classList.add('done');
 notify('ACESSO CONCEDIDO // '+activeDevice.name);
}
$('hack').addEventListener('click',startPuzzle);
$('validate').addEventListener('click',()=>{const s=(window as any).__sequence as string[];if(s.join(',')==='03,11,07,19')hack();else{$('feedback').textContent='ACESSO NEGADO · SEQUÊNCIA INCORRETA';notify('FALHA DE AUTENTICAÇÃO')}});
$('close-device').addEventListener('click',closePanels);$('close-puzzle').addEventListener('click',closePanels);
$('scan').addEventListener('click',scan);
const login=$('login') as HTMLButtonElement;
login.addEventListener('click',async()=>{try{const user=await signInGoogle();login.textContent=user.displayName||'CONECTADO';notify('IDENTIDADE AUTENTICADA')}catch(e){notify(e instanceof Error?e.message:'Falha no login')}});
if(!firebaseReady)login.title='Configure as credenciais Firebase em .env.local';
watchUser(user=>{if(user)login.textContent=user.displayName||'CONECTADO'});

function interact(){
 if(insideHouse){exitHouse();return}
 const house=nearestHouse();if(house){openHouse(house);return}
 const d=nearestDevice();if(d){openDevice(d);return}
 scan();
}
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();keys.add(k);
 if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
 if(k==='e'&&!e.repeat)interact();if(k==='r'&&!e.repeat)scan();if(k==='escape')closePanels();
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button=>{
 const k=button.dataset.key!;
 button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(k)});
 const release=()=>keys.delete(k);
 button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
});

let dragging=false,lastX=0;
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){dragging=true;lastX=e.clientX}});
window.addEventListener('pointerup',()=>dragging=false);
canvas.addEventListener('pointermove',e=>{if(dragging){facing-=(e.clientX-lastX)*.008;lastX=e.clientX}});
let last=performance.now();
function frame(now:number){
 requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.04);last=now;
 const forward=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
 const side=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
 const direction=new THREE.Vector3(side,0,-forward);
 if(direction.lengthSq()>0){
  direction.normalize();const c=Math.cos(facing),s=Math.sin(facing);
  const dx=(direction.x*c-direction.z*s)*dt*3.1,dz=(direction.x*s+direction.z*c)*dt*3.1;
  movePlayer(dx,dz);player.rotation.y=Math.atan2(-dx,-dz);lastMove=now;
  const swing=Math.sin(now*.014)*.55;playerModel.legs[0].rotation.x=swing;playerModel.legs[1].rotation.x=-swing;
  playerModel.arms[0].rotation.x=-swing*.55;playerModel.arms[1].rotation.x=swing*.55;
 }else{
  [...playerModel.legs,...playerModel.arms].forEach(l=>l.rotation.x=THREE.MathUtils.damp(l.rotation.x,0,10,dt));
 }
 npcModels.forEach((n,i)=>{const t=now*.00035+i*1.7;n.root.position.x=(-8+i*2.7)+Math.sin(t)*.8;n.root.position.z=(i%2?7:-7)+Math.cos(t)*.45;n.legs[0].rotation.x=Math.sin(t*5)*.25;n.legs[1].rotation.x=-Math.sin(t*5)*.25});
 const target=new THREE.Vector3(player.position.x+14,19,player.position.z+14);
 camera.position.lerp(target,1-Math.exp(-dt*5));camera.lookAt(player.position.x,0,player.position.z);
 if(insideHouse){setHint('E · SAIR DA CASA')}
 else{
  const h=nearestHouse(),d=nearestDevice();
  if(h)setHint('E · ENTRAR: '+h.name);
  else if(d)setHint('E · INTERAGIR: '+d.name);
  else setHint('WASD · MOVER     R · SCAN');
 }
 renderer.render(scene,camera);
}
requestAnimationFrame(frame);
window.addEventListener('resize',()=>{ /* Fixed internal resolution preserves crisp pixels at every viewport size. */ });
notify('BEM-VINDO À VILA // EXPLORE E INTERAJA');
