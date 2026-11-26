import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { STLExporter } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/exporters/STLExporter.js';

const viewer = document.querySelector('#viewer');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#111827');
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 1000);
camera.position.set(82, 72, 96);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.domElement.style.touchAction = 'none';
viewer.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x47546a, 2));
const light = new THREE.DirectionalLight(0xffffff, 3);
light.position.set(50, 90, 60); scene.add(light);
const grid = new THREE.GridHelper(180, 18, 0x526378, 0x273446);
grid.position.y = -0.5; scene.add(grid);
const root = new THREE.Group(); scene.add(root);
const width = document.querySelector('#width'), depth = document.querySelector('#depth'), height = document.querySelector('#thickness'), color = document.querySelector('#color');
const picker = document.querySelector('.shape-picker'), form = document.querySelector('form[name="wycena-3d"]'), fileInput = document.querySelector('#model-file');
let preset = 'tag', selectedId = null, nextId = 1;
const shapes = [];
function roundedPlate(w,d,h,r=3){const s=new THREE.Shape();r=Math.min(r,w/4,d/4);s.moveTo(-w/2+r,-d/2);s.lineTo(w/2-r,-d/2);s.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);s.lineTo(w/2,d/2-r);s.quadraticCurveTo(w/2,d/2,w/2-r,d/2);s.lineTo(-w/2+r,d/2);s.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);s.lineTo(-w/2,-d/2+r);s.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);const g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,-h/2,0);return g;}
function geometryFor(s){if(s.type==='box')return new THREE.BoxGeometry(s.width,s.height,s.depth);if(s.type==='cylinder')return new THREE.CylinderGeometry(s.width/2,s.width/2,s.height,48);if(s.type==='sphere')return new THREE.SphereGeometry(1,32,24).scale(s.width/2,s.height/2,s.depth/2);if(s.type==='triangle'){const sh=new THREE.Shape();sh.moveTo(-s.width/2,-s.depth/2);sh.lineTo(s.width/2,-s.depth/2);sh.lineTo(0,s.depth/2);sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:s.height,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,-s.height/2,0);return g;}const sh=new THREE.Shape();sh.moveTo(0,s.depth/2);sh.bezierCurveTo(s.width*.48,s.depth*.45,s.width*.58,-s.depth*.2,0,-s.depth/2);sh.bezierCurveTo(-s.width*.58,-s.depth*.2,-s.width*.48,s.depth*.45,0,s.depth/2);const g=new THREE.ExtrudeGeometry(sh,{depth:s.height,bevelEnabled:false,curveSegments:16});g.rotateX(-Math.PI/2);g.translate(0,-s.height/2,0);return g;}
function addMesh(g,y,c=color.value,id=null){const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:c,roughness:.48}));m.position.y=y;m.castShadow=true;m.receiveShadow=true;if(id)m.userData.shapeId=id;root.add(m);return m;}
function dispose(){for(const m of [...root.children]){m.geometry.dispose();m.material.dispose();}root.clear();}
function base(){const w=60,d=38,t=5;if(preset==='coaster')addMesh(new THREE.CylinderGeometry(w/2,w/2,t,64),0);else{addMesh(roundedPlate(w,d,t,preset==='tag'?5:3),0);if(preset==='tag'){const loop=addMesh(new THREE.TorusGeometry(4,1,12,32),t/2+.5);loop.position.set(-w*.34,t/2+.5,0);loop.rotation.x=Math.PI/2;}}}
function render(){dispose();base();for(const s of shapes){const m=addMesh(geometryFor(s),s.y,s.color,s.id);m.position.x=s.x;m.position.z=s.z;if(s.id===selectedId){m.material.emissive.set(s.color);m.material.emissiveIntensity=.2;}s.mesh=m;}updateEditor();}
function updateEditor(){const s=shapes.find(x=>x.id===selectedId);for(const [input,key,out] of [[width,'width','#width-value'],[depth,'depth','#depth-value'],[height,'height','#thickness-value']]){input.disabled=!s;if(s)input.value=s[key];document.querySelector(out).value=s?`${s[key]} mm`:'—';}color.disabled=!s;if(s)color.value=s.color;document.querySelector('#selection-help').textContent=s?`Edytujesz: ${s.type}. Kliknij inną bryłę, aby ją zaznaczyć.`:'Kliknij bryłę w podglądzie, aby ją edytować.';document.querySelector('#dimensions').textContent=s?`${s.width} × ${s.depth} × ${s.height} mm`:'Wymiary modelu';document.querySelector('#model-name').textContent=preset==='tag'?'BRELOK':preset==='plate'?'TABLICZKA':'PODSTAWKA';}
function updateSelected(key,value){const s=shapes.find(x=>x.id===selectedId);if(!s)return;s[key]=key==='color'?value:Number(value);render();}
function exportBlob(){root.updateMatrixWorld(true);return new Blob([new STLExporter().parse(root,{binary:true})],{type:'model/stl'});}
function download(){try{const blob=exportBlob();if(!blob.size)throw new Error('Empty STL');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`${preset}-forma.stl`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}catch(e){console.error(e);alert('Nie udało się wygenerować STL. Spróbuj ponownie.');}}
picker.querySelectorAll('[data-shape]').forEach(b=>b.addEventListener('click',()=>{const s={id:`shape-${nextId++}`,type:b.dataset.shape,width:14,depth:14,height:8,x:(shapes.length%4-1.5)*18,z:0,y:6.5,color:color.value};shapes.push(s);selectedId=s.id;render();}));
for(const [input,key] of [[width,'width'],[depth,'depth'],[height,'height']])input.addEventListener('input',()=>updateSelected(key,input.value));
color.addEventListener('input',()=>updateSelected('color',color.value));
document.querySelectorAll('.swatch').forEach(b=>b.addEventListener('click',()=>{if(selectedId)updateSelected('color',b.dataset.color);}));
document.querySelectorAll('.preset').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.preset').forEach(x=>x.classList.remove('active'));b.classList.add('active');preset=b.dataset.preset;render();}));
document.querySelector('#remove-shape').addEventListener('click',()=>{const i=shapes.findIndex(s=>s.id===selectedId);if(i>=0)shapes.splice(i,1);selectedId=null;render();});
document.querySelector('#reset').addEventListener('click',()=>{preset='tag';shapes.length=0;selectedId=null;nextId=1;width.value=14;depth.value=14;height.value=8;color.value='#b8f36b';document.querySelectorAll('.preset').forEach(b=>b.classList.toggle('active',b.dataset.preset==='tag'));render();});
document.querySelector('#download').addEventListener('click',download);
renderer.domElement.addEventListener('pointerup',e=>{const r=renderer.domElement.getBoundingClientRect(),p=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(p,camera);const hit=ray.intersectObjects(root.children,false).find(x=>x.object.userData.shapeId);if(hit){selectedId=hit.object.userData.shapeId;render();}});
form.addEventListener('submit',e=>{e.preventDefault();try{const file=new File([exportBlob()],`${preset}-forma.stl`,{type:'model/stl'}),dt=new DataTransfer();dt.items.add(file);fileInput.files=dt.files;HTMLFormElement.prototype.submit.call(form);}catch(err){console.error(err);alert('Nie udało się przygotować STL.');}});
function resize(){const w=Math.max(viewer.clientWidth,1),h=Math.max(viewer.clientHeight,1);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}new ResizeObserver(resize).observe(viewer);function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);}render();resize();animate();
