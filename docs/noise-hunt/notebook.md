# Noise hunt: lab notebook

Raw notes in the order things happened, wrong turns included. The finished report is written from this.

Recording: `12-26-2026 13.05.m4a`, 140.4 s, 48 kHz stereo AAC from a phone. The phone cuts everything above about 15.7 kHz. No clipping.
Owner's notes: cold start on choke, choke off around 1 min, revs to 4,000 a couple of times and to 2,000, clutch lever in throughout.
Owner's theory: loose valves, not checked. Ticking clearest around 2 min.

## 1. Overview (spectrogram and level)
- Engine catches at about 6 s. Revs at 25-31, 44-52, 56-70, 81-90, 110-117 s. Idle in between.
- Spikes stand out of the idle at 91-109 and 118-125 s. From 128 s everything is louder: phone moved closer, probably.

## 2. How often does it tick?
- Autocorrelation of the 4-10 kHz envelope: repeats every 105 ms at warm idle, with no peak at half that.
- Same measure at 28.5-30.5 s: 30.8 ms. As one four-stroke cycle that is 3,900 rpm, which fits the owner's "4,000".
- So 105 ms is one whole cycle (two crank turns), idle is about 1,140 rpm, and the tick comes ONCE PER CYCLE = camshaft speed.
- Rules out as the source: anything that goes round with the crank or gearbox (alternator, primary gear, balancer, clutch basket).

## 3. Is the rpm right? The gear whine as a check
- A whine follows the revs. In the steadiest stretch (28.6-30.8 s) it is 2,507 Hz at 33.0 cycles/s = 37.99 per crank turn.
- The CB500's primary drive gear has 38 teeth. So the rpm scale is right, and the 105 ms reading as two crank turns is right.
- Less steady stretches gave 36.8 to 39.1, because the revs were moving during the measurement.

## 4. How loud, how long, what colour?
- One tick: peak within 1 ms, 4 dB down 2 ms later, then a tail of about 10 ms.
- 5-15 kHz peak over the noise just before it: 3-5 dB while cold (11-40 s), 8 dB at 91-109 s, 11 dB at 118-125 s.
- Peak level, phone in the same place as far as I can tell: -31.0, -33.7, -32.1, -29.7, -26.2 dBFS. It gets LOUDER as the engine warms.
- It stands out most from 3 kHz to past 12 kHz. Below 2 kHz it disappears in the engine noise.
- Loudness varies a lot from tick to tick: about 10 dB between the quiet and the loud ones.

## 5. When in the cycle? (first pass)
- Two exhaust pulses about 190 degrees apart then a long gap: the 180-degree twin's uneven firing, seen at +430 and +620 degrees after the tick.
- Crank speed read from the whine: slowest 180-200 degrees after the tick, fastest about 490 after it.
- Sim at warm idle: crank slowest at 5 degrees, fastest at 285 (0 = cylinder 1 firing).
- So the tick is at roughly 495-535 degrees. In the sim cylinder 2's intake valves open at 490-524, depending on clearance.
- A softer bump follows about 250 degrees after the tick, about where a valve that opened at the tick would shut.
- Correction: I expected the idle whine at 76 per crank turn (2 x 38) and measured about 80. It is loudest while the crank runs fast,
  so it cannot be used as an even ruler. It has to be followed through the cycle.

## Suspects still open
- Loose valve (which one?), slack cam chain or tired tensioner, blowing exhaust gasket. All of them can tick once per cycle.

## 6. Sharper timing, and a correction
- Looked for Honda's cam timing for this engine on the web: not found. The sim's valve angles stay estimates, good to maybe 15 degrees.
- Test "does the tick keep exact time with the crank?" INCONCLUSIVE. Gap between ticks varies 25 degrees by the whine at best, but in the
  close-up stretch the whine varies more than the clock does, so I was measuring my own tracking noise.
- Test "what happens with revs?" mostly INCONCLUSIVE. Above about 2,000 rpm engine noise buries the tick. At 3,700-3,950 rpm it is no
  better than chance. One useful point: at 2,195 rpm, warm (114.5-116.8 s), still once per cycle and about 6 dB louder than at idle,
  which is what an impact whose speed follows the revs would do.
- Tick angle, second pass. Matched filter: every engine cycle must hold 152 whine cycles (76 per turn), and both whine harmonics must lie on
  the speed curve the sim predicts. Tick at 558 (-12/+18), 576 (-12/+24) and 606 (-24/+6) degrees in three separate stretches.
  The stretch at 71-80 s gave 612 but with no real preference for any angle, so it does not count.
- Check by a separate route: at 91-109 s the whine drops from 1,490 to 1,250 Hz at +175 degrees after the tick. That is the crank
  stumbling over cylinder 1's compression, which puts the tick at about 555.
- CORRECTION: my first estimate of 495-535, by eye, was too early. Verdict now: 570, give or take 20.
- Cylinder 2's intake valves OPENING (490-524) no longer fits. What does: cylinder 2 exhaust valves shutting (550-583), cylinder 1 intake
  valves shutting (584-618), or a slack cam chain snapping tight at 557, which is where the valve springs stop pushing the cams ahead.
