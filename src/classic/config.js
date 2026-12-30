import { Vector3 } from 'three'

export const ASSEMBLIES = [
  { id: 'block', code: 'BLK', name: 'Block and accessories' },
  { id: 'head', code: 'HED', name: 'Head and valvetrain' },
  { id: 'crank', code: 'ROT', name: 'Rotating assembly' },
  { id: 'turbo', code: 'TRB', name: 'Turbo system' },
  { id: 'intake', code: 'INT', name: 'Intake and cooling' },
  { id: 'exhaust', code: 'EXH', name: 'Exhaust' },
  { id: 'fuel', code: 'IGN', name: 'Fuel and ignition' },
]

/** Fold the engine's own groups into the seven assemblies above and number every part. */
export function regroup(parts) {
  const n = {}
  for (const p of parts) {
    if (p.group === 'timing') p.group = 'head'
    if (p.group === 'aux') p.group = 'block'
    if (/frontmanifold|rearmanifold|exhaustmanifold|downpipe|heatshield/.test(p.id)) p.group = 'exhaust'
    const code = ASSEMBLIES.find((a) => a.id === p.group).code
    n[code] = (n[code] || 0) + 1; p.code = `${code}-${String(n[code]).padStart(2, '0')}`
  }
}

// Strip-down order, outside in. Whatever is not listed stays: crank, rods, pistons, valves, flywheel, damper.
const LAYERS = [
  ['Covers and air box off', ['topcover', 'airbox', 'heatshield', 'harness', 'coolanthoses']],
  ['Intake off', ['inlets', 'chargepipe', 'throttle', 'manifold', 'cooler']],
  ['Turbos and exhaust off', /^(front|rear)(manifold|turbine|turbinewheel|core|compwheel|compressor|wastegate|lines|downpipe)$/],
  ['Accessories and fuel off', ['belt', 'tensioner', 'alternator', 'compressor', 'waterpump', 'coils', 'injectors', 'rail', 'hpfp', 'oilfilter', 'starter', 'mounts', 'coreplugs']],
  ['Covers off', ['camcover', 'timingcover', 'frontcover']],
  ['Valvetrain drive off', ['intakecam', 'exhaustcam', 'camcaps', 'valvetronic', 'chain', 'vanos', 'guides', 'plugs']],
  ['Cylinder head off', ['head', 'headbolts', 'gasket']],
  ['Rotating assembly only', ['pan', 'maincaps', 'block', 'liners', 'cranksprocket']],
]
const START = 0.02, STEP = 0.117, TRAVEL = 0.16
const at = (i) => START + i * STEP
export const layerName = (t) => { let name = 'Assembled'; LAYERS.forEach(([n], i) => { if (t > at(i) + TRAVEL * 0.6) name = n }); return name }

const plan = new WeakMap()
export function strip(p) {
  if (!plan.has(p)) {
    const i = p.layer !== undefined ? p.layer ?? -1 : LAYERS.findIndex(([, ids]) => (Array.isArray(ids) ? ids.includes(p.id) : ids.test(p.id)))
    const dir = p.move.lengthSq() > 0.01 ? p.move.clone().normalize().multiplyScalar(3.4) : new Vector3(0, -2.6, 0)
    plan.set(p, i < 0 ? null : { from: at(i), to: at(i) + TRAVEL, dir })
  }
  return plan.get(p)
}
/** Inner parts are only named once the layer hiding them has gone. */
strip.after = { coils: 0.12, intakecam: 0.6, exhaustcam: 0.6, chain: 0.6, pistons: 0.9, crank: 0.9, rods: 0.9, exhaustvalves: 0.9, intakevalves: 0.9 }

const LABELS = ['topcover', 'camcover', 'head', 'block', 'pan', 'timingcover', 'flywheel', 'damper', 'airbox', 'inlets', 'chargepipe', 'manifold', 'frontmanifold', 'frontturbine', 'rearcompressor', 'frontdownpipe', 'coils', 'intakecam', 'exhaustcam', 'chain', 'pistons', 'rods', 'crank', 'exhaustvalves', 'intakevalves']

/** The M4 has a hand-picked set; the other engines mark their own parts. */
export const labelSet = (parts) => (parts.some((p) => p.layer !== undefined) ? parts.filter((p) => p.label != null).map((p) => p.id) : LABELS)

