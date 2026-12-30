# Status

Six engines on one simulator, 26 December 2026. Tests: 445 passing, the shared ones on every engine. On GitHub, which publishes `main` at
https://cubriacarlos.github.io/Engine_sim/.

## Engines
| Folder in `src/engines/` | Layout | Parts | Data quality |
|---|---|---|---|
| `cb500` (PC26) | twin, 180° crank, 499 cc, carburettors | 61 | mostly service figures |
| `cbr600f3` (PC31) | four, flat crank, 1-2-4-3, 599 cc, carburettors | 60, no balancer or separate primary gear, but an oil cooler | headline figures sourced, most settings estimated |
| `cbf600n` (PC38) | the F3's four, detuned, 599 cc, carburettors | 59, no oil cooler | figures, teeth, jets and clearances sourced, cams and positions estimated |
| `vtr1000f` (SC36) | 90° V-twin, one crank pin, 996 cc, carburettors | 77, each cylinder with its own head | service manual |
| `vfr800` (RC46-2) | 90° V4, 180° crank, VTEC, 782 cc, injection | 73 | service manual, but fuel pressure and clutch plate count estimated |
| `ps125i` (JF17) | flat single, SOHC with rockers, 125 cc, injection, belt drive | 46, most of them its own drawings | service manual of the SH125i, which has the same engine |

The carburetted CB600F Hornet is built on the F3's engine too, and would need its own folder with its own cams, compression, carburettors
and exhaust. `cbf600n` is the nearest start: it already has the Hornet's airbox. The CBF600 of 2008, injected, is a different engine (67 × 42.5 mm).

### CBF600N
- **Shared with the F3, not copied:** castings, crank, clutch and gearbox come from the F3's layout and wording. By Honda's part numbers the
  gearbox really is the same, tooth for tooth, and so is the final drive. What differs behind it is the chain, eight links longer, and the disc.
- **Its own:** 11.6:1, softer cams, 34 mm carburettors, the Hornet's airbox behind them, four-into-two-into-one exhaust with
  catalysts, no oil cooler, 11,500 redline.
- **Estimated:** cam timing and lift, exhaust valve size, rev limit, pilot screw, float height, needle clip, full scale of the rev counter, which cylinders
  share a pipe, and where airbox and pipes sit. No drawing or photograph was measured for them.
- **An old bug it brought to light, fixed for all engines:** while the crank slowed, a cylinder could end the same cycle twice. The second one had no work and no
  filling, so Symptoms could blame a healthy cylinder for a moment and Measure could flash a zero.

### Cam chain slack
- **New fault, on every engine:** a tired cam chain tensioner. Past full lift the valve springs push the cams ahead of their chain. What the
  tensioner cannot hold goes slack and snaps tight when the next lobe pushes back. `src/sim/chain.ts` works out where from the cam lobes.
- **It came from a real bike.** The owner's CB500 ticks once per cycle at warm idle. `docs/noise-hunt/report.html` tells how the recording was
  read. The tensioner is the best match, one cylinder's loose valves are still possible, and nobody has opened the engine yet.
- **Tuned to that recording:** the rattle's loudness, tone, length, unevenness and how cold oil hushes it. Not tuned: its angle, 557 degrees, against
  530 to 605 measured. How much the tensioner has to lose before it lets go is a guess, and so are the valve springs.
- A healthy engine sounds the same as before, to the bit.
- **What the recording also showed:** a real engine whirs all the time, louder with revs, and the simulated one hardly does above 3 kHz. The primary
  gears do sing at 38 and 76 per crank turn, as a band of noise and not as a pure tone.

### Pedals
- **Drawn on every bike with gears:** the gear pedal on the left with its rod, shaft, claw and the sprung roller that holds each gear, and the
  brake pedal on the right. It pulls a rod to the CB500's drum, and pushes a master cylinder on the others. Each turns on a footrest. The
  scooter has no pedals, so its drum got the arm and cable that the lever on the bars pulls.
- **They move with the controls and the mouse works them.** Drag the gear pedal up or down to change gear, hold the brake to brake. The
  same is on each one's card and on the keys.
