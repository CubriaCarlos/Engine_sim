# Factory figures and sources

## CB500 (PC26)

| Figure | Value |
|---|---|
| Bore × stroke | 73 × 59.6 mm, 499 cc, 10.5:1 |
| Layout | 180° crank, fires 1-2 (180°/540°), DOHC, 8 valves |
| Output | 57 hp (42.5 kW) at 9,500, 47 Nm at 8,000, redline 10,500 |
| Idle | 1,300 ± 100 rpm |
| Valve clearance, cold | intake 0.16 ± 0.02, exhaust 0.25 ± 0.02 mm, shim under bucket |
| Carburettors | two Keihin VP, 34 mm, main #122, slow #38, float 13.7 mm |
| Pilot screw | 2.5 turns out (one source says 0.5) |
| Plug | NGK CR8EH-9, gap 0.8 to 0.9 mm |
| Oil / coolant | 3.1 l / 2 l, 2.4 bar at 2,000 rpm |
| Clutch | lever free play 10 to 20 mm, four springs, primary 74/38 = 1.947 |
| Gears | 3.461, 2.235, 1.750, 1.478, 1.280, 1.130, first 45 and fourth 34 teeth on the output shaft |
| Final drive | 40/15, 525 chain, rear tyre 130/80-17, drum brake |
| Top speed | 120 mph (193 km/h) |

Layout read from the 1994 parts drawings: cam chain in the centre, primary drive and clutch on the right, alternator and
starter gears on the left, balancer geared 1:1, oil pump chain-driven off the back of the clutch basket with the water pump on
the same shaft, 50-tooth starter driven gear.

- Specifications: https://www.whitedogbikes.com/whitedogblog/cb500-specs/ and https://en.wikipedia.org/wiki/Honda_CB500_twin
- Service data: https://www.louis.eu/en/bike-database/honda-cb-500/pc26/0275
- Parts drawings: https://www.bike-parts-honda.com/ (CB500R 1994, engine sections)
- Jets and float: https://www.motorradbay.de/cb500-pc26-pc32/p-6000.html and
  https://www.cmc-parts.be/japanese-brands/honda/repair-kit-carburator/cb500-pc26-pc32-kh1472
- Gears: https://wikipedia.com/wiki/Honda_CB500_twin and https://bikeswiki.com/Honda_CB500
- Output shaft gears: https://motorcyclespareparts.eu/en/honda-parts/1995-cb500-motorcycles/e-16-transmission
- Tyre and brake: https://www.totalmotorcycle.com/motorcyclespecshandbook/honda/1995-honda-CB500.htm
- Chain size: https://alphatechnik.com/sprocket-15-teeth-pitch-525/23-154-002-15
- Which gears spin freely, from a CBR1000RR and assumed for every bike here:
  https://www.bike-parts-honda.es/thumbs/pdf_url/img/sav/SAV_CBR1000RR4_5/2500_2500/0353.pdf
- Top speed: https://motorcyclenews.com/bike-reviews/honda/cb500
- Clutch springs: https://www.sfpartsltd.co.uk/honda-cb500-1994-2003-ebc-clutch-kit-friction-plates-springs-and-gasket.html

Measured on the owner's CB500, from a phone recording of 26 December 2026 (method in `docs/noise-hunt/`):
- Gear whine 37.99 times per crank turn at 3,960 rpm, against 38 teeth on the primary drive gear.
- Warm idle 1,120 to 1,200 rpm, cold on the choke about 1,310.
- A tick once per cycle at 530 to 605 degrees after cylinder 1 fires, 14 dB over the background above 5.5 kHz, at least 7 dB louder warm than cold.
- Its valve timing was looked for and not found.

## CBR600F3 (PC31)

| Figure | Value |
|---|---|
| Bore × stroke | 65 × 45.2 mm, 599 cc, 12.0:1 |
| Layout | flat crank, five main bearings, DOHC, 16 valves, cylinders 30° forward, no balancer |
| Output | 100 PS (73.5 kW) at 12,000, 64 Nm at 10,500, redline 13,300 |
| Carburettors | four CV, 36 mm, main #135, slow #40 |
| Clutch | nine friction plates, primary 82/44 = 1.864 |
| Gears | 41/14, 33/16, 28/17, 26/19, 24/20, 25/23, final 43/15 = 2.866 |
| Back end | 525 chain with 108 links, tyre 160/60-17, 218 mm disc |
| Top speed | 145 to 147 mph (233 to 237 km/h) |
| Starter gears | 47-tooth driven gear, 47/10 reduction |
| Shims | 0.025 mm steps |
| Weight | engine 61.9 kg, bike 206 kg wet |

Layout read from the parts drawings: cam chain at the right-hand end, primary gear cut into the last crank web, alternator and
starter gears on the left, oil cooler by the filter.