// Factory paint names. fill, text on fill, and accent text that reads on paper and on black.
export const ACCENTS = {
  portimao: { car: 'm4', name: 'Portimao Blue', fill: '#0f5fb8', on: '#ffffff', light: '#0b57ab', dark: '#63b3ff' },
  saopaulo: { car: 'm4', name: 'São Paulo Yellow', fill: '#e6d91f', on: '#17170f', light: '#746900', dark: '#ece02c' },
  isle: { car: 'm4', name: 'Isle of Man Green', fill: '#0c6e50', on: '#ffffff', light: '#0a6348', dark: '#4fd6a2' },
  toronto: { car: 'm4', name: 'Toronto Red', fill: '#c5121e', on: '#ffffff', light: '#bb0f1a', dark: '#ff6a5c' },
  python: { car: 'gt3', name: 'Python Green', fill: '#2f8f3a', on: '#ffffff', light: '#23762d', dark: '#6fdc72' },
  shark: { car: 'gt3', name: 'Shark Blue', fill: '#0b72c9', on: '#ffffff', light: '#0a63af', dark: '#62b6ff' },
  guards: { car: 'gt3', name: 'Guards Red', fill: '#c8101f', on: '#ffffff', light: '#bb0e1b', dark: '#ff6a5c' },
  racing: { car: 'gt3', name: 'Racing Yellow', fill: '#f1c40f', on: '#17170f', light: '#7d6200', dark: '#f7d02c' },
  corsa: { car: 'f488', name: 'Rosso Corsa', fill: '#cf0a14', on: '#ffffff', light: '#bf0912', dark: '#ff6257' },
  modena: { car: 'f488', name: 'Giallo Modena', fill: '#f4c20d', on: '#17170f', light: '#7d6200', dark: '#f9cf33' },
  tdf: { car: 'f488', name: 'Blu Tour de France', fill: '#23407e', on: '#ffffff', light: '#23407e', dark: '#8fb0f5' },
  borealis: { car: 'huracan', name: 'Arancio Borealis', fill: '#e4570c', on: '#16110d', light: '#b04005', dark: '#ff8a45' },
  mantis: { car: 'huracan', name: 'Verde Mantis', fill: '#5cb82c', on: '#10160c', light: '#33761a', dark: '#8be35c' },
  cepheus: { car: 'huracan', name: 'Blu Cepheus', fill: '#1592cf', on: '#0b1318', light: '#0b6a9b', dark: '#58c4f7' },
  bayside: { car: 'r34', name: 'Bayside Blue', fill: '#1c55c4', on: '#ffffff', light: '#184bae', dark: '#7aa8ff' },
  midnight: { car: 'r34', name: 'Midnight Purple', fill: '#4a2f7d', on: '#ffffff', light: '#4a2f7d', dark: '#b99cf5' },
  active: { car: 'r34', name: 'Active Red', fill: '#c4131f', on: '#ffffff', light: '#b8101b', dark: '#ff6a5c' },
  renaissance: { car: 'supra', name: 'Super Red', fill: '#cc1420', on: '#ffffff', light: '#bb0f1a', dark: '#ff6a5c' },
  alpineyellow: { car: 'supra', name: 'Solar Yellow', fill: '#f3bd12', on: '#17170f', light: '#7b5f00', dark: '#f8ca34' },
  royal: { car: 'supra', name: 'Royal Sapphire', fill: '#1d4f9e', on: '#ffffff', light: '#1d4f9e', dark: '#7fb0ff' },
  tripleyellow: { car: 'mustang', name: 'Triple Yellow', fill: '#f2c80f', on: '#17170f', light: '#7a6100', dark: '#f8d331' },
  racered: { car: 'mustang', name: 'Race Red', fill: '#cf1420', on: '#ffffff', light: '#bd0f1a', dark: '#ff6a5c' },
  impact: { car: 'mustang', name: 'Deep Impact Blue', fill: '#1b3f92', on: '#ffffff', light: '#1b3f92', dark: '#86a9ff' },
  rally: { car: 'wrx', name: 'World Rally Blue', fill: '#1747b8', on: '#ffffff', light: '#1747b8', dark: '#7ea6ff' },
  sunrise: { car: 'wrx', name: 'Sunrise Yellow', fill: '#efc50d', on: '#17170f', light: '#7a6200', dark: '#f6d02f' },
  lightning: { car: 'wrx', name: 'Lightning Red', fill: '#c5141f', on: '#ffffff', light: '#b8101b', dark: '#ff6a5c' },
  kyalami: { car: 'rs3', name: 'Kyalami Green', fill: '#4fae35', on: '#0d160a', light: '#2d731b', dark: '#83e066' },
  catalunya: { car: 'rs3', name: 'Catalunya Red', fill: '#b9101c', on: '#ffffff', light: '#ad0e19', dark: '#ff6a5c' },
  turbo: { car: 'rs3', name: 'Turbo Blue', fill: '#1a7fd6', on: '#ffffff', light: '#1266b0', dark: '#6cb7ff' },
  formula: { car: 's2000', name: 'New Formula Red', fill: '#cd1220', on: '#ffffff', light: '#bb0f1b', dark: '#ff6a5c' },
  spa: { car: 's2000', name: 'Spa Yellow', fill: '#f2cb12', on: '#17170f', light: '#7a6200', dark: '#f8d636' },
  suzuka: { car: 's2000', name: 'Suzuka Blue', fill: '#1f5fc0', on: '#ffffff', light: '#1b53a8', dark: '#7db1ff' },
}
export const paintsFor = (car) => Object.entries(ACCENTS).filter(([, a]) => a.car === car)
export const PAPER = { light: { bg: '#f3f3f0', ink: '#14161a' }, dark: { bg: '#0d0f12', ink: '#e9ebee' } }
export const theme = (s) => { const a = ACCENTS[s.paint], p = PAPER[s.dark ? 'dark' : 'light']; return { floor: s.dark ? '#3a3d42' : p.bg, ink: p.ink, accent: a.fill, cover: a.fill } }
