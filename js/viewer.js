// three.js scene: extrudes the acrylic parts, places the hardware, handles explode/select/camera.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildHardware } from './hardware.js';

const ACRYLIC = { color: 0xd8f1ff, edge: 0x8fdcff, sel: 0xff9a3c };

function partGeometry(part) {
  const shape = new THREE.Shape(part.outline.pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const c of part.cuts) {
    if (c.kind === 'circle') {
      const p = new THREE.Path(); p.absarc(c.cx, c.cy, c.r, 0, Math.PI * 2, true); shape.holes.push(p);
    } else if (c.kind === 'poly') {
      shape.holes.push(new THREE.Path(c.pts.map(([x, y]) => new THREE.Vector2(x, y))));
    }
  }
  return new THREE.ExtrudeGeometry(shape, { depth: part.thickness, bevelEnabled: false, curveSegments: 20 });
}

function frameMatrix(f) {
  const m = new THREE.Matrix4();
  m.makeBasis(new THREE.Vector3(...f.u), new THREE.Vector3(...f.v), new THREE.Vector3(...f.n));
  m.setPosition(...f.o);
  return m;
}

export class Viewer {
  constructor(el, { onSelect } = {}) {
    this.el = el; this.onSelect = onSelect;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(r.domElement);

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(0x15181c);
    const pmrem = new THREE.PMREMGenerator(r);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    this.camera = new THREE.PerspectiveCamera(35, 1, 5, 20000);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x30343a, 0.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(900, 1400, 1300); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -700, right: 700, top: 700, bottom: -700, near: 100, far: 4000 });
    sun.target.position.set(300, 390, 0);
    scene.add(sun, sun.target);
    this.sun = sun;

    this.root = new THREE.Group(); scene.add(this.root);
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2000), new THREE.MeshStandardMaterial({ color: 0xcfc8bc, roughness: 0.95 }));
    this.wall.receiveShadow = true; scene.add(this.wall);

    this.parts = new Map(); this.explode = 0; this.selected = null;
    this.ray = new THREE.Raycaster(); this.mouse = new THREE.Vector2();
    this._down = null;
    r.domElement.addEventListener('pointerdown', (e) => (this._down = [e.clientX, e.clientY]));
    r.domElement.addEventListener('pointerup', (e) => this._click(e));
    r.domElement.addEventListener('pointermove', (e) => this._hover(e));

    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
    const loop = () => { this.controls.update(); r.render(scene, this.camera); requestAnimationFrame(loop); };
    loop();
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // Scene background follows the UI theme; renders right away so a view-transition snapshot is up to date
  setTheme(theme) {
    this.scene.background.set(theme === 'light' ? 0xe4e9ee : 0x15181c);
    this.renderer.render(this.scene, this.camera);
  }

  setDesign(design) {
    this.design = design;
    for (const c of [...this.root.children]) {
      this.root.remove(c);
      c.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    this.parts.clear();
    for (const part of design.parts) {
      const geom = partGeometry(part);
      const mat = new THREE.MeshPhysicalMaterial({
        color: ACRYLIC.color, transparent: true, opacity: 0.3, roughness: 0.06, metalness: 0,
        clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false,
      });
      const mesh = new THREE.Mesh(geom, mat);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), new THREE.LineBasicMaterial({ color: ACRYLIC.edge, transparent: true, opacity: 0.85 }));
      const g = new THREE.Group(); g.add(mesh, edges);
      g.matrixAutoUpdate = false; g.userData = { part, base: frameMatrix(part.frame), mesh, edges };
      mesh.userData.partId = part.id; mesh.renderOrder = 2;
      this.root.add(g); this.parts.set(part.id, g);
    }
    const { hardware, mounts } = buildHardware(design);
    this.hardware = hardware; this.mounts = mounts;
    this.root.add(hardware, mounts);
    const lo = design.lo, first = !this.lo;
    this.lo = lo;
    this.wall.position.set(lo.W / 2, lo.H / 2, -design.cfg.tMain - lo.wallGap);
    this.sun.target.position.set(lo.W / 2, lo.H / 2, 0);
    if (first) this.view('iso');
    this.setExplode(this.explode);
    this.setVisible(this.vis || { hardware: true, wall: true });
    if (this.selected && !this.parts.has(this.selected)) this.selected = null;
    this._paintSelection();
  }

  setExplode(e) {
    this.explode = e;
    const k = 160 * e;
    for (const g of this.parts.values()) {
      const d = g.userData.part.explode, id = g.userData.part.id;
      const s = id === 'main' ? 0 : 1;
      const off = new THREE.Matrix4().makeTranslation(d[0] * k * s, d[1] * k * s, d[2] * k * s);
      g.matrix.multiplyMatrices(off, g.userData.base);
    }
    if (this.hardware) this.hardware.position.z = 2.2 * k;
    if (this.mounts) this.mounts.position.z = 0;
  }

  setVisible(v) {
    this.vis = { ...(this.vis || {}), ...v };
    if (this.hardware) this.hardware.visible = this.vis.hardware;
    this.wall.visible = this.vis.wall;
    if (this.mounts) this.mounts.visible = this.vis.wall;
  }

  view(name, instant) {
    const W = this.lo ? this.lo.W : 600, H = this.lo ? this.lo.H : 780;
    const t = new THREE.Vector3(W / 2, H / 2, 40);
    const d = 1350 + Math.max(W, H) * 1.05;
    const pos = {
      front: [t.x, t.y, d],
      side: [-d * 0.85, t.y + 60, 260],
      iso: [t.x + d * 0.55, t.y + d * 0.28, d * 0.82],
      top: [t.x, t.y + d * 0.9, 520],
    }[name] || [t.x, t.y, d];
    this.camera.position.set(...pos);
    this.controls.target.copy(t);
    this.controls.update();
  }

  _pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.mouse, this.camera);
    const meshes = [...this.parts.values()].map((g) => g.userData.mesh);
    const hit = this.ray.intersectObjects(meshes, false)[0];
    return hit ? hit.object.userData.partId : null;
  }

  _hover(e) {
    const id = this._pick(e);
    this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    if (id !== this.hovered) { this.hovered = id; this._paintSelection(); }
  }

  _click(e) {
    if (!this._down || Math.hypot(e.clientX - this._down[0], e.clientY - this._down[1]) > 4) return;
    const id = this._pick(e);
    this.select(id);
    this.onSelect && this.onSelect(id);
  }

  select(id) { this.selected = id; this._paintSelection(); }

  _paintSelection() {
    for (const [id, g] of this.parts) {
      const { mesh, edges } = g.userData;
      const sel = id === this.selected, hov = id === this.hovered;
      edges.material.color.set(sel ? ACRYLIC.sel : hov ? 0xffffff : ACRYLIC.edge);
      mesh.material.opacity = sel ? 0.5 : hov ? 0.4 : 0.3;
      mesh.material.color.set(sel ? 0xffe2c4 : ACRYLIC.color);
    }
  }
}
