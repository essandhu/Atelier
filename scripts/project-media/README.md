# Pictures for the project books

A project with `pictures` in `src/content/projects/` opens as a short book: a
demo, how it works, and the details. Its files are in `public/projects/<id>/`.

They are recorded from the real app, close up and at twice the size, so that
they can be read on a page:

1. `<id>.mjs` drives the app and saves frames and stills. `film.mjs` records a
   browser page, `terminal.mjs` shows a command line with its real output.
2. `make_video.py` cuts the frames to one clip with a moving camera, as
   `demo.mp4`, `demo.webm` and the still `demo.webp`.
3. The same with `--card` makes the small clip that plays above the book on the
   desk, as `card.mp4`, `card.webm` and `card.webp`. It always shows the whole
   window, so that a visitor sees at once what kind of app it is, and starts at
   the still. `card` in `<id>.json` picks the stretches to play, such as those
   without a command line, which says little at that size.
4. `crop_stills.py` cuts the stills to the part that matters.

`<id>.json` holds the camera's moves and the crops, in shares of the picture,
with `wait` a stretch of waiting to cut out, and with `fades` the moments to fade
over to another page, in seconds. Keep a clip under
about 2 MB. It is only loaded when its book opens, and a card when
its book is pointed out.

The first lines of a recorder say what to give it. All need Playwright, Pillow
and ffmpeg. For example:

```bash
node scripts/project-media/sentinel.mjs ../Sentinel /tmp/sentinel
python scripts/project-media/make_video.py /tmp/sentinel scripts/project-media/sentinel.json public/projects/sentinel/demo
python scripts/project-media/make_video.py /tmp/sentinel scripts/project-media/sentinel.json public/projects/sentinel/card --card
python scripts/project-media/crop_stills.py /tmp/sentinel scripts/project-media/sentinel.json public/projects/sentinel
```

Nothing in the pictures is real customer, market or personal data. Say so in the
caption where a visitor could think otherwise.

| Project         | Start first                                                                  | What is staged                                                     |
| --------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Artisan         | The app and its database, as in its README, with the built-in stand-in agent | The agent's answers. It costs nothing to run. The clip is sped up  |
| Sentinel        | `pnpm install && pnpm build`. The recorder starts the rest                   | One line of CSS in the demo site is broken on purpose              |
| SynapseOMS      | The whole system, as in its README                                           | The exchange is the simulated one                                  |
| Ledger Service  | PostgreSQL and Keycloak from its compose file, the service and its console   | The accounts. A superuser changes one balance, then puts it back   |
| Clarity         | The web app                                                                  | It plays back runs that its repository recorded with a local model |
| Notch           | See below                                                                    | The video, its transcript and the notes, those marked AI too       |
| Twitch Chat Lab | See below                                                                    | The chat                                                           |
| Atelier         | Nothing. See below                                                           | Nothing                                                            |

## Atelier

The clip comes from `scripts/capture-showcase.mjs`, which also takes the
pictures in the README. It stays on the desk and opens no project's book, because
it would look like that project's own demo:

```bash
node scripts/capture-showcase.mjs --url=https://www.ericksandhu.dev --clip=/tmp/atelier
python scripts/project-media/make_video.py /tmp/atelier scripts/project-media/atelier.json public/projects/atelier/demo
python scripts/project-media/make_video.py /tmp/atelier scripts/project-media/atelier.json public/projects/atelier/card --card
python scripts/project-media/atelier_stills.py <folder with the phone screens> public/projects/atelier
```

## Notch

Its repository is private, so this needs access to it. The app runs against the
Firebase emulators with a made-up account, and nothing reaches the live site:

```bash
# In Notch's repository, each in its own terminal.
npx firebase-tools emulators:start --project demo-notch-test --only auth,firestore,storage
VITE_USE_EMULATORS=true VITE_FIREBASE_API_KEY=fake-api-key \
  VITE_FIREBASE_PROJECT_ID=demo-notch-test VITE_FIREBASE_AUTH_DOMAIN=localhost \
  VITE_FIREBASE_STORAGE_BUCKET=demo-notch-test.appspot.com \
  VITE_FIREBASE_MESSAGING_SENDER_ID=1 VITE_FIREBASE_APP_ID=1:1:web:1 \
  npx vite --port 5174

# Here. The video is this site's desk at four times of day.
python scripts/project-media/notch_video.py /tmp/desk.webm
node scripts/project-media/notch.mjs /tmp/desk.webm /tmp/notch
python scripts/project-media/make_video.py /tmp/notch scripts/project-media/notch.json public/projects/notch/demo
python scripts/project-media/crop_stills.py /tmp/notch scripts/project-media/notch.json public/projects/notch
```

## Twitch Chat Lab

The recording uses the offline mocks in that project's own repository, so the
chat is staged and no Twitch account is needed.

```bash
git clone https://github.com/essandhu/twitch-chat-lab ../twitch-chat-lab
cp scripts/project-media/twitch-chat-lab.spec.ts ../twitch-chat-lab/frontend/tests/media/
(cd ../twitch-chat-lab/frontend && npm ci && MEDIA_OUT=/tmp/tcl \
  npx playwright test --config tests/media/playwright.config.ts twitch-chat-lab.spec.ts)

# Needs Pillow and ffmpeg.
python scripts/project-media/make_video.py /tmp/tcl scripts/project-media/twitch-chat-lab.json public/projects/twitch-chat-lab/demo
python scripts/project-media/crop_stills.py /tmp/tcl scripts/project-media/twitch-chat-lab.json public/projects/twitch-chat-lab
```
