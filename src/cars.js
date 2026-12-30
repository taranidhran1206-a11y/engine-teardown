// Every car the simulator knows. Geometry is in units of 100 mm, torque in Nm.
// `est` lists what could not be found in a published source and is this project's own estimate.

const even = (order) => { const at = []; order.forEach((c, i) => { at[c - 1] = (i * 720) / order.length }); return at }

export const CARS = {
  m4: {
    id: 'm4', make: 'BMW', name: 'M4', model: 'BMW M4 Competition G82', engine: 'S58', layout: 'Inline-six', spec: '2993 cc · 84.0 × 90.0 mm · DOHC 24V', aspiration: 'Twin-turbo',
    bore: 0.42, throw: 0.45, rod: 1.44, cr: 9.3, idle: 780, scale: 8000, turbo: true, vacuum: -0.05, revUp: 5200,
    fire: [1, 5, 3, 6, 2, 4], fireAt: even([1, 5, 3, 6, 2, 4]), gaps: 'Every 120°',
    presets: [['Idle', 0], ['Cruise', 2600], ['Boost', 5500], ['Redline', 1e5]],
    maps: [
      { name: 'Competition', note: '510 PS, 650 Nm', limit: 7200, boost: 1.7, curve: [[0, 0], [600, 170], [1200, 300], [2000, 500], [2750, 650], [5500, 650], [5870, 606], [6250, 573], [7200, 478], [8000, 380]] },
      { name: 'Base M4', note: '480 PS, 550 Nm', limit: 7200, boost: 1.35, curve: [[0, 0], [600, 170], [1200, 290], [2000, 460], [2650, 550], [6130, 550], [6250, 539], [7200, 455], [8000, 370]] },
    ],
    ecu: { unit: 'Bosch MG1CS049', rail: 350, rich: 0.88, cam: ['VANOS', 38], quirk: 'Valvetronic meters air at the valves, so the throttle stays nearly open and idle vacuum is tiny.' },
    tone: { f: [92, 214, 468, 1130], air: 0.05, drive: 1 },
    est: ['boost pressure', 'idle speed', 'ignition, mixture and injector values'],
    sources: [['ECU type, tuner listing', 'https://www.urotuning.com/products/mmx-s58-dme-software-mmr80-0000'], ['Engine data, BMW training manual', 'https://bmwtechinfo.bmwgroup.com/tech_training_manual/ST1926%20S58%20Engine.pdf'], ['Power, torque, redline', 'https://www.bmwblog.com/?p=384919']],
  },
  gt3: {
    id: 'gt3', make: 'Porsche', name: '911 GT3', model: 'Porsche 911 GT3 992', engine: '4.0 GT3', layout: 'Flat-six', spec: '3996 cc · 102.0 × 81.5 mm · DOHC 24V', aspiration: 'Naturally aspirated',
    bore: 0.51, throw: 0.4075, rod: 1.4, cr: 13.3, idle: 850, scale: 10000, turbo: false, vacuum: -0.62, revUp: 8200,
    fire: [1, 6, 2, 4, 3, 5], fireAt: even([1, 6, 2, 4, 3, 5]), gaps: 'Every 120°',
    n: 3, pitch: 1.18, banks: [90, -90], split: true, chainEnd: 1,
    presets: [['Idle', 0], ['Cruise', 3000], ['Torque', 6100], ['Redline', 1e5]],
    maps: [
      { name: 'In gear', note: '9,000 rpm limit', limit: 9000, curve: [[0, 0], [700, 180], [1000, 250], [2000, 330], [3000, 390], [4500, 435], [6100, 470], [7500, 452], [8400, 426], [9000, 385], [9500, 300]] },
      { name: 'Parked', note: '3,800 rpm limit', limit: 3800, free: true, curve: [[0, 0], [700, 180], [1000, 250], [2000, 330], [3000, 390], [4500, 435]] },
    ],
    ecu: { unit: 'Bosch MG1CP007', rail: 200, rich: 0.88, cam: ['VarioCam', 45], quirk: 'Standing still, the factory software stops the engine at 3,800 rpm. In gear it runs to 9,000.' },
    tone: { f: [118, 276, 640, 1520], air: 0.13, drive: 1.25 },
    est: ['idle speed', 'fuel pressure', 'ignition, mixture and injector values'],
    sources: [['ECU type, tuner release', 'https://rennlist.com/forums/992/1514290-tuning-is-finally-possible-on-the-locked-992-1-and-992-2-ecus.html'], ['3,800 rpm static limiter', 'https://www.litchfieldmotors.com/porsche/porsche-992-1-gt3/porsche-992-1-gt3-ecu-tuning/'], ['Engine, Porsche press kit', 'https://media.porsche.com/mediakit/911-gt3/en/the-new-911-gt3/engine-and-transmission'], ['Bore, stroke, compression', 'https://www.auto-data.net/en/porsche-911-992-gt3-4.0-510hp-pdk-42482'], ['Firing order', 'https://en.wikipedia.org/wiki/Firing_order']],
  },
  f488: {
    id: 'f488', make: 'Ferrari', name: '488', model: 'Ferrari 488 GTB', engine: 'F154 CB', layout: 'Flat-plane V8', spec: '3902 cc · 86.5 × 83.0 mm · DOHC 32V', aspiration: 'Twin-turbo',
    bore: 0.4325, throw: 0.415, rod: 1.42, cr: 9.4, idle: 900, scale: 10000, turbo: true, vacuum: -0.55, revUp: 7000,
    fire: [1, 5, 3, 7, 4, 8, 2, 6], fireAt: even([1, 5, 3, 7, 4, 8, 2, 6]), gaps: 'Every 90°',
    n: 4, pitch: 0.96, banks: [45, -45], chainEnd: 1,
    presets: [['Idle', 0], ['Cruise', 2600], ['Torque', 3600], ['Redline', 1e5]],
    maps: [
      { name: '7th', note: '760 Nm', limit: 8000, boost: 1.3, curve: [[0, 0], [700, 190], [1000, 330], [2000, 600], [3000, 760], [4750, 760], [5500, 742], [6500, 690], [7250, 635], [8000, 588], [8600, 480]] },
      { name: '4th–6th', note: 'Held back', limit: 8000, boost: 1.15, curve: [[0, 0], [700, 180], [1000, 310], [2000, 500], [3000, 610], [5500, 690], [6500, 672], [7250, 632], [8000, 588], [8600, 480]] },
      { name: '1st–3rd', note: 'Capped', limit: 8000, boost: 1, curve: [[0, 0], [700, 170], [1000, 290], [2000, 440], [3000, 530], [4500, 600], [6000, 650], [7000, 640], [8000, 588], [8600, 480]] },
    ],
    ecu: { unit: 'Bosch MED17.3.5', rail: 200, rich: 0.86, cam: ['Cam phasing', 40], quirk: 'Variable Torque Management: the full 760 Nm is only released in 7th gear. Lower gears build torque with revs, so it pulls like a bigger engine without turbos.' },
    tone: { f: [128, 300, 690, 1640], air: 0.06, drive: 1.2 },
    est: ['boost pressure', 'torque in gears 1 to 6', 'idle speed', 'fuel pressure', 'ignition, mixture and injector values'],
    sources: [['ECU type, tuner listing', 'https://www.dyno-chiptuningfiles.com/tuning-file/ferrari-488-gtbspider-39-v8-bi-turbo-670hp/'], ['Torque by gear, Ferrari', 'https://www.ferrari.com/en-US/auto/488-gtb'], ['Engine data', 'https://en.wikipedia.org/wiki/Ferrari_F154_engine'], ['Firing order', 'https://en.wikipedia.org/wiki/Firing_order']],
  },
  huracan: {
    id: 'huracan', make: 'Lamborghini', name: 'Huracán', model: 'Lamborghini Huracán EVO', engine: '5.2 V10', layout: 'V10', spec: '5204 cc · 84.5 × 92.8 mm · DOHC 40V', aspiration: 'Naturally aspirated',
    bore: 0.4225, throw: 0.464, rod: 1.54, cr: 12.7, idle: 900, scale: 10000, turbo: false, vacuum: -0.6, revUp: 7800,
    fire: [1, 6, 5, 10, 2, 7, 3, 8, 4, 9], gaps: '90° then 54°',
    // Both rods of a pair share one crankpin on a 90° V, so the gaps alternate instead of being an even 72°.
    fireAt: [0, 288, 432, 576, 144, 90, 378, 522, 666, 234],
    n: 5, pitch: 0.9, banks: [45, -45], chainEnd: -1,
    presets: [['Idle', 0], ['Cruise', 3000], ['Torque', 6500], ['Redline', 1e5]],
    maps: [
      { name: 'EVO', note: '640 PS, 600 Nm', limit: 8500, curve: [[0, 0], [700, 220], [1000, 330], [2000, 420], [3000, 470], [4500, 540], [6500, 600], [8000, 561], [8500, 515], [9000, 420]] },
      { name: 'EVO RWD', note: '610 PS, 560 Nm', limit: 8500, curve: [[0, 0], [700, 215], [1000, 320], [2000, 400], [3000, 445], [4500, 508], [6500, 560], [8000, 536], [8500, 492], [9000, 400]] },
    ],
    ecu: { unit: 'Bosch MED17.1.1', rail: 200, rich: 0.88, cam: ['Cam phasing', 42], dual: true, quirk: 'Two injection systems: port injectors at light load, direct injectors joining in when you ask for power. Sparks come 90° then 54° apart, which gives the V10 its hard-edged beat.' },
    tone: { f: [136, 330, 800, 1850], air: 0.14, drive: 1.35 },
    est: ['rev limit', 'idle speed', 'fuel pressure', 'port and direct injection split', 'ignition, mixture and injector values'],
    sources: [['ECU type, tuner listing', 'https://www.ziptuning.com/ecu-tuning-file/bosch-med17-1-1-4t0907552-4t0907552a-1411-ecu-tuning-files/'], ['Firing order and 54°/90° gaps, Audi (same engine)', 'https://www.audi.com/en/the-sheer-joy-of-driving-redefined-audi-r8-v10-performance-rwd-until-2024-14405/the-engine-legendary-ten-cylinder-on-the-road-and-the-racetrack-14408'], ['Power, torque, compression', 'https://openers.jp/en/car/car_news/1742022'], ['Dual injection', 'https://lambocars.com/lamborghini-huracan-evo-specs-performance/']],
  },
}
