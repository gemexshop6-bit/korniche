# Cinematic cue list contract

`cues.json` is the only thing the scene reads. Audio is dropped in later, by the parent, into `world/cinematic/voices/` as mp3/m4a.

- Each `lines[]` entry: `t` start second, `speaker` id (must exist in `speakers[]`), `file` relative path once the audio exists, `ar` the Arabic text (for subtitles), `dur` seconds (0 = read from the audio element).
- Mouth movement: while `now >= t && now < t + dur`, the speaker model's jaw is driven by a cheap open/close curve (sin at ~7 Hz with a per-line random seed). No lip sync. Every speaker model gets a `jaw` bone or a separate jaw mesh, so the driver only needs `speaker.mouth = 0..1`.
- Dressing: everything that is not street geometry (props, people, lighting, signage) lives in a dressing object keyed by shot dressing id: `past` and `now`. The street (road, kerbs, buildings, facades) is never touched by a dressing switch.
- Skips: the cinematic must be skippable at any second; on skip, jump to the `inside` shot end state.

## Ending (hero line, no fade)
The last shot is the player himself in front of the building, looking up, saying «ياااه» and one short line. The camera holds close on his face (37-45s), pulls back behind his shoulder (45-48s), and at 48s control hands over from that exact camera transform. No fade to black: the cinematic ends by handing the same camera to the player camera, so the first frame of control matches the last frame of the film. `ending.handover_at` and `ending.camera_path` in cues.json carry this.
