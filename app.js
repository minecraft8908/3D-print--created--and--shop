import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { STLExporter } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/exporters/STLExporter.js';

const viewer = document.querySelector('#viewer');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#111827');
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 1000);
camera.position.set(70, 58, 82);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
} catch (error) {
  viewer.innerHTML = '<p style="padding:24px">Brak obsługi WebGL w tej przeglądarce.</p>';
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.style.touchAction = 'none';
viewer.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 5, 0);
controls.minDistance = 25;
controls.maxDistance = 220;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8ea0b8, 2.2));
const light = new THREE.DirectionalLight(0xffffff, 3); light.position.set(50, 80, 60); scene.add(light);

const grid = new THREE.GridHelper(180, 18, 0x526378, 0x273446);
grid.position.y = -0.7; scene.add(grid);

const root = new THREE.Group(); scene.add(root);
const widthInput = document.querySelector('#width');
const depthInput = document.querySelector('#depth');
const heightInput = document.querySelector('#thickness');
const colorInput = document.querySelector('#color');
const shapePicker = document.querySelector('.shape-picker');
const removeButton = document.querySelector('#remove-shape');

let preset = 'tag';
let selectedId = null;
let nextId = 1;
const shapes = [];

function roundedGeometry(w, d, h) {
  const r = Math.min(w, d) * .12;
  const s = new THREE.Shape();
  s.moveTo(-w/2+r,-d/2); s.lineTo(w/2-r,-d/2);
  s.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r); s.lineTo(w/2,d/2-r);
  s.quadraticCurveTo(w/2,d/2,w/2-r,d/2); s.lineTo(-w/2+r,d/2);
  s.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r); s.lineTo(-w/2,-d/2+r);
  s.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);
  const g = new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:8});
  g.rotateX(-Math.PI/2); g.translate(0,-h/2,0); return g;
}

function triangleGeometry(s) {
  const shape = new THREE.Shape();
  shape.moveTo(-s.width/2,-s.depth/2); shape.lineTo(s.width/2,-s.depth/2);
  shape.lineTo(0,s.depth/2); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape,{depth:s.height,bevelEnabled:false});
  g.rotateX(-Math.PI/2); g.translate(0,-s.height/2,0); return g;
}

function dropGeometry(s) {
  const shape = new THREE.Shape();
  shape.moveTo(0,s.depth/2);
  shape.bezierCurveTo(s.width*.48,s.depth*.45,s.width*.58,-s.depth*.2,0,-s.depth/2);
  shape.bezierCurveTo(-s.width*.58,-s.depth*.2,-s.width*.48,s.depth*.45,0,s.depth/2);
  const g = new THREE.ExtrudeGeometry(shape,{depth:s.height,bevelEnabled:false,curveSegments:16});
  g.rotateX(-Math.PI/2); g.translate(0,-s.height/2,0); return g;
}

function shapeGeometry(s) {
  if (s.type === 'box') return new THREE.BoxGeometry(s.width,s.height,s.depth);
  if (s.type === 'cylinder') return new THREE.CylinderGeometry(s.width/2,s.width/2,s.height,48);
  if (s.type === 'sphere') return new THREE.SphereGeometry(1,32,24).scale(s.width/2,s.height/2,s.depth/2);
  if (s.type === 'triangle') return triangleGeometry(s);
  return dropGeometry(s);
}

function mesh(geometry, color, y=0) {
  const material = new THREE.MeshStandardMaterial({color,roughness:.48,metalness:.04});
  const object = new THREE.Mesh(geometry,material);
  object.position.y = y; object.castShadow=true; object.receiveShadow=true;
  root.add(object); return object;
}

function clearRoot() {
  for (const object of [...root.children]) {
    object.geometry?.dispose();
    if (Array.isArray(object.material)) object.material.forEach(m=>m.dispose());
    else object.material?.dispose();
  }
  root.clear();
}

function drawBase() {
  const w=60,d=38,h=5;
  if (preset === 'coaster') {
    mesh(new THREE.CylinderGeometry(w/2,w/2,h,64), '#b8f36b', h/2);
  } else {
    mesh(roundedGeometry(w,d,h), '#b8f36b', h/2);
    if (preset === 'tag') {
      const loop = mesh(new THREE.TorusGeometry(4,1,12,32),'#5de6ff',h+.7);
      loop.position.x=-20; loop.rotation.x=Math.PI/2;
    }
  }
}

