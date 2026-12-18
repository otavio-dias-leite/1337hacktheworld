import * as THREE from 'three';
import './style.css';
import { signInGoogle, watchUser, firebaseReady } from './firebase';

const el = (id:string) => document.getElementById(id)!;
const canvas = el('world') as HTMLCanvasElement;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bb6ad);
scene.fog = new THREE.Fog(0x9bb6ad, 34, 78);

const W=480,H=270;
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(1);
renderer.setSize(W,H,false);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.NoToneMapping;

const camera=new THREE.OrthographicCamera(-14,14,7.875,-7.875,.1,100);
camera.position.set(18,22,18);
camera.lookAt(0,0,0);
scene.add(new THREE.HemisphereLight(0xfff1d9,0x43573f,1.8));
const sun=new THREE.DirectionalLight(0xffdfaa,2.1);sun.position.set(-12,24,8);scene.add(sun);

function pixelCanvas(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const x=c.getContext('2d',{alpha:true})!;x.imageSmoothingEnabled=false;draw(x);
 const t=new THREE.CanvasTexture(c);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;t.colorSpace=THREE.SRGBColorSpace;
 return t;
}
function mat(color:number){return new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true})}
function spriteMat(texture:THREE.Texture){return new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.08,side:THREE.DoubleSide,depthWrite:true})}
const world=new THREE.Group();scene.add(world);
const rooms=new THREE.Group();scene.add(rooms);rooms.visible=false;
const colliders:THREE.Box3[]=[];
const houses:{x:number;z:number;name:string;room:THREE.Group}[]=[];
const box=(p:THREE.Object3D,w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number)=>{
 const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);p.add(o);return o;
};
const plane=(p:THREE.Group,w:number,d:number,m:THREE.Material,x:number,z:number,y=-.15)=>{
 const o=new THREE.Mesh(new THREE.PlaneGeometry(w,d),m);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);p.add(o);return o;
};
const hit=(x:number,z:number,w:number,d:number)=>colliders.push(new THREE.Box3(new THREE.Vector3(x-w/2,0,z-d/2),new THREE.Vector3(x+w/2,3,z+d/2)));

const grass=pixelCanvas(64,64,c=>{
 c.fillStyle='#607d48';c.fillRect(0,0,64,64);
 for(let y=0;y<64;y+=4)for(let x=0;x<64;x+=4){const n=(x*13+y*7)%17;c.fillStyle=n<3?'#496b3d':n>13?'#789653':'#69864c';c.fillRect(x,y,2,2)}
});
const cobble=pixelCanvas(64,64,c=>{
 c.fillStyle='#827b69';c.fillRect(0,0,64,64);
 for(let y=0;y<64;y+=8)for(let x=0;x<64;x+=10){c.fillStyle=(x+y)%3?'#a69b82':'#6e695d';c.fillRect(x+(y%16?4:0),y,8,5);c.fillStyle='#c0b397';c.fillRect(x+(y%16?4:0),y,6,1)}
});
const floorMat=new THREE.MeshBasicMaterial({map:grass,transparent:false});
const roadMat=new THREE.MeshBasicMaterial({map:cobble});
plane(world,90,90,floorMat,0,0,-.2);
plane(world,8,90,roadMat,0,0,-.16);plane(world,90,8,roadMat,0,0,-.15);
plane(world,6,32,roadMat,0,0,-.1);plane(world,32,6,roadMat,0,0,-.09);

function makeCharacterTexture(clothes:string,skin:string,hair:string){
 return pixelCanvas(128,64,c=>{
  const frame=(f:number)=>{
   const ox=f*32,step=f%2?1:0;
   // shadow, boots, legs, tunic, arms, face, hair; each shape snaps to a pixel grid.
   c.fillStyle='#26332b';c.fillRect(ox+8,54,17,3);
   c.fillStyle='#46352e';c.fillRect(ox+10+step,49,5,5);c.fillRect(ox+18-step,49,5,5);
   c.fillStyle='#39414a';c.fillRect(ox+10+step,39,5,11);c.fillRect(ox+18-step,39,5,11);
   c.fillStyle=clothes;c.fillRect(ox+9,25,16,16);c.fillRect(ox+7,28,4,12);c.fillRect(ox+23,28,4,12);
   c.fillStyle='#d5b17d';c.fillRect(ox+7,38,4,3);c.fillRect(ox+23,38,4,3);
   c.fillStyle=skin;c.fillRect(ox+11,12,12,13);
   c.fillStyle=hair;c.fillRect(ox+10,9,14,6);c.fillRect(ox+9,13,3,6);c.fillRect(ox+20,12,4,4);
   c.fillStyle='#332a29';c.fillRect(ox+13,18,2,2);c.fillRect(ox+19,18,2,2);
   c.fillStyle='#e7c48d';c.fillRect(ox+13,27,8,2);
  };
  for(let i=0;i<4;i++)frame(i);
 });
}
const playerTexture=makeCharacterTexture('#9a3948','#c88f6a','#29202a');
const playerMat=spriteMat(playerTexture);
const player=new THREE.Mesh(new THREE.PlaneGeometry(1.65,2.35),playerMat);player.position.set(0,1.17,3);scene.add(player);
player.renderOrder=3;
const npcMats=[
 spriteMat(makeCharacterTexture('#547b62','#d3a27b','#43332a')),
 spriteMat(makeCharacterTexture('#45617e','#956b52','#29242b')),
 spriteMat(makeCharacterTexture('#ad7944','#e0b58b','#62432e'))
];
const npcs:THREE.Mesh[]=[];
for(let i=0;i<8;i++){const n=new THREE.Mesh(new THREE.PlaneGeometry(1.5,2.15),npcMats[i%3]);n.position.set(-8+i*2.3,1.05,i%2?7:-7);n.renderOrder=2;world.add(n);npcs.push(n)}

