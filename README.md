# Engine teardown

Interactive 3D engine teardown simulators. Start an engine, rev it, pull it apart, and click any part.

| Car | Engine | Engine computer | Behaviour that is modelled |
| --- | --- | --- | --- |
| BMW M4 | S58 twin-turbo straight-six | Bosch MG1CS049 | Competition and base maps, Valvetronic vacuum |
| Porsche 911 GT3 (992) | 4.0 flat-six | Bosch MG1CP007 | 9,000 rpm in gear, 3,800 rpm when parked |
| Ferrari 488 GTB | F154 CB twin-turbo V8 | Bosch MED17.3.5 | Torque released by gear, 760 Nm only in 7th |
| Lamborghini Huracán EVO | 5.2 V10 | Bosch MED17.1.1 | 90°/54° firing, port plus direct injection |
| Nissan Skyline GT-R R34 | RB26DETT twin-turbo straight-six | Nissan ECCS | Six throttles, factory and tuned boost |
| Toyota Supra A80 | 2JZ-GTE straight-six | Toyota TCCS | Second turbo joins at about 4,000 rpm |
| Ford Mustang GT S550 | 5.0 cross-plane V8 | Ford PCM | Uneven bank firing from the cross-plane crank |
| Subaru WRX STI | EJ257 turbo flat-four | Denso SH7058 | Unequal headers, top-mount intercooler |
| Audi RS 3 8V | 2.5 turbo inline-five | Bosch MED17.1.62 | 1-2-4-5-3 firing, dual injection |
| Honda S2000 | F20C inline-four | Honda PGM-FI | VTEC cam change at about 5,900 rpm |

Each car lives in `src/cars.js` with its sources and a list of what is estimated. These model what the
factory software does; none of it is manufacturer code.

```bash
npm install
npm run dev      # local development: / and /classic.html
npm run build    # two self-contained files: dist/index.html and dist/classic.html
npm run site     # build, then lay the pages out in docs/ for GitHub Pages
```

Needs Node 20.19 or newer. Both files run on any static host or straight from disk.

Two pages share the same engines, simulation and sound:

- `index.html`: the M4 only, with full-page paint colours, exploded view, instrument dock.
- `classic.html`: all ten cars, in a drawing-board layout after the RB-26 simulator, with dial gauges, numbered parts,
  hold-to-crank start, layer-by-layer strip-down, dark mode and factory paint colours.

## Sound

The engine note is generated, not played back. `tools/sound/voice.py` measured each car's tone from recordings of the real thing: how strong every
half-order of crank speed is on and off the throttle, how the exhaust colours it by frequency, and how rough it is. `src/voice.js` turns those
numbers (`src/voices.json`, about 11 KB for ten cars) into seamless loops at a ladder of engine speeds, all locked to the same crank angle.
An earlier version cut the recordings into short slices to follow the revs. It sounded choppy, so it was dropped.

The untouched recordings can still be played, under CC BY 3.0 or CC0, with every author credited on the page and in `src/sounds/`. They come from
Wikimedia Commons, the [Open Car Sound Library](https://opencarsounds.com/), and the clips curated by
[350Chev](https://github.com/Jxstrr0/350Chev) and [Redline](https://github.com/fggngnd-dot/Redline). Known limits:

- RS 3: the tone at higher revs comes from an Audi TT RS, which has the same five-cylinder engine.
- S2000: no idle recording was found, so its idle is worked out from the higher revs.
- Supra: recorded up to about 3,500 rpm; the tone above that is worked out from below it.
- The starter, turbo and exhaust pops are made up, not measured.

## Pedal and nitrous

Hold the pedal (or W) for full throttle, and the round blue button (or N) for nitrous. It is a simulated 100 PS shot that sprays only at full
throttle above 2,500 rpm, pulls the spark back 4 degrees, and lasts about 9 seconds before the bottle needs to refill. None of these cars
came with it. The hiss is a real recording of compressed gas by [brunoboselli](https://freesound.org/people/brunoboselli/sounds/457294/), CC0.

| Where | What |
| --- | --- |
| `src/cars.js` | Every car's figures, ECU maps, firing order and sources |
| `src/sim.js` | Engine and ECU model: revs, turbo spool, torque curve, valve lift, cylinder pressure |
| `src/voice.js`, `src/voices.json` | Builds each car's engine note from the measurements |
| `src/engine-sound.js` | Plays it: throttle, starter, turbo, pops, limiter, open air |
| `src/recorded.js` | Plays the real clips untouched |
| `src/sounds/`, `public/audio/` | Each recording and the engine-speed map measured from it |
| `src/audio.js` | The sound desk, and the first, plainer engine sound (Street and Track) |
| `src/scene/engine.js` | The straight-six, part by part |
| `src/scene/vee.js` | Flat and V engines, laid out from a car's own numbers |
| `src/ui/carArt.jsx` | Side views of the cars |
| `src/scene/stage.js` | Renderer, camera, picking, labels |
| `src/ui/`, `src/App.jsx` | Interface of the first page |
| `src/classic/` | Interface and strip-down order of the classic page |

Keys: `W` accelerator, `E` take apart, `Space` freeze, arrows turn the engine, `Esc` clear.

Bore, stroke, firing order, peak power and peak torque follow published figures. Boost, temperatures, ignition,
mixture and part shapes are simplified for learning, not engineering data. A fan project, not affiliated with any car maker.
Concept, and the classic page's layout, follow the [RB-26 TT Teardown Simulator](https://alaaddingg.github.io/rb26/);
all code, models and drawings here are original.
