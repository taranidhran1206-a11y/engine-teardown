import { create } from 'zustand'

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

export const useStore = create((set) => ({
  car: 'm4',
  map: 0, // which of the car's ECU maps is loaded
  swapping: false,
  garage: false,
  paint: 'saopaulo',
  selected: null,
  isolated: null,
  hovered: null,
  explode: 0, // target, 0..1
  labels: true,
  spin: !calm,
  xray: false,
  flow: false,
  sound: true,
  slow: 20, // the picture runs this many times slower than the engine
  paused: false,
  phase: 'off', // off | cranking | running
  panel: false, // parts drawer on small screens
  dark: false,
  burn: true, // combustion glow
  voice: 'real', // real | loud: built from measurements of the real car. street | track: the first, plainer sound
  peek: null, // assembly under the pointer
  data: false, // gauge drawer on small screens
  set,
}))

export const get = useStore.getState
export const setState = useStore.setState
