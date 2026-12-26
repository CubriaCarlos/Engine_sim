import * as T from 'three';

function castingBump(): T.CanvasTexture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const img = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = 120 + Math.random() * 70 + (Math.random() < 0.06 ? 50 : 0);
    img.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  // Extruded parts carry UVs in millimetres.
  t.repeat.set(1 / 46, 1 / 46);
  t.anisotropy = 4;
  return t;
}
const bump = castingBump();

const std = (color: number, metalness: number, roughness: number, extra: Partial<T.MeshStandardMaterialParameters> = {}) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, ...extra });
const cast = (color: number, metalness: number, roughness: number) =>
  std(color, metalness, roughness, { bumpMap: bump, bumpScale: 0.5 });

export const mat = {
  caseGrey: cast(0x6d7274, 0.62, 0.52),
  headGrey: cast(0x7b8082, 0.62, 0.5),
  cover: cast(0xa9adad, 0.72, 0.38),
  coverSmooth: std(0xa9adad, 0.72, 0.34),
  rocker: cast(0x55595b, 0.55, 0.45),
  alloy: std(0xc3c7c7, 0.85, 0.34),
  piston: std(0xd3d5d2, 0.8, 0.36),
  pistonCrown: std(0x8f8a80, 0.45, 0.62),
  steel: std(0xb3b8bb, 0.95, 0.24),
  forged: std(0x7c7f80, 0.85, 0.42),
  gear: std(0x9da2a2, 0.95, 0.28),
  subGear: std(0x7e868b, 0.95, 0.32),
  darkSteel: std(0x4a4e50, 0.9, 0.4),
  liner: std(0x9a9d9c, 0.8, 0.28),
  chrome: std(0xe3e6e6, 1, 0.12),
  header: std(0xb5aa9c, 0.98, 0.24),
  bolt: std(0xd4d2bd, 0.95, 0.3),
  spring: std(0x5f8f86, 0.75, 0.35),
  clutchSpring: std(0xb8b3a4, 0.9, 0.3),
  lining: std(0x6e4a2c, 0.05, 0.86),
  backing: std(0xb0986a, 0.75, 0.45),
  plate: std(0xc6cbcd, 0.95, 0.2),
  brass: std(0xd0a13c, 0.95, 0.3),
  copper: std(0xb7602f, 0.85, 0.38),
  carb: cast(0xb6b9b7, 0.75, 0.42),
  rubber: std(0x1f2021, 0, 0.85),
  hose: std(0x26282a, 0, 0.7),
  plastic: std(0x2a2d2e, 0.02, 0.6),
  filter: std(0xc8743a, 0, 0.95),
  radiator: std(0x232627, 0.5, 0.55),
  oilFilter: std(0x20242a, 0.3, 0.4),
  porcelain: std(0xf4f3ee, 0, 0.25),
  chainPlate: std(0x8b7f66, 0.9, 0.35),
  slipper: std(0x3a2f27, 0, 0.6),
  wheel: std(0xa4a8aa, 0.7, 0.38),
  tyre: std(0x262728, 0, 0.93),
  groove: std(0x090a0a, 0, 1),
  gasket: std(0x646b6b, 0.5, 0.6),
  bearing: std(0xc9a878, 0.85, 0.35),
  fuel: new T.MeshStandardMaterial({ color: 0xe6a51f, metalness: 0, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }),
};
export type Mat = keyof typeof mat;

/** Glassy rim-lit version of a part so you can see through it without losing its shape. */
export function ghostOf(color: T.Color): T.ShaderMaterial {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    uniforms: { tint: { value: color.clone().lerp(new T.Color(0xffffff), 0.35) } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-p.xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 tint; varying vec3 vN; varying vec3 vV;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        gl_FragColor = vec4(tint, 0.035 + 0.42 * pow(f, 2.6));
        #include <colorspace_fragment>
      }`,
  });
}