function pixelBuildingTexture(wall:string,roof:string){
 return pixelCanvas(128,128,c=>{
  c.fillStyle=wall;c.fillRect(12,43,104,77);
  c.fillStyle='#4b392d';c.fillRect(9,40,110,7);
  c.fillStyle=roof;c.beginPath();c.moveTo(4,43);c.lineTo(64,5);c.lineTo(124,43);c.closePath();c.fill();
  c.fillStyle='#b98a51';for(let y=15;y<42;y+=7){c.fillRect(18+(y%14),y,90,2)}
  c.fillStyle='#394b50';c.fillRect(24,62,20,22);c.fillRect(84,62,20,22);
  c.fillStyle='#e9ca8e';c.fillRect(33,62,2,22);c.fillRect(24,72,20,2);c.fillRect(93,62,2,22);c.fillRect(84,72,20,2);
  c.fillStyle='#50372b';c.fillRect(54,76,20,44);c.fillStyle='#d1a15d';c.fillRect(69,94,2,3);
  c.fillStyle='#e2c99b';c.fillRect(12,116,104,4);
  for(let y=45;y<116;y+=8)for(let x=14;x<116;x+=8){if((x+y)%3===0){c.fillStyle='#ffffff18';c.fillRect(x,y,3,2)}}
 });
}
function makeHouse(x:number,z:number,i:number){
 const g=new THREE.Group();world.add(g);g.position.set(x,0,z);
 const wall=new THREE.MeshStandardMaterial({map:pixelBuildingTexture(i%2?'#c5ad7d':'#d4bd91'),roughness:1});
 const side=mat(i%2?0x9b805d:0xa58b67),roof=mat(i%2?0x613b32:0x80503a),trim=mat(0x54392c);
 // 2.5D volume with a readable front facade and visible side plane.
 box(g,4.8,2.7,3.8,side,0,1.35,-.1);
 const front=new THREE.Mesh(new THREE.PlaneGeometry(4.8,3.6),spriteMat(pixelBuildingTexture(i%2?'#c5ad7d':'#d4bd91')));
 front.position.set(0,1.55,1.94);g.add(front);
 const roofL=box(g,2.8,.22,4.5,roof,-1.15,2.92,0);roofL.rotation.z=-.55;
 const roofR=box(g,2.8,.22,4.5,roof,1.15,2.92,0);roofR.rotation.z=.55;
 box(g,.9,1.9,.12,trim,0,.95,2.02);
 const door=new THREE.Mesh(new THREE.PlaneGeometry(.72,1.65),spriteMat(pixelCanvas(24,48,c=>{c.fillStyle='#4b3027';c.fillRect(2,0,20,48);c.fillStyle='#b8874e';c.fillRect(17,23,2,3);c.fillStyle='#775038';c.fillRect(5,4,14,2)})));
 door.position.set(0,.86,2.1);g.add(door);
 hit(x,z-1.9,4.8,.25);hit(x-2.35,z,.25,3.8);hit(x+2.35,z,.25,3.8);
 // Front wall collision deliberately has a door-sized gap.
 hit(x-1.55,z+1.9,1.7,.22);hit(x+1.55,z+1.9,1.7,.22);
 const room=new THREE.Group();rooms.add(room);
 plane(room,9,9,new THREE.MeshBasicMaterial({color:0x80694f}),0,0,-.2);
 box(room,9,2.6,.2,side,0,1.3,-4.5);box(room,.2,2.6,9,side,-4.5,1.3,0);box(room,.2,2.6,9,side,4.5,1.3,0);
 box(room,1.9,.7,1,trim,-1.4,.35,-1.3);box(room,1.1,1,.7,woodMat,2,.5,-2.2);
 box(room,.9,.65,.7,mat(0x8c6039),2.8,.32,2.4);
 houses.push({x,z,name:['CASA DA VILA','OFICINA','RESIDÊNCIA','LOJA','CASA DO GUARDA'][i%5],room});
}
const woodMat=mat(0x70482e);
[[-12,-12],[0,-17],[12,-12],[-17,0],[17,0],[-12,14],[0,18],[13,14]].forEach(([x,z],i)=>makeHouse(x,z,i));

