import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { P3 } from './kit';

/** Scene units are 100 mm. */
export const MM = 0.01;
export const CENTRE: P3 = [-50, 110, 0];

function wall(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d')!;
  const paint = (y0: number, y1: number, top: string, bottom: string) => {
    const k = g.createLinearGradient(0, y0, 0, y1);
    k.addColorStop(0, top);
    k.addColorStop(1, bottom);
    g.fillStyle = k;
    g.fillRect(0, y0, 1024, y1 - y0);
  };
  paint(0, 560, '#b9c3b8', '#d5dbd0');
  paint(560, 1024, '#4c7a70', '#33584f');
  g.fillStyle = '#26443d';
  g.fillRect(0, 556, 1024, 7);
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.028})`;
    g.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 60, 1);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = T.RepeatWrapping;
  t.repeat.x = 4;
  return t;
}

export class Stage {
  readonly renderer: T.WebGLRenderer;
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(34, 1, 0.1, 200);
  readonly controls: OrbitControls;
  /** Pixels per scene unit at distance 1, for sizing particles. */
  pointScale = 600;
  private fly: { from: T.Vector3; to: T.Vector3; tFrom: T.Vector3; tTo: T.Vector3; k: number } | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    const pmrem = new T.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.62;

    const key = new T.DirectionalLight(0xfff3df, 2.6);
    key.position.set(4.4, 12, 9);
    key.target.position.x = -2.6;
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 34 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    const fill = new T.DirectionalLight(0xcfe4e6, 0.9);
    fill.position.set(-9, 6, -8);
    this.scene.add(key, key.target, fill);

    const room = new T.Mesh(new T.CylinderGeometry(38, 38, 40, 64, 1, true), new T.MeshBasicMaterial({ map: wall(), side: T.BackSide, toneMapped: false }));
    room.position.y = 14;
    const floor = new T.Mesh(new T.CircleGeometry(38, 64).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x353c39, roughness: 0.93, metalness: 0 }));
    floor.position.y = -3.4;
    floor.receiveShadow = true;
    const mat = new T.Mesh(new T.CircleGeometry(10.4, 72).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x1f2826, roughness: 0.96 }));
    mat.position.set(-2.8, -3.38, 0);
    mat.receiveShadow = true;
    this.scene.add(room, floor, mat);

    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.09, minDistance: 1.6, maxDistance: 30, maxPolarAngle: Math.PI * 0.62, zoomToCursor: true });
    this.controls.addEventListener('start', () => (this.fly = null));
    this.look([7.2, 3.6, 8.6], [-0.6, 0.9, 0], false);
  }

  look(from: P3, at: P3, animate = true): void {
    const to = new T.Vector3(...from);
    const tTo = new T.Vector3(...at);
    if (animate) this.fly = { from: this.camera.position.clone(), to, tFrom: this.controls.target.clone(), tTo, k: 0 };
    else {
      this.camera.position.copy(to);
      this.controls.target.copy(tTo);
      this.controls.update();
    }
  }

  /** Shifts the picture so the engine sits in the part of the window the panels leave free. */
  resize(inset: { left: number; right: number; top: number; bottom: number }): void {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const free = Math.max(0.35, Math.min((w - inset.left - inset.right) / w * (w / h) / 1.25, (h - inset.top - inset.bottom) / h));
    this.camera.fov = T.MathUtils.clamp((2 * Math.atan(Math.tan((13.5 * Math.PI) / 180) / free) * 180) / Math.PI, 26, 72);
    this.pointScale = (h * this.renderer.getPixelRatio()) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.camera.setViewOffset(w, h, (inset.right - inset.left) / 2, (inset.bottom - inset.top) / 2, w, h);
    this.camera.updateProjectionMatrix();
  }

  render(dt: number): void {
    if (this.fly) {
      const f = this.fly;
      f.k = Math.min(1, f.k + dt / 0.9);
      const e = f.k * f.k * (3 - 2 * f.k);
      this.camera.position.lerpVectors(f.from, f.to, e);
      this.controls.target.lerpVectors(f.tFrom, f.tTo, e);
      if (f.k === 1) this.fly = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

/** `props` are the tops of its rear posts, mm. */
export function stand(props: P3[]): T.Group {
  const g = new T.Group();
  const m = new T.MeshStandardMaterial({ color: 0xa3281c, roughness: 0.5, metalness: 0.35 });
  const add = (geo: T.BufferGeometry, x: number, y: number, z: number) => {
    const b = new T.Mesh(geo, m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    g.add(b);
  };
  const y0 = -3.38;
  for (const z of [-0.72, 0.72]) add(new T.BoxGeometry(5.6, 0.16, 0.24), -0.9, y0 + 0.08, z);
  for (const x of [-3.2, 1.3]) add(new T.BoxGeometry(0.24, 0.14, 2.6), x, y0 + 0.23, 0);
  for (const p of props) {
    const [x, top, z] = p.map((v) => v * MM);
    add(new T.BoxGeometry(0.2, top - y0 - 0.16, 0.2), x, (top + y0) / 2 + 0.08, z);
    add(new T.BoxGeometry(0.56, 0.12, 0.36), x, top - 0.06, z);
  }
  add(new T.BoxGeometry(0.2, 1.65, 0.2), 0.3, y0 + 0.95, -1.18);
  add(new T.BoxGeometry(0.24, 0.12, 0.7), 0.3, y0 + 1.78, -0.92);
  return g;
}
