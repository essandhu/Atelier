# Head tracking files

Loaded only after a visitor switches head control on. Everything runs in their
browser; no picture leaves their device.

- `face_landmarker.task`: MediaPipe Face Landmarker model (float16, version 1),
  from `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`.
  Apache License 2.0.
- `wasm/`: the matching runtime. `scripts/copy-head-tracking.mjs` copies it
  from the installed `@mediapipe/tasks-vision` package before `dev` and `build`,
  so the versions always match. It is not committed.

These files are about 15 MB, mostly the runtime, which compresses to about a
third. They are kept out of `public/scene`, whose size budget covers what every
visitor downloads.