function tree(x:number,z:number){
 const trunk=box(world,.35,1.1,.35,mat(0x68452e),x,.55,z);
 const leaves=pixelCanvas(64,64,c=>{
  c.clearRect(0,0,64,64);
  const blobs=[[20,17,20,20],[34,12,20,23],[13,29,24,20],[31,30,22,20],[23,6,18,15]];
  for(let i=0;i<blobs.length;i++){const [a,b,w,h]=blobs[i];c.fillStyle=['#315d3e','#477847','#56864a'][i%3];c.fillRect(a,b,w,h);c.fillStyle='#80a85a';c.fillRect(a+4,b+3,6,4)}
 });
 const crown=new THREE.Mesh(new THREE.PlaneGeometry(2.7,2.8),spriteMat(leaves));crown.position.set(x,2.25,z);crown.renderOrder=2;world.add(crown);hit(x,z,.8,.8);
}
[[-22,-20],[22,-19],[-23,18],[22,21],[-8,24],[8,-25]].forEach(([x,z])=>tree(x,z));

type Node={name:string;desc:string;x:number;z:number;hacked:boolean;mesh:THREE.Group};
const nodes:Node[]=[];
function addNode(name:string,desc:string,x:number,z:number){
 const g=new THREE.Group();world.add(g);g.position.set(x,0,z);
 box(g,.45,.45,.38,mat(0x33434a),0,.35,0);box(g,.23,.18,.04,mat(0xd64d55),0,.4,.22);
 const glow=new THREE.Mesh(new THREE.TorusGeometry(.45,.045,4,12),new THREE.MeshBasicMaterial({color:0xd75b64}));glow.rotation.x=Math.PI/2;glow.position.y=.08;g.add(glow);
 nodes.push({name,desc,x,z,hacked:false,mesh:g});
}
addNode('CAM-04 // CCTV','Câmera de segurança da vila.',-5,-4);
addNode('NODE-17 // ACCESS POINT','Ponto de acesso da rede local.',5,4);
addNode('TERM-03 // MERCHANT','Terminal de pagamento da loja.',13,2);