Where sources disagree:
- Torque: 64, 63.7 or 61.8 Nm. The 1997 version is quoted at 77 kW and 66 Nm.
- Carburettor make: Keihin or Mikuni. The page does not name one.
- Oil: 4.2 l on a specification sheet, 3.5 l on a parts site. The part text says so.
- Main jet: the parts list only says "JET, #135", which I take to be the main. A Dynojet guide fits the inner two
  carburettors with a jet two sizes larger than the outer two.

Only weakly sourced, so shown as estimated: float height 13.7 mm, pilot screw 2.5 turns out. No source at all: see
`docs/STATUS.md`.

- Specifications: https://www.moto-data.net/honda/cbr-600f3-1995,
  https://www.motorcyclespecs.co.za/model/Honda/honda_cbr600f3_95.html and
  https://bikez.com/motorcycles/honda_cbr_600_f3_1995.php
- Launch article: https://www.motorcycle.com/manufacturer/1995-honda-cbr600f3-introductionsmall-improvements-big-gains-15050.html
- Engine history: https://www.slideshare.net/slideshow/honda-cbr600-f-evolution-of-the-engine-uk-models/30798747
- Parts drawings, jets and gears: https://www.bike-parts-honda.com/honda-motorcycle/600-MOTO/CBR/1995/CBR600F3S/2819
- Gears: https://www.motorcyclespecs.co.za/model/Honda/honda_cbr600f3_95.html, final drive https://bikeswiki.com/Honda_CBR600F
- Chain and tyre: https://www.denniskirk.com/michelin/tires/1995-honda-cbr600f3, disc from moto-data.net above
- Top speed: https://magazine.cycleworld.com/article/1995/1/1/1995-honda-cbr600f3 and
  https://issues.cycleworld.com/article/1995/4/1/supersport-shootout
- Jetting: https://cdn.vividracing.com/file/vr/1979/2022/1157_install_guide.pdf

## CBF600N (PC38), 2004, on carburettors

| Figure | Value |
|---|---|
| Bore × stroke | 65 × 45.2 mm, 599 cc, 11.6:1 |
| Layout | the CBR600F3's: flat crank, DOHC, 16 valves |
| Output | 57 kW (78 PS) at 10,500, 58 Nm at 8,000 |
| Red zone | from 11,500 on the dial, which is really 11,000 |
| Idle | 1,300 ± 100 rpm |
| Valve clearance, cold | intake 0.16, exhaust 0.22, both ± 0.03 mm |
| Carburettors | four Keihin VP, 34 mm, main #102 and #105, slow #40 |
| Primary, final | 82/44 = 1.864, 43/15 = 2.866 |
| Gears | 41/14, 33/16, 28/17, 26/19, 24/20, 25/23, the same teeth as the F3 |
| Back end | 525 chain with 116 links, tyre 160/60-17, 240 mm disc |
| Oil pump, cam chain | 26-tooth sprocket driving 25, 34-tooth cam sprockets, 116 links |
| Starter gears | 47-tooth driven gear, 47/10 reduction |
| Exhaust | stainless, a catalyst at each of two junctions and a third in the silencer, air injection |
| Plug | NGK CR9EH-9, 0.9 mm |
| Oil, coolant | 3.5 l, 3.8 with filter, 2.35 l coolant |
| Weight | 215 kg with fluids, 191 dry |
| Top speed | 200 km/h for the N, 210 measured for the half-faired S |

What it shares with other Hondas, going by the part numbers: gearbox, clutch discs and intake valves with the CBR600F3 (MAL), airbox
with the 2003 Hornet (MBZ-G00). Its own (MER): both camshafts, exhaust valves, carburettors, exhaust. The parts list has no oil cooler. MOTORRAD
says intake ports and valve timing were changed for it.

Where sources disagree:
- Final drive: 43/15 on a specification sheet, in the parts list (front) and in chain kits, 43/16 in MOTORRAD's test.
- Bore and stroke, and injection: several sheets for "2004" give 67 × 42.5 mm and throttle bodies. That is the 2008 engine.
- Dry weight: 191 to 218 kg. The N without ABS is 215 kg with fluids in two sources.
- Which cylinders have the #105 jets: not found.

From the Hornet, which shares the engine: thermostat 80 to 84 °C, full at 95 (2003 manual), nine friction plates, and weakly the
float height of 13.7 mm. The Hornet's valves pass 1 mm at 15° before top, 36° after bottom, 38° before bottom and 7° after top. The CBF's cams
are different ones and no figures for them turned up.

- Road test with measurements: https://www.motorradonline.de/naked-bike/top-test-honda-cbf-600-pauschal-angebot/
  and first ride: https://www.motorradonline.de/naked-bike/fahrbericht-honda-cbf-600-s-all-inclusive/
