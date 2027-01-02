# Pictures for the project books

A project with `pictures` in `src/content/projects/` opens as a short book: a
demo, how it works, and the details. Its files are in `public/projects/<id>/`.

They are recorded from the real app, close up and at twice the size, so that
they can be read on a page:

1. `<id>.spec.ts` drives the app and saves frames and stills.
2. `make_video.py` cuts the frames to one clip with a moving camera, as
   `demo.mp4`, `demo.webm` and the still `demo.webp`.
3. `crop_stills.py` cuts the stills to the part that matters.

`<id>.json` holds the camera's moves and the crops, in shares of the picture.
Keep a clip under about 2 MB. It is only loaded when its book opens.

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
