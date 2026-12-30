import * as THREE from 'three'

function grain(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4
  return t
}
const speckle = (amount, blur) => (g, s) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, s, s)
  for (let i = 0; i < s * s * 0.22; i++) {
    const v = 128 + (Math.random() - 0.5) * amount, r = blur * (0.4 + Math.random())
    g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.arc(Math.random() * s, Math.random() * s, r, 0, 7); g.fill()
  }
}

export function makeMaterials() {
  const cast = grain(256, speckle(190, 1.3)), crinkle = grain(256, speckle(255, 2.4))
  cast.repeat.set(3, 3); crinkle.repeat.set(3.4, 3.4)
  const m = (color, metalness, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra })
  return {
    cast: m('#b4b7ba', 0.82, 0.5, { bumpMap: cast, bumpScale: 0.9, roughnessMap: null }),
    castDark: m('#7b7f84', 0.8, 0.55, { bumpMap: cast, bumpScale: 1 }),
    machined: m('#d9dcdf', 1, 0.24),
    steel: m('#a7abb0', 1, 0.3),
    forged: m('#868b90', 1, 0.36),
    dark: m('#3a3d41', 0.9, 0.42),
    iron: m('#6a5f58', 0.75, 0.62, { bumpMap: cast, bumpScale: 1.3 }),
    turbine: m('#77675d', 0.8, 0.55, { bumpMap: cast, bumpScale: 1.2, emissive: '#ff2400', emissiveIntensity: 0 }),
    manifold: m('#8a7564', 0.85, 0.48, { bumpMap: cast, bumpScale: 0.8, emissive: '#ff2400', emissiveIntensity: 0 }),
    tinted: m('#9c8f9e', 1, 0.3),
    crinkle: m('#17181a', 0.25, 0.62, { bumpMap: crinkle, bumpScale: 2.2 }),
    cover: m('#17181a', 0.25, 0.62, { bumpMap: crinkle, bumpScale: 2.2 }),
    plastic: m('#1d1f21', 0.05, 0.55, { bumpMap: cast, bumpScale: 0.5 }),
    gloss: m('#101113', 0.3, 0.22),
    rubber: m('#141515', 0, 0.82),
    belt: m('#1b1c1c', 0, 0.75, { side: THREE.DoubleSide }),
    gold: m('#c79a45', 1, 0.33),
    copper: m('#c0774b', 1, 0.34),
    ceramic: m('#efece4', 0, 0.35),
    red: m('#c4131e', 0.15, 0.42),
    blueM: m('#1b62b8', 0.15, 0.42),
    skyM: m('#77bfe8', 0.15, 0.42),
    fins: m('#a9adb1', 0.9, 0.42, { side: THREE.DoubleSide }),
    blades: m('#cfd3d6', 1, 0.26, { side: THREE.DoubleSide }),
    hotBlades: m('#6f6259', 0.9, 0.42, { side: THREE.DoubleSide }),
  }
}

/** Studio light for reflections: soft boxes overhead, plus a floor in the paint colour. */
export function makeEnvironment(renderer, paint) {
  const s = new THREE.Scene(), geo = new THREE.PlaneGeometry(1, 1)
  const panel = (w, h, x, y, z, k, color = '#fff') => {
    const p = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }))
    p.scale.set(w, h, 1); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p)
  }
  s.background = new THREE.Color('#5c5e61').lerp(new THREE.Color(paint), 0.08)
  panel(9, 5, 0, 8, 1, 8); panel(3, 9, 9, 3, 6, 7); panel(3, 8, -9, 3, 5, 4.5); panel(10, 2, 0, 4, -9, 5); panel(1.2, 9, 3, 2, 10, 5)
  panel(24, 24, 0, -7, 0, 0.32, paint); panel(5, 6, -7, 1, -7, 0.05); panel(5, 6, 7, -1, 1, 0.05)
  const gen = new THREE.PMREMGenerator(renderer), rt = gen.fromScene(s, 0.02)
  gen.dispose(); s.traverse((o) => o.material?.dispose()); geo.dispose()
  return rt
}
