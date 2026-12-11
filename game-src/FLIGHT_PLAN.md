# Piloting layer — build plan

What exists today: `_board()` sets `ui_state = "cabin"`, `_cabin_tick()` runs an 18 s
timed cutscene (camera shake + a slight pitch) inside a fake cabin corridor, then
`_land()` teleports the player to the Saudi terminal. There is no aircraft control
anywhere. The piloting layer has to be built, not tuned.

Target: a third state, `ui_state = "fly"`, reached from the gate instead of the
cabin cutscene. Landscape, thumbs in the bottom corners, all Arabic labels in
Egyptian colloquial.

## 1. State and node

- `plane` (the A320 glb from `_make_gate_and_apron`) becomes the flown aircraft.
  Keep it at the gate until boarding; on board, take ownership of its transform.
- New node `flight: Node3D` at the aircraft origin, holding:
  - `speed` (m/s), `vspeed` (m/s), `alt` (m above apron), `heading` (rad),
    `throttle` (0..1), `gear_down` (bool), `on_ground` (bool).
- Camera: chase camera behind the aircraft, `cam_dist` 22, height 6, damped
  follow. On the ground before take-off, a lower angle (dist 14, height 3) so the
  taxi reads as taxi.

## 2. Controls (two thumbs)

- Left thumb: a vertical throttle lever (0..100 %) plus left/right yoke for
  heading. Reuse the existing `joy_vec` machinery.
- Right thumb: pitch (up/down) and a LAND/GEAR button, matching the existing
  `act_btn` styling.
- Taxi: below 30 % throttle and `on_ground`, the aircraft rolls along the taxi
  line and steers with the yoke; speed cap 12 m/s.
- Lift-off: at throttle >= 70 % and speed >= 60 m/s with pitch up, `on_ground`
  goes false and `vspeed` rises.
- Flight: speed follows throttle with drag; pitch changes `vspeed`; bank on turn.

## 3. HUD (all Arabic)

- Altitude readout: `الارتفاع` + metres, updating each frame.
- Speed: `السرعة` + km/h.
- Throttle bar.
- Map: small panel, top-left, showing a line from Cairo to Riyadh with the
  aircraft dot moving along it, plus `المسافة` + remaining km.
- Landing alert: when `alt < 300` and descending, a warning strip
  `استعد للهبوط` flashing; when `alt < 40` with gear down and `vspeed > -6`,
  the landing counts and the game hands over to the Saudi terminal via `_land()`.
  Hard landing (vspeed < -9) shows `هبوط قوي` before handing over.

## 4. Route and distance

- Two points: Cairo (the current airport) and Riyadh. Distance scaled so a full
  trip takes about 90 s of real flight at cruise, so the player actually flies.
- Distance readout falls as the aircraft travels toward the destination.

## 5. Proof required before reporting

- Render `GEMEX_VIEW=fly` frames at 1280x558.
- Print aircraft position, altitude and speed before and after a synthetic
  throttle + pitch input, so movement is proven by numbers, not by a picture.
- One frame on the apron (taxi), one at altitude with the HUD visible.

## 6. Order of work

1. State machine + chase camera + taxi on the apron (no flight yet).
2. Throttle, lift-off, altitude and speed HUD.
3. Map, distance, landing alert, landing handover.
4. Only then the narrowbody interior detail and the performance/AO pass.

Do not touch the B4 board, the gate room, or the approved exterior while doing
this. Cars at the kerb stay an open question for the parent.