- Catalysts: https://www.motorradonline.de/naked-bike/exklusiv-fahrbericht-honda-cbf-600-s-die-volks-honda/
- Specifications and ratios: https://www.totalmotorcycle.com/motorcyclespecshandbook/honda/2004-honda-CBF600
- Weight and top speed: https://bikez.com/motorcycles/honda_cbf_600_n_2004.php and https://en.wikipedia.org/wiki/Honda_CBF600
- Clearances, idle, plug, fluids, chain links (read from a search result, the page itself was not opened):
  https://www.louis.de/bike-database/honda-cbf-600-abs/pc38/1159
- Parts lists, for teeth, jets and part numbers: https://www.bike-parts-honda.com/honda-motorcycle/600-MOTO/CBF/2004/CBF600N4/2150
- Cams and valves against the Hornet's, from a forum: https://www.bikechatforums.com/viewtopic.php?t=293031
- Hornet manual (also from a search result): https://www.scribd.com/document/317677353/Honda-Hornet-CB600F-2003-2006-manual-pdf

## VTR1000F Firestorm (SC36), 1997

| Figure | Value |
|---|---|
| Bore × stroke | 98.0 × 66.0 mm, 995.7 cc, 9.4:1 |
| Layout | 90° V-twin, one shared crank pin, fires front, 270°, rear, 450°, DOHC, 8 valves |
| Output | 80.2 kW at 9,000, 97 Nm at 7,000, redline 9,500 |
| Idle | 1,100 ± 100 rpm, 15° before top |
| Valve timing at 1 mm lift | intake 20° before top to 45° after bottom, exhaust 50° before bottom to 15° after top |
| Valve clearance, cold | intake 0.16, exhaust 0.31 mm |
| Cam lobes | intake 40.08 to 40.24, exhaust 40.23 to 40.39 mm |
| Carburettors | two CV, 48 mm, main #175 front and #178 rear, slow #45, float 16.6 ± 0.5 mm, pilot 1 5/8 turns |
| Primary, first, final | 74/44 = 1.682, 41/15 = 2.733, 41/16 = 2.562 |
| Second to sixth | 1.812, 1.428, 1.206, 1.080, 0.961, with 29, 30, 35, 27 and 25 teeth on the output shaft |
| Back end | 530 chain with 102 links, tyre 180/55-17 |
| Top speed | 153 mph (246 km/h) |
| Clutch | hydraulic, ten friction and nine steel plates, 3.72 to 3.88 mm (limit 3.5), springs 49.6 mm |
| Coolant | 2.86 l, thermostat 73 to 77 °C, full at 90 |
| Oil | 3.7 l, 3.9 with filter, 4.5 dry |
| Plug | NGK DPR9EVX-9, 0.8 to 0.9 mm, 14 Nm |
| Weight | engine 74.2 kg, bike 192 dry, 214 wet |

The manual has you take off the flywheel to reach the front cam chain, so that one is drawn on the left and the rear one on the
right. It takes the starter out from below, two bolts into the crankcase, so it is drawn low at the front.

- Service manual: https://www.manualslib.com/manual/1140430/Honda-Vtr1000f.html (specifications on pages 7 and 8, clearances and
  cams 125, idle 48, float 76, pilot screws 92, cooling 96, oil 63, clutch 152, chains 135, ignition 292, starter 305)
- Parts lists, for plate counts: https://www.cmsnl.com/honda-vtr1000f-firestorm-1999-x-england_model6350/partslist/ and
  https://partscatalog.eu/en/Honda/OEM/Motorcycle-parts/vtr1000f-firestorm-1998-w-australia
- Output: https://www.motorcyclespecs.co.za/model/Honda/honda_vtr1000f.htm and
  https://www.ultimatespecs.com/motorcycles-specs/honda/honda-vtr-1000-f-firestorm-2000
- Intake valve size and side radiators: https://en.wikipedia.org/wiki/Honda_VTR1000F
- Gears: https://motorcyclespareparts.eu/en/honda-parts/1999-vtr1000f-motorcycles/e-15-transmission
- Chain: https://sprocketcenter.com/c-1390060-VTR-1000F-1997-2006.html
- Tyre: https://www.totalmotorcycle.com/motorcyclespecshandbook/honda/1997-honda-VTR1000FFirestorm.htm
- Top speed: https://motostatz.com/honda-vtr1000f-top-speed-acceleration/
- Redline: https://www.visordown.com/reviews/motorbike/vtr1000f-firestorm-1997-2006-review

## VFR800 VTEC (RC46-2), 2002

