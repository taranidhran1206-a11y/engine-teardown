# Engine teardown

Interactive 3D engine teardown simulators. Start an engine, rev it, pull it apart, and click any part.

| Car | Engine | Engine computer | Behaviour that is modelled |
| --- | --- | --- | --- |
| BMW M4 | S58 twin-turbo straight-six | Bosch MG1CS049 | Competition and base maps, Valvetronic vacuum |
| Porsche 911 GT3 (992) | 4.0 flat-six | Bosch MG1CP007 | 9,000 rpm in gear, 3,800 rpm when parked |
| Ferrari 488 GTB | F154 CB twin-turbo V8 | Bosch MED17.3.5 | Torque released by gear, 760 Nm only in 7th |
| Lamborghini Huracán EVO | 5.2 V10 | Bosch MED17.1.1 | 90°/54° firing, port plus direct injection |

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
- `classic.html`: all four cars, in a drawing-board layout after the RB-26 simulator, with dial gauges, numbered parts,
  hold-to-crank start, layer-by-layer strip-down, dark mode and factory paint colours.

| Where | What |
| --- | --- |
| `src/cars.js` | Every car's figures, ECU maps, firing order and sources |
| `src/sim.js` | Engine and ECU model: revs, turbo spool, torque curve, valve lift, cylinder pressure |
| `src/audio.js` | Synthesised engine, turbo, blow-off and starter sound (Web Audio) |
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