- **Gears and brakes work on the stand.** The engine turns the back wheel in the air, about 10 km/h in first at idle. It runs on in neutral, and
  braking it to a stop in gear stalls the engine. Going from stand to road or dyno finds neutral first. In neutral nothing changed: old
  and new physics give identical numbers on all four bikes. The scooter's wheel now spins on the stand too, once its clutch bites.
- **They come apart.** Without the gear pedal it stays in the gear it is in. Without the brake pedal or the back brake only the front one is left, which
  is not drawn, so a hard stop takes about 1.4 times as long.
- The picture's shake now starts at true size (× 1) instead of × 6. The slider still goes to × 20.
- The bottom rear corner of the four lower crankcases is a little fuller, to make room for the gear change shaft.

### Gearbox, chain and back wheel
- **Drawn on every bike with gears:** both gearbox shafts with all twelve gears, selector drum and three forks, sprockets, chain, swingarm, brake
  and back wheel. The VFR has its single-sided arm, with the wheel coming off to the right. The scooter has no gearbox, so it got its wheel
  and drum brake, on the last shaft of the gears it already had.
- **It moves with the ride.** Changing gear turns the drum, the drum pushes a fork, and the fork slides a gear until its dogs lock into the
  next one. Every gear turns at its true speed, because the ratios now come from tooth counts instead of the other way round.
- **It comes apart.** Take off the chain, a sprocket, the wheel or the output shaft and the engine revs in gear and goes nowhere. The
  Symptoms tab says so.
- Two new views: Gearbox and Final drive. On the scooter they are Final gears and Back wheel.
- The chain's length decides where the axle goes. The distance between the shafts was chosen so that the gears fit the case, and the
  back of each case grew 15 to 28 mm to hold first gear.
- Pipes that ran through where the wheel now is have moved: the VTR's rear header and silencers, the VFR's rear headers and
  under-seat silencers, and the scooter's silencer. The scooter's airbox is 12 mm narrower.
- Two older mistakes on the VFR came to light and are fixed: its case flange was mirrored left to right, and a water fitting sat on the
  rear cylinders instead of the front ones.
- Wheels now have the size of the real tyre. That makes the CB500's 20 mm larger in radius and costs it 0.2 s to 100 km/h.

### Gears and riding
- The bikes have their whole gearbox, on the road and on the stand, neutral between first and second. Keys and clickable gears are in
  `README.md`. The scooter has brakes and a road, and no gears to change.
- `src/sim/rider.ts` works the clutch and throttle through each change unless the lever is already held in, and feeds the clutch out
  when pulling away. It refuses a gear that would take the engine past its limiter.
- You can coast in neutral, brake, stall by stopping in gear, and bump start. The starter is dead in gear until the lever is in.
- Selecting first used to give the bike a push of nearly 3 km/h, because the spinning clutch shaft carried it along. Now the bike
  stops the shaft, as it should. All other physics is the same as before gears, on the CB500 and F3.

| Flat out, km/h | Simulated | Road tests | 0 to 100 km/h, simulated |
|---|---|---|---|
| CB500 | 188 | 193 | 5.7 s |
| CBR600F3 | 235 | 233 to 237 | 4.5 s |
| CBF600N | 201 | 200, and 210 for the half-faired S | 4.9 s |
| VTR1000F | 244 | 246 | 4.2 s |
| VFR800 | 242 | 240 | 4.1 s |

Each bike's drag was set so that this agrees, so the top speeds prove little. The 0 to 100 times start with the throttle
wide open in first and change at 97% of the redline. They were not tuned and not compared with anything. (Earlier versions of this table
were timed differently and read 0.3 to 0.7 s quicker.) Tyres never slip and the front wheel stays down, so expect them to flatter.

### Starter sound
It sounded like a disc on fast forward, and there were two reasons. The whine's pitch moved in steps, once per video frame. And when the
engine caught, the whine followed it up past 5 kHz instead of being left behind by the one-way clutch. The motor is now two gear
meshes and casing noise, gliding, and it labours over each compression. Cold cranking puffs are no longer as loud as hot exhaust.