let inHouse:typeof houses[number]|null=null;
let active:Node|null=null;
const keys=new Set<string>();
function toast(t:string){const e=el('toast');e.textContent=t;e.classList.add('show');window.setTimeout(()=>e.classList.remove('show'),2000)}
function hint(t:string){el('hint').textContent=t}
function blocked(x:number,z:number){
 const r=.3;
 const list=inHouse?[
 new THREE.Box3(new THREE.Vector3(-4.5,0,-4.5),new THREE.Vector3(4.5,3,-4.25)),
 new THREE.Box3(new THREE.Vector3(-4.5,0,-4.5),new THREE.Vector3(-4.25,3,4.5)),
 new THREE.Box3(new THREE.Vector3(4.25,0,-4.5),new THREE.Vector3(4.5,3,4.5)),
 new THREE.Box3(new THREE.Vector3(-4.5,0,4.25),new THREE.Vector3(4.5,3,4.5))
 ]:colliders;
 return list.some(b=>x+r>b.min.x&&x-r<b.max.x&&z+r>b.min.z&&z-r<b.max.z);
}
function move(dx:number,dz:number){
 const x=player.position.x,z=player.position.z;
 if(!blocked(x+dx,z))player.position.x=x+dx;
 if(!blocked(player.position.x,z+dz))player.position.z=z+dz;
 const limit=inHouse?4:42;player.position.x=THREE.MathUtils.clamp(player.position.x,-limit,limit);player.position.z=THREE.MathUtils.clamp(player.position.z,-limit,limit);
}
function nearestHouse(){return inHouse?null:houses.find(h=>Math.hypot(player.position.x-h.x,player.position.z-h.z-2.7)<1.35)??null}
function nearestNode(){return inHouse?null:nodes.map(n=>({n,d:Math.hypot(n.x-player.position.x,n.z-player.position.z)})).filter(o=>o.d<2).sort((a,b)=>a.d-b.d)[0]?.n??null}
function enter(h:typeof houses[number]){
 inHouse=h;world.visible=false;rooms.visible=true;houses.forEach(v=>v.room.visible=v===h);
 player.position.set(0,1.17,2.8);scene.add(player);hint('E · SAIR');toast('ENTROU: '+h.name);
}
function exit(){if(!inHouse)return;const h=inHouse;inHouse=null;rooms.visible=false;world.visible=true;player.position.set(h.x,1.17,h.z+3.3);hint('');toast('VOCÊ SAIU')}
function interact(){
 if(inHouse){exit();return}
 const h=nearestHouse();if(h){enter(h);return}
 const n=nearestNode();if(n){active=n;el('device-name').textContent=n.name;el('device-desc').textContent=n.desc;el('device').classList.add('open');return}
 toast('NADA PARA INTERAGIR AQUI');
}
function scan(){
 const n=nodes.map(v=>({v,d:Math.hypot(v.x-player.position.x,v.z-player.position.z)})).sort((a,b)=>a.d-b.d)[0];
 if(n&&n.d<12){active=n.v;toast('SINAL: '+n.v.name);el('device-name').textContent=n.v.name;el('device-desc').textContent=n.v.desc;el('device').classList.add('open')}else toast('NENHUM SINAL PRÓXIMO');
}
el('hack').addEventListener('click',()=>{
 if(!active)return;el('device').classList.remove('open');el('puzzle').classList.add('open');const root=el('sequence');root.innerHTML='';const chosen:string[]=[];
 ['07','03','19','11','23','02'].forEach(v=>{const b=document.createElement('button');b.className='packet';b.textContent=v;b.onclick=()=>{if(chosen.includes(v)){chosen.splice(chosen.indexOf(v),1);b.classList.remove('chosen')}else if(chosen.length<4){chosen.push(v);b.classList.add('chosen')}el('feedback').textContent=chosen.join(' → ')};root.append(b)});
 el('validate').onclick=()=>{if(chosen.join(',')==='03,11,07,19'){active!.hacked=true;active!.mesh.traverse(o=>{if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshBasicMaterial)o.material.color.set(0x40d69a)});el('puzzle').classList.remove('open');el('mission-status').textContent='CONCLUÍDO: dispositivo comprometido';el('mission-status').classList.add('done');toast('ACESSO CONCEDIDO')}else{el('feedback').textContent='ACESSO NEGADO';toast('SEQUÊNCIA INCORRETA')}};
});
['close-device','close-puzzle'].forEach(id=>el(id).addEventListener('click',()=>{el('device').classList.remove('open');el('puzzle').classList.remove('open')}));
el('scan').addEventListener('click',scan);
const login=el('login') as HTMLButtonElement;
login.addEventListener('click',async()=>{try{const u=await signInGoogle();login.textContent=u.displayName||'CONECTADO';toast('IDENTIDADE AUTENTICADA')}catch(e){toast(e instanceof Error?e.message:'Falha no login')}});
if(!firebaseReady)login.title='Firebase ainda precisa de credenciais e configuração no console.';
watchUser(u=>{if(u)login.textContent=u.displayName||'CONECTADO'});
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys.add(k);if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();if(k==='e'&&!e.repeat)interact();if(k==='r'&&!e.repeat)scan();if(k==='escape'){el('device').classList.remove('open');el('puzzle').classList.remove('open')}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>{const k=b.dataset.key!;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k)});const up=()=>keys.delete(k);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up)});

let t0=performance.now(),walk=0;
function frame(now:number){
 requestAnimationFrame(frame);const dt=Math.min((now-t0)/1000,.04);t0=now;
 const f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
 const s=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
 const len=Math.hypot(f,s);if(len){move(s/len*dt*3.2,-f/len*dt*3.2);walk+=dt*9;const frameIndex=Math.floor(walk)%4;playerTexture.offset.x=frameIndex/4;playerTexture.repeat.set(.25,1);playerTexture.needsUpdate=true}else{playerTexture.offset.x=0}
 npcs.forEach((n,i)=>{const phase=now*.00045+i*1.5;n.position.x=-8+i*2.3+Math.sin(phase)*.55;n.position.z=(i%2?7:-7)+Math.cos(phase)*.35;const tex=(n.material as THREE.MeshBasicMaterial).map;if(tex){tex.offset.x=(Math.floor(now/220+i)%4)/4;tex.repeat.set(.25,1)}});
 const target=new THREE.Vector3(player.position.x+14,19,player.position.z+14);camera.position.lerp(target,1-Math.exp(-dt*5));camera.lookAt(player.position.x,0,player.position.z);player.quaternion.copy(camera.quaternion);npcs.forEach(n=>n.quaternion.copy(camera.quaternion));
 if(inHouse)hint('E · SAIR');else{const h=nearestHouse(),n=nearestNode();hint(h?'E · ENTRAR: '+h.name:n?'E · INTERAGIR: '+n.name:'WASD · MOVER   R · SCAN   E · INTERAGIR')}
 renderer.render(scene,camera);
}
requestAnimationFrame(frame);
toast('VILA PIXEL // EXPLORE E INTERAJA');