- Ruled out by angle: blowing exhaust gasket (would be at 101-134 or 281-314), piston slap, rod knock and spark leaks (near 0 or 180).

## 7. Asking the sim the owner's question
Warm idle, clutch in, ticks counted per engine cycle in the 5.5-15 kHz band:
- Loose valves all round: 9 per cycle, five of them loud. A sewing machine, not this bike.
- One loose intake valve on cylinder 1: one loud tick at 582 degrees (+18 dB), its opening at 348 is 9 dB quieter. Close to the recording.
- One loose exhaust valve on cylinder 2: 558 and 310 degrees, equally loud. The recording has nothing at the second place.
- One loose intake valve on cylinder 2: wrong angle and weak.
So it is not "the valves", plural. One loose valve could do it. The sim has no cam chain slack, so it cannot play that suspect yet.

## 8. Are the ticks all the same?
Control: identical fake ticks added to the owner's own recording, in a quiet part of the cycle, measured the same way.
- Loudness, 10-90% spread: real 8.8 / 8.5 / 4.6 dB, identical fakes 1.4 / 1.0 / 1.5 dB (91, 118 and 129 s). Real ticks vary by 2-4 dB rms of their own.
- Waveform likeness, tick against tick: real 0.29 / 0.32 / 0.29, fakes 0.61 / 0.69 / 0.65, no tick at all 0.28 / 0.30 / 0.26.
- CORRECTION after a second control: the phone's compression does part of that. Fakes put through 128k AAC drop to 0.41 / 0.46 / 0.42, and a
  pair of strikes up to 0.3 ms apart drops to 0.30 / 0.34 / 0.31, the same as the real ones.
- So: one valve landing the same way every time is unlikely. A rattle of many small knocks (chain) fits, and so does a loose PAIR of valves.

## 9. Which is ahead?
| | Slack cam chain | Loose valve(s), one cylinder |
|---|---|---|
| Once per cycle | yes | yes |
| Angle 570 +/- 20 | yes, 557 | yes, intake cyl 1 (584-618) or exhaust cyl 2 (550-583) |
| Only one event per cycle | yes, the hardest overrun | only if the opening is some 15 dB quieter than the shutting |
| Different every time | yes | only as a pair |
| Louder as it warms, although idle speed drops | yes, thin oil cushions less | not the exhausts, whose clearance closes with heat |
| Louder at 2,200 rpm | possible | yes |
Chain ahead, not proven.

## 10. Teaching the sim a slack cam chain
- New in `src/sim/chain.ts`: past full lift the valve springs push the cams ahead of their chain. If the tensioner cannot hold that, the run goes slack
  and snaps tight when the next lobe pushes back. For the CB500 that is at 557 degrees (hardest), 111 (0.61 of it) and 338 (0.44).
  Nobody chose 557: it falls out of the cam lobes that were already in the sim.
- New fault "Tired cam chain tensioner", an adjustment for it, and a symptom line. Tests written first.
- A healthy engine sounds bit for bit the same as before (14 of 14 test recordings on CB500 and VTR).

## 11. Riding the sim through the recording
- `tools/replay.ts` follows the 140 s of engine speed read from the recording: cold start, choke, revs, clutch lever in.
- Wrong turn: it stalled at 31 s, then at 23.7 s. First cause, my throttle hand. Second, flooding (8:1 mixture): the sim warms up ten times
  faster than life, so full choke is too much by 20 s. With the choke 40% out and a slower warm-up it follows within 88 rpm on average.
- First comparison was useless: sim ticks stood 40 dB out of the background, real ones 14. A real engine whirs all the time (gears, chain,
  bearings) and the sim hardly does. For the comparison only, the bike's own whir, measured between ticks, is laid under the sim.

## 12. The match (warm idle, 118-125 s, same blind measurement on every sound)
| | Real | Worn tensioner | Loose intakes, cyl 1 | Healthy |
|---|---|---|---|---|
| Tick over background, dB | 13.9 | 13.4 | 15.5 | 6.0 = chance |
| Next loudest tick in the cycle, dB | 2.9 | 2.4 | 12.4 | 1.1 |
| Loudness spread, dB | 9.0 | 8.4 | 5.3 | 2.7 |
| 5 ms after the peak, dB | 4 | 3 | -1 | 0 |
| Louder from 35 to 118 s, dB | 7.3 | 5.3 | -0.5 | 0 |
- TUNED to the recording, so agreement proves nothing: loudness, tone, tail, unevenness and the warm-up trend of the chain rattle.
- NOT tuned: the angle, and that there is one loud snap per cycle with only a faint second.
- The valve column leans on how the sim voices a valve: it makes opening nearly as loud as shutting and always the same. A real valve may open more
  quietly. So this is weaker evidence against valves than it looks.

## 13. Correction to the error bar
- Drawing the real speed trace against the sim's showed my methods disagree by more than the +/- 20 degrees I gave. In the 118-125 s stretch the
  fit says 558, the landmarks by eye say about 530. Honest range over all stretches and methods: 530 to 605.
- That still excludes combustion knocks, piston slap and exhaust leaks, and still includes the chain (557), cylinder 2 exhaust shutting (550-583)
  and cylinder 1 intake shutting (584-618). Cylinder 2 intake opening (490-524) sits just outside.