It was measured against recordings of real starts (see `docs/SOURCES.md`): the whine centres on 1,290 to 1,530 Hz, against 1,360 to 1,490 Hz in
the recordings and about 1,990 Hz before. It swings 21 to 33% with each compression, against 37 to 56%, and 8% before. Those
recordings are not of these engines.

### What the VTR, VFR and PS125i added
- **V engines.** `spec.vee` gives each cylinder a lean and a place along the crank. Each row gets its own head, cams and chain,
  with ids like `head.front`. Rods can share a crank pin, and shake is summed along each cylinder's own axis.
- **Injection.** `spec.injection` in place of `spec.jets`: rail pressure, injectors, cold enrichment and fast idle. No choke.
- **VTEC.** One valve of each pair rests until the change-over, and its bucket slides over the stem in the picture.
- **Belt drive.** Variator, belt and centrifugal clutch in place of lever, plates and primary gear.
- **One valve per side, with rockers.** The lobes are worked out so that the rocker gives exactly the lift the physics uses.
- **Faults.** Blocked injector, stuck coolant sensor, tired fuel pump, dead VTEC solenoid, worn linings, worn belt. Each engine is
  only offered the ones it can have.
- **An old drawing bug.** Turned parts whose outline ran the wrong way were drawn inside out. It showed on the starter motor and
  alternator rotor of the CB500 and F3 too. Fixed for all in `lathe` (`src/scene/kit.ts`).
- The CB500 still gives the same 520 physics and sound values as before. The F3 differs only in its loose valves fault, whose size
  now follows each engine's own clearances.

### What changed to make room for a second engine
- Everything true of only one engine moved out of `src/sim/` and `src/scene/` into `src/engines/<id>/`. The physics, sound,
  drawings, panels and diagnosis now work from that data for any number of cylinders.
- The CB500 was compared before and after: 520 physics and sound values agree to rounding error, and all 48 parts have the
  same shapes and text.
- Three fault hints were reworded because they were only true of a twin (tight exhaust valves, carburettors out of sync,
  worn rings).
- The left panel has an engine picker. Changing engine reloads the page, so strip-down and settings start afresh.
- Steps for adding another engine are in `CLAUDE.md`.

## What works
- **Physics.** Per-cylinder gas exchange, CV carburettors with pilot, needle, main and choke circuits, combustion with
  lean, rich, fouling and compression limits, starter and battery, stick-slip clutch, cooling loop, vibration on rubber mounts.
  Fuel injection, VTEC and a scooter's belt drive where the engine has them.
- **Model.** 46 to 77 parts that unbolt in a workable order, can be made see-through, or pulled apart. Valve clearances and clutch
  plate gaps are drawn from the simulated values, optionally ten times life size.
- **Sound.** Built from the simulated exhaust and intake flow, plus valve ticks from clearance, starter, clutch rattle and
  slip, fan, knock and backfires.
- **Bench.** Every adjustment in the Adjust tab feeds the physics. Ten to twelve ready-made faults,
  depending on the engine, plus a mystery one to diagnose.
- **Loads.** On its stand with the wheel in the air, on the road with the bike's mass, and a dyno brake. Gears and brakes work on the first two.

## Checked against the real engines
| CB500 | Simulated | Published |
|---|---|---|
| Peak power | 39 to 40 kW around 9,250 to 10,000 | 42.5 kW at 9,500 |
| Peak torque | about 45 Nm at 7,660 | 47 Nm at 8,000 |
| Warm idle | about 1,340 rpm | 1,300 ± 100 |

| CBR600F3 | Simulated | Published |
|---|---|---|
| Peak power | 73 kW around 12,300 to 12,700 | 73.5 kW at 12,000 |
| Peak torque | 58 Nm from 10,800 to 11,800 | 64 Nm at 10,500 |
| Warm idle | about 1,245 rpm | none found, 1,200 ± 100 assumed |

| CBF600N | Simulated | Published |
|---|---|---|
| Peak power | 59 kW around 10,300 to 10,600 | 57 kW at 10,500 |
| Peak torque | 57 Nm from 8,000 to 8,500 | 58 Nm at 8,000 |
| Warm idle | about 1,310 rpm | 1,300 ± 100 |

