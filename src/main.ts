import * as THREE from 'three';
import './style.css';
import { signInGoogle, watchUser, firebaseReady } from './firebase';

const el = (id: string) => document.getElementById(id)!;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05080d);
scene.fog = new THREE.FogExp2(0x05080d, 0.045);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 100);
camera.position.set(0, 11, 14);
const renderer = new THREE.WebGLRenderer({canvas: el('world') as HTMLCanvasElement, antialias: false, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
scene.add(new THREE.HemisphereLight(0x9bbbd8, 0x10151d, 1.3));
const sun = new THREE.DirectionalLight(0x8da9c4, .7); sun.position.set(-8,16,8); scene.add(sun);
const material = (color: number) => new THREE.MeshStandardMaterial({color, roughness:.9});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(90,90), material(0x151c25)); ground.rotation.x=-Math.PI/2; ground.position.y=-.12; scene.add(ground);
const road = new THREE.Mesh(new THREE.PlaneGeometry(13,90), material(0x080c12)); road.rotation.x=-Math.PI/2; road.position.y=-.08; scene.add(road);
const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(90,13), material(0x080c12)); crossRoad.rotation.x=-Math.PI/2; crossRoad.position.y=-.07; scene.add(crossRoad);
const grid = new THREE.GridHelper(90,45,0x263442,0x1a2530); grid.position.y=-.045; scene.add(grid);
const blocks = [0x202b38,0x293440,0x18222d,0x303a45];
for(let x=-32;x<=32;x+=10) for(let z=-32;z<=32;z+=10){
 if(Math.abs(x)<8||Math.abs(z)<8) continue;
 const h=7+Math.random()*15, w=5+Math.random()*2;
 const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,5+Math.random()*2),material(blocks[Math.floor(Math.random()*blocks.length)]));
 b.position.set(x,h/2,z); scene.add(b);
 const windows=new THREE.Mesh(new THREE.PlaneGeometry(w*.72,h*.72),new THREE.MeshBasicMaterial({color:0x263e52}));
 windows.position.set(x,h/2,z+2.56); scene.add(windows);
}
const player=new THREE.Group();
const avatar=new THREE.Mesh(new THREE.CapsuleGeometry(.32,.72,3,6),material(0x111923)); avatar.position.y=.7; player.add(avatar);
const visor=new THREE.Mesh(new THREE.BoxGeometry(.42,.13,.22),new THREE.MeshBasicMaterial({color:0xff304f})); visor.position.set(0,1.02,-.2); player.add(visor);
const lamp=new THREE.SpotLight(0x9bcfff,35,17,Math.PI/5,.55,1.5); lamp.position.set(0,2.3,0); lamp.target.position.set(0,1,-7); player.add(lamp,lamp.target);
scene.add(player);
type Device={group:THREE.Group; name:string; desc:string; kind:string; pos:THREE.Vector3; hacked:boolean};
const devices:Device[]=[];
function addDevice(name:string,desc:string,kind:string,x:number,z:number){
 const g=new THREE.Group();
 const base=new THREE.Mesh(new THREE.CylinderGeometry(.25,.32,.3,8),material(0x2b3744));base.position.y=.2;g.add(base);
 const head=new THREE.Mesh(kind==='camera'?new THREE.BoxGeometry(.5,.24,.24):new THREE.OctahedronGeometry(.32),material(0x344454));head.position.y=.52;g.add(head);
 const led=new THREE.Mesh(new THREE.SphereGeometry(.07,7,7),new THREE.MeshBasicMaterial({color:0xff304f}));led.position.set(.17,.55,-.15);g.add(led);
 const halo=new THREE.Mesh(new THREE.TorusGeometry(.46,.02,4,16),new THREE.MeshBasicMaterial({color:0xff304f}));halo.rotation.x=Math.PI/2;halo.position.y=.04;g.add(halo);
 g.position.set(x,0,z);scene.add(g);devices.push({group:g,name,desc,kind,pos:g.position.clone(),hacked:false});
}
addDevice('CAM-04 // CCTV','Câmera urbana. Ao assumir o feed, você amplia o campo de visão.', 'camera',-5,-7);
addDevice('NODE-17 // ACCESS POINT','Nó de rede público que revela conexões próximas.','node',7,4);
addDevice('VEH-09 // AUTONOMOUS','Veículo conectado com módulos de bordo simulados.','car',-13,8);
addDevice('DRN-02 // PATROL','Drone de patrulha com sensores e feed de vídeo.','drone',13,-12);
addDevice('MOB-21 // DEVICE','Celular detectado nas proximidades.','phone',3,-15);
let facing=0,active:Device|null=null,cameraHacked=false;
const keys=new Set<string>();
let touchForward=0,touchSide=0;
const loginButton = document.getElementById('login') as HTMLButtonElement;
if (loginButton) {
 loginButton.addEventListener('click', async () => {
  try { const user = await signInGoogle(); loginButton.textContent = user.displayName || 'CONECTADO'; notify('IDENTIDADE AUTENTICADA'); }
  catch (error) { notify(error instanceof Error ? error.message : 'Falha no login Google'); }
 });
 if (!firebaseReady) loginButton.title = 'Configure .env.local com as credenciais do Firebase';
 watchUser(user => { if (user && loginButton) loginButton.textContent = user.displayName || 'CONECTADO'; });
}
function notify(s:string){const t=el('toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2400)}
function selectDevice(d:Device|null){active=d;el('hint').textContent=d?'[ E ] INTERAGIR · '+d.name:''}
function openDevice(d:Device){active=d;el('device-name').textContent=d.name;el('device-desc').textContent=d.desc;el('device').classList.add('open')}
function closePanels(){el('device').classList.remove('open');el('puzzle').classList.remove('open')}
function startPuzzle(){
 if(!active)return;
 el('device').classList.remove('open');el('puzzle').classList.add('open');
 const values=['07','03','19','11','23','02'];const root=el('sequence');root.innerHTML='';
 const chosen:string[]=[];(window as any).__chosen=chosen;
 values.forEach(v=>{const b=document.createElement('button');b.textContent=v;b.className='packet';b.onclick=()=>{if(chosen.includes(v)){chosen.splice(chosen.indexOf(v),1);b.classList.remove('chosen')}else if(chosen.length<4){chosen.push(v);b.classList.add('chosen')}el('feedback').textContent=chosen.join(' → ')||'03 → 11 → 07 → 19'};root.append(b)});
 el('feedback').textContent='SELECIONE: 03 → 11 → 07 → 19';
}
function hack(){
 if(!active)return;
 active.hacked=true;
 active.group.traverse(o=>{if(o instanceof THREE.Mesh){const m=o.material;if(m instanceof THREE.MeshBasicMaterial)m.color.set(0x27e6a0)}});
 el('puzzle').classList.remove('open');notify('ACESSO CONCEDIDO // '+active.name);
 if(active.kind==='camera'){cameraHacked=true;scene.fog=new THREE.FogExp2(0x05080d,.018);lamp.distance=38;el('mission-status').textContent='CONCLUÍDO: câmera comprometida · visão expandida';el('mission-status').classList.add('done')}
 selectDevice(active);
}
el('hack').addEventListener('click',startPuzzle);
el('validate').addEventListener('click',()=>{const a=(window as any).__chosen as string[];if(a.join(',')==='03,11,07,19')hack();else{el('feedback').textContent='ACESSO NEGADO · SEQUÊNCIA INCORRETA';notify('FALHA DE AUTENTICAÇÃO')}});
el('close-device').addEventListener('click',closePanels);el('close-puzzle').addEventListener('click',closePanels);
function scan(){const nearest=devices.filter(d=>d.pos.distanceTo(player.position)<12).sort((a,b)=>a.pos.distanceTo(player.position)-b.pos.distanceTo(player.position))[0];if(nearest){selectDevice(nearest);notify('SINAL DETECTADO: '+nearest.name)}else notify('NENHUM SINAL NO ALCANCE')}
el('scan').addEventListener('click',scan);
addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key.toLowerCase()==='e'&&active)openDevice(active);if(e.key.toLowerCase()==='r')scan();if(e.key==='Escape')closePanels()});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>{
 const k=b.dataset.key!;const update=(on:boolean)=>{if(k==='w')touchForward=on?1:0;if(k==='s')touchForward=on?-1:0;if(k==='a')touchSide=on?-1:0;if(k==='d')touchSide=on?1:0};
 b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);update(true)});b.addEventListener('pointerup',()=>update(false));b.addEventListener('pointercancel',()=>update(false));
});
let dragging=false,lastX=0;
renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){dragging=true;lastX=e.clientX}});
addEventListener('pointerup',()=>dragging=false);
renderer.domElement.addEventListener('pointermove',e=>{if(dragging){facing-=(e.clientX-lastX)*.006;lastX=e.clientX;player.rotation.y=facing}});
let last=performance.now();
function loop(now:number){
 requestAnimationFrame(loop);const dt=Math.min((now-last)/1000,.05);last=now;
 const f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))+touchForward;
 const s=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'))+touchSide;
 const v=new THREE.Vector3(s,0,-f);
 if(v.lengthSq()){v.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),facing);player.position.addScaledVector(v,dt*5.2);facing=Math.atan2(-v.x,-v.z);player.rotation.y=facing}
 player.position.x=THREE.MathUtils.clamp(player.position.x,-42,42);player.position.z=THREE.MathUtils.clamp(player.position.z,-42,42);
 const target=new THREE.Vector3(player.position.x+Math.sin(facing)*9,10,player.position.z+Math.cos(facing)*11);
 camera.position.lerp(target,1-Math.exp(-dt*3));camera.lookAt(player.position.x,.3,player.position.z);
 const near=devices.filter(d=>d.pos.distanceTo(player.position)<3.2).sort((a,b)=>a.pos.distanceTo(player.position)-b.pos.distanceTo(player.position))[0]||null;
 if(near!==active)selectDevice(near);
 devices.forEach(d=>d.group.rotation.y+=dt*.2);
 renderer.render(scene,camera);
}
requestAnimationFrame(loop);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35))});
notify('BEM-VINDO À REDE, NOVATO.');