| Figure | Value |
|---|---|
| Bore × stroke | 72.0 × 48.0 mm, 782 cc, 11.6:1 |
| Layout | 90° V4, fires 1, 180°, 3, 270°, 2, 180°, 4, 90°, chain-driven DOHC, 16 valves |
| VTEC | one intake and one exhaust valve per cylinder rest below 6,800 rpm (road tests of the day say 7,000) |
| Output | 80 to 81 kW at 10,500, 80 to 82 Nm at 8,500 to 8,750, redline 11,700 |
| Idle | 1,200 ± 100 rpm, 15° before top |
| Valve timing at 1 mm lift | intake 12° before top to 33° after bottom, exhaust 35° before bottom to 10° after top |
| Valve clearance, cold | intake 0.20, exhaust 0.35, both ± 0.03 mm, VTEC valves ± 0.08 |
| Injection | PGM-FI, 36 mm throttle bodies, 12-hole injectors |
| Primary, first, final | 64/33 = 1.939, 37/13 = 2.846, 43/16 = 2.687 |
| Second to sixth | 2.062, 1.578, 1.291, 1.111, 0.965, with 33, 30, 31, 30 and 28 teeth on the output shaft |
| Back end | 530 chain with 110 links, tyre 180/55-17 on a 5.5 inch rim, 256 mm disc |
| Top speed | 149 mph (240 km/h) |
| Clutch | hydraulic, discs 2.92 to 3.08 mm (limit 2.5), springs 46.7 mm |
| Fan | on at 98 to 102 °C, off at 93 to 97, on the left radiator |
| Oil | 2.9 l, 3.1 with filter, 3.8 dry, 490 kPa at 6,000 rpm |
| Plug | NGK IMR9B-9H, 0.8 to 0.9 mm, coil on each cap |
| Weight | engine 72.4 kg |

Inferred: which number belongs to which cylinder (1 rear left, 2 front left, 3 rear right, 4 front right). Both cam chain
tensioners are on the right according to a forum post, so both chains are drawn there.

- Service manual: https://www.manualslib.com/manual/3139216/Honda-Interceptor-2002.html (specifications on pages 8 to 10,
  ignition 13, fan 14, clearances 93, idle 100)
- Output: https://pages.cs.wisc.edu/~john/vfr/specs/02-vfr800f.html,
  https://motorcyclespecs.co.za/model/Honda/honda_vfr800_02.html and https://en.wikipedia.org/wiki/Honda_VFR800
- Gearing: https://bigbikereviews.com/honda-vfr800/
- Gears: https://motorcyclespareparts.eu/en/honda-parts/2005-vfr800-motorcycles/e-14-transmission
- Chain: https://www.jtsprockets.com/catalogue/model/s735
- Top speed: https://motorcyclespecs.co.za/model/Honda/honda_vfr800_02.html
- Tensioners: https://vfrdiscussion.com/index.php?%2Fforums%2Ftopic%2F75-cam-chain-tensioner-replacement-vtec=

## PS125i (JF17), 2007

Its engine is the SH125i's, whose service manual most of this comes from.

| Figure | Value |
|---|---|
| Bore × stroke | 52.4 × 57.8 mm, 124.6 cc, 11:1, 1,373 kPa when cranked |
| Layout | single, 80° from vertical, SOHC with rockers, 2 valves |
| Output | 9.9 to 10.1 kW at 9,000, 11.5 to 11.7 Nm at 7,000 to 8,500 |
| Idle | 1,500 ± 100 rpm, 10° before top |
| Valve timing at 1 mm lift | intake 10° before top to 30° after bottom, exhaust 35° before bottom to 5° after top |
| Valve clearance, cold | intake 0.16 ± 0.02, exhaust 0.25 ± 0.02 mm |
| Cam lobes | intake 29.78, exhaust 29.54 mm |
| Injection | PGM-FI, 26 mm throttle body, 294 kPa |
| Belt drive | 2.64 to 0.82, belt 22.5 mm (limit 21.5), rollers 20 mm, driven spring 143.3 mm |
| Clutch | centrifugal, 125 mm bell, lining 4.0 mm (limit 2.0) |
| Final reduction | 47/12 × 35/12 = 11.42 |
| Back wheel | 130/70-13, 130 mm drum |
| Coolant | 0.95 l, thermostat 80 to 84 °C, full at 95 |
| Oil | 0.9 l |
| Plug | NGK CR8EH-9, 12 Nm |
| Weight | engine 31.0 kg, scooter 134 to 135 wet |

- Service manual (SH125): https://www.manualslib.com/manual/2989804/Honda-Sh125.html (specifications on pages 8 and 10, belt drive
  12, ignition 14, plug 60, fan 144)
- Output, weight, tyre and brake: https://bikez.com/motorcycles/honda_ps125i_2007.php and https://www.webbikeworld.com/honda-ps125i/

## Sound

Recordings of car and motorcycle engines being started, used to measure the starter against. None of it is in the page:
https://opengameart.org/content/engines-startup-idle-rev