| VTR1000F | Simulated | Published |
|---|---|---|
| Peak power | 80 kW at 9,100 | 80.2 kW at 9,000 |
| Peak torque | 88 Nm at 8,000 | 97 Nm at 7,000 |
| Warm idle | about 1,150 rpm | 1,100 ± 100 |

| VFR800 | Simulated | Published |
|---|---|---|
| Peak power | 82 kW at 9,750, 79 kW at 11,000 | 80 to 81 kW at 10,500 |
| Peak torque | 81 Nm at 9,300 | 80 to 82 Nm at 8,500 to 8,750 |
| Warm idle | about 1,240 rpm | 1,200 ± 100 |

| PS125i | Simulated | Published |
|---|---|---|
| Peak power | 10.2 kW at 9,500 | 9.9 to 10.1 kW at 9,000 |
| Peak torque | 11.1 Nm at 7,700 | 11.5 to 11.7 Nm at 7,000 to 8,500 |
| Warm idle | about 1,500 rpm | 1,500 ± 100 |
| Flat out | 98 km/h | none looked up |

The VTR's torque is 9% low and peaks 1,000 rpm late, for the same reason as below. All three had their gas path tuned to the
published power, as the F3 and CBF600N did, so that figure agreeing proves little.

The CB500's power is roughly 8% low and the F3's torque 9% low, with a dip to 50 Nm around 8,500. The gas path has no
tuned-length wave effects, which is the likely missing part. The F3's power agrees because its gas path was tuned until it
did, so it proves nothing about the estimates behind it.

## Estimated, not sourced
**CB500.** Rod length, cylinder spacing, cam lift and timing, ignition map, rev limit, thermostat and fan temperatures, clutch plate
count (read off a parts drawing), cam sprocket teeth, starter reduction, throttle body details. A Honda CB500 workshop manual
would settle nearly all of them: edit `src/engines/cb500/spec.ts` and the matching part `data`.

**CBR600F3.** All of the above, and also valve clearances, idle speed, pilot screw, float height, needle clip, clutch springs
and steel plates, coils, and the position of nearly everything. Its clearances and idle are plausible, not
Honda's: do not set a real engine by them. An F3 workshop manual is the most useful thing to find next. Then edit
`src/engines/cbr600f3/spec.ts`, and take the settled ones out of its `est` list so the page stops calling them estimates.

**CBF600N.** The list under its heading above, and what it takes from the F3: rod, bore spacing, steel plates, clutch springs, coils and weight.

**VTR1000F.** Rod length, exhaust valve size, cam base circle, tolerance on the clearances, rev limit, fan temperatures, full
advance, clutch spring count, oil pump, cam and starter gear teeth, where the cam chain tensioners and oil filter sit.

**VFR800.** The same list bar the fan temperatures and the tolerance, plus fuel pressure, injector flow, thermostat, clutch plate counts,
valve sizes, bore spacing and the speed at which VTEC lets go again.

**PS125i.** Rod length, valve sizes and lift, rocker leverage, rev limit and redline, fan temperatures, shift speeds of the
variator, when the clutch bites and how hard, oil pump, cam and starter gear teeth, and which side the cam chain, water pump and
alternator are on.

**Every bike.** Drag area (`dragArea`), set from its top speed. The scooter's has nothing to check it against.

**Gearbox and back end.** Sourced: tyre sizes, sprockets, chain sizes, three of the four chain lengths, and the tooth counts in
`docs/SOURCES.md`. Tooth counts no parts list gave were worked out from the printed ratios. Estimated: the CB500's chain length and
brake drum, the VTR's rear disc, the distance between the gearbox shafts, the order of the gears along them, where each swingarm pivots
and its shape, wheel spokes, where the pedals sit and how far they move, how much of a stop the front brake does (70%), what a back wheel
weighs at the tread (2.2% of the bike) and how freely it turns in the air. Which gears slide and which spin freely was read off a Honda CBR1000RR drawing and assumed for all of them.

## Simplifications to know about
- There is no shock absorber, and the swingarm does not move. The chain has no slack. When the shake is turned up, the engine moves and the
  back end does not, so the front sprocket wobbles in its chain.