function updateEditor() {
  const s = shapes.find(item=>item.id===selectedId);
  for (const [input,key,output] of [[widthInput,'width','#width-value'],[depthInput,'depth','#depth-value'],[heightInput,'height','#thickness-value']]) {
    input.disabled=!s;
    if (s) input.value=s[key];
    document.querySelector(output).value=s?`${s[key]} mm`:'—';
  }
  colorInput.disabled=!s;
  if (s) colorInput.value=s.color;
  removeButton.disabled=!s;
  document.querySelector('#selection-help').textContent=s?'Zaznaczona bryła: '+s.type+'. Kliknij inną bryłę, aby ją edytować.':'Kliknij „+”, aby dodac bryłę do edytora.';
  document.querySelector('#dimensions').textContent=s?`${s.width} × ${s.depth} × ${s.height} mm`:'Wymiary modelu';
  document.querySelector('#model-name').textContent=preset==='tag'?'BRELOK':preset==='plate'?'TABLICZKA':'PODSTAWKA';
}

function render() {
  clearRoot(); drawBase();
  for (const s of shapes) {
    const object=mesh(shapeGeometry(s),s.color,s.y);
    object.position.x=s.x; object.position.z=s.z; object.userData.shapeId=s.id;
    if (s.id===selectedId) {
      object.material.emissive.set(s.color); object.material.emissiveIntensity=.22;
    }
  }
  updateEditor();
}

shapePicker.querySelectorAll('[data-shape]').forEach(button=>button.addEventListener('click',()=>{
  const type=button.dataset.shape;
  const s={id:`shape-${nextId++}`,type,width:14,depth:14,height:8,x:(shapes.length%5-2)*18,y:10,z:0,color:colorInput.disabled?'#b8f36b':colorInput.value};
  shapes.push(s); selectedId=s.id; render();
}));

for (const [input,key] of [[widthInput,'width'],[depthInput,'depth'],[heightInput,'height']]) {
  input.addEventListener('input',()=>{const s=shapes.find(x=>x.id===selectedId);if(s){s[key]=Number(input.value);render();}});
}
colorInput.addEventListener('input',()=>{const s=shapes.find(x=>x.id===selectedId);if(s){s.color=colorInput.value;render();}});

document.querySelectorAll('.swatch').forEach(button=>button.addEventListener('click',()=>{const s=shapes.find(x=>x.id===selectedId);if(s){s.color=button.dataset.color;render();}}));

document.querySelectorAll('.preset').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('.preset').forEach(b=>b.classList.remove('active'));button.classList.add('active');preset=button.dataset.preset;render();}));

removeButton.addEventListener('click',()=>{const i=shapes.findIndex(s=>s.id===selectedId);if(i>=0)shapes.splice(i,1);selectedId=null;render();});

document.querySelector('#reset').addEventListener('click',()=>{preset='tag';shapes.length=0;selectedId=null;nextId=1;document.querySelectorAll('.preset').forEach(b=>b.classList.toggle('active',b.dataset.preset==='tag'));render();});

renderer.domElement.addEventListener('pointerup',event=>{
  const rect=renderer.domElement.getBoundingClientRect();
  const pointer=new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
  const raycaster=new THREE.Raycaster();raycaster.setFromCamera(pointer,camera);
  const hit=raycaster.intersectObjects(root.children,false).find(x=>x.object.userData.shapeId);
  if(hit){selectedId=hit.object.userData.shapeId;render();}
});

const form=document.querySelector('form[name="wycena-3d"]');
const fileInput=document.querySelector('#model-file');
function exportSTL(){root.updateMatrixWorld(true);return new Blob([new STLExporter().parse(root,{binary:true})],{type:'model/stl'});}
document.querySelector('#download').addEventListener('click',()=>{const blob=exportSTL();const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`${preset}-forma.stl`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);});
form.addEventListener('submit',event=>{event.preventDefault();try{const file=new File([exportSTL()],`${preset}-forma.stl`,{type:'model/stl'});const transfer=new DataTransfer();transfer.items.add(file);fileInput.files=transfer.files;form.submit();}catch(error){alert('Nie udało się przygotować pliku STL.');}});

function resize(){const w=Math.max(viewer.clientWidth,1),h=Math.max(viewer.clientHeight,1);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
new ResizeObserver(resize).observe(viewer);
function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);}

render();resize();animate();