- A gear change never misses or grinds: the picture nudges the clutch shaft until the dogs line up. The gear change shaft's claw
  rocks beside the drum's pins without really pushing them.
- One control works both brakes. The brake pedal in the picture follows it, though on a real bike your right hand does the front.
- On the road there is no wheelspin, no wheelie, no hill and no wind, and the brakes never lock. Over-revving by a downshift is refused
  rather than punished.
- Warm-up and cool-down run ten times faster than life (`Engine.thermalSpeed`).
- The plug caps stay on when the head cover comes off, so the cams can be watched running.
- Running with the oil pan or pump off only gives a warning. Nothing seizes.
- The clutch still works with the right cover off, although its lever arm lives in that cover.
- Shapes follow the parts drawings and known dimensions, but castings are drawn by eye.
- The F3's double valve springs are drawn as one, and all four of its carburettors have the same main jet. A tuner's guide
  says the inner two take a jet two sizes larger.
- The CBF600N has a #102 main jet in two carburettors and a #105 in the other two. The physics uses #102 for all four.
- The CBF600N's dial reads some 500 rpm high at the top, by a road test. The one on the page does not.
- The F3 needs about 0.8 s on the starter to catch, the CB500 0.6 s.
- The VTR's rear carburettor has a bigger main jet (#178) than the front (#175). The physics uses the front one for both.
- A hydraulic clutch lever feels the same as a cable, minus the free play. Nothing leaks and nothing needs bleeding.
- The VFR's fuelling has no oxygen sensor and no separate map for the two valve modes. It meters by air flow.
- The scooter's variator follows engine speed and throttle, not the forces on each roller. Roller weight and belt width shift it.
- What still assumes an engine like these six: a crank pin for each cylinder at its firing angle, throttle and exhaust pipe for each
  cylinder, chain-driven cams. A crossplane crank should work as data, untried. Two-strokes, air cooling and gear-driven cams would not.
- Rocking from a mistimed balancer is exaggerated more than other shake, because in millimetres it is tiny.
- The audio worklet is loaded from a `data:` address because browsers refuse `blob:` ones on pages opened from disk.
- The sound is tuned by measuring levels and spectra. By ear, the reworked starter is good and high revs are awkward but good enough.
  The primary gears used to sing as a pure tone at tooth speed, which sounded like a turbo on the CB500, F3 and VFR. Removed on every
  engine: do not bring it back as a sine. The tone lives in `src/audio/synth.ts`.

## Performance
| | CB500 | CBR600F3 | VTR1000F | VFR800 | PS125i |
|---|---|---|---|---|---|
| Draw calls, with shadows | 800 | 1,100 | 870 | 1,050 | 390 |
| Triangles, with shadows | 1,130,000 | 1,460,000 | 1,180,000 | 1,450,000 | 510,000 |
| Physics per frame on the rev limiter (median) | 1.5 ms | 3.3 ms | 3.2 ms | 5.8 ms | 1.7 ms |
| Frame rate on the rev limiter | 145 fps | 145 fps | 130 fps | 89 fps | 145 fps |

RTX 3050 laptop at 1440×860, frame rates measured before the pedals added about 4% to the drawing. **On the same laptop's integrated Intel UHD graphics the CBR600F3 only manages 13 fps** (14 before the
gearbox and wheel were added), and Chrome sometimes picks that chip by itself. Below 25 fps the engine runs slower than real time. To fix that, cut first: pixel ratio and shadow map
in `src/scene/stage.ts`, then cooling fins in `bottom.ts` and `top.ts`.

## Next ideas
1. Lower the picture quality by itself when the frame rate drops, for integrated graphics.
2. Listen to each next to a recording of the real one and tune the exhaust. For the CB500 there is one now: add its mechanical whir first.
   `tools/replay.ts` rides the sim through a recording's engine speeds.
3. Replace the estimates with workshop manual figures.
4. Dyno sweep that draws the torque and power curve, so jetting changes can be compared.
5. Compression tester and vacuum gauges as tools for the mystery faults.
