# Atelier

A developer portfolio you walk into instead of scroll through: a study, rendered in real time in the browser, where projects are books on the desk, skills are filed in a card catalogue, and recent GitHub activity is pinned to the wall.

**[www.ericksandhu.dev](https://www.ericksandhu.dev)** · [text edition](https://www.ericksandhu.dev/fallback), the same content without the 3D or JavaScript

![The desk in the evening. The open book comes up to the camera with a short film of the project on the left page and its description on the right. A page turns to two captioned pictures. Then the card catalogue opens to show a list of skills.](.github/media/demo.gif)

<sub>Recorded from the live site. Every picture here can be taken again with [`scripts/capture-showcase.mjs`](scripts/capture-showcase.mjs).</sub>

## What's in the room

| Object | What it holds |
|---|---|
| Open book and the stack beside it | One project each, as a short picture book: a demo, how it works, and the details. Pointing at a book plays its demo in small |
| Card catalogue | Skills, grouped by drawer and linked to the projects that use them |
| Pinboard | Commits, streak, merged pull requests and contributions from the last 90 days on GitHub |
| Globe | Location. It spins |
| Contact card | Email and profiles |

An opened object comes up to the camera and the text is set on the object itself. It is real HTML, so it can be selected, scrolled and read by a screen reader.

![The open book close to the camera. The left page plays a film of the desk, and the right page describes Atelier, with a link to its source.](.github/media/open-book.jpg)

The room follows the visitor's clock. Add `?time=morning`, `day`, `evening` or `night` to the address to choose.

<table>
  <tr>
    <td width="50%"><a href="https://www.ericksandhu.dev/?time=morning"><img src=".github/media/morning.jpg" alt="The study in the morning, in cool light with long shadows from the window"></a><p align="center"><sub>Morning</sub></p></td>
    <td width="50%"><a href="https://www.ericksandhu.dev/?time=day"><img src=".github/media/day.jpg" alt="The study by day, in bright neutral light"></a><p align="center"><sub>Day</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://www.ericksandhu.dev/?time=evening"><img src=".github/media/evening.jpg" alt="The study in the evening, in low orange sunlight"></a><p align="center"><sub>Evening</sub></p></td>
    <td width="50%"><a href="https://www.ericksandhu.dev/?time=night"><img src=".github/media/night.jpg" alt="The study at night, lit by the desk lamp"></a><p align="center"><sub>Night</sub></p></td>
  </tr>
</table>

On a phone the camera looks down from higher up, so the whole desk fits an upright screen, and an opened object fills it with a flat page that is easy to scroll.

<table>
  <tr>
    <td width="33%"><img src=".github/media/phone.jpg" alt="The study on a phone: the pictures and pinboard above, the desk with the open book, globe, cup, card catalogue and stacked books below"><p align="center"><sub>The desk</sub></p></td>
    <td width="33%"><img src=".github/media/phone-names.jpg" alt="The same view with a name label on every object that can be opened"><p align="center"><sub>With names shown</sub></p></td>
    <td width="33%"><img src=".github/media/phone-page.jpg" alt="Atelier's book on a phone: a film at the top, the description below it, and arrows to turn the page"><p align="center"><sub>An open project</sub></p></td>
  </tr>
</table>

## Ways to get around

| With | How |
|---|---|
| Mouse or touch | Point at an object to see its name, click or tap to open it. **Show names** labels everything at once |
| Keyboard | <kbd>Tab</kbd> moves between objects, <kbd>Enter</kbd> opens, <kbd>Esc</kbd> closes. <kbd>Shift</kbd>+<kbd>Enter</kbd> opens a flat panel instead of the object, and <kbd>V</kbd> switches between the two |
| Your head | Optional and off by default. **Enable head control** lets a webcam follow your head: look at an object and hold still to open it, lower your head to read on. The picture is processed in the browser and never leaves the device |

Visitors who ask for reduced motion get flat panels and no camera moves.

## How it works

```mermaid
flowchart TB
  content["src/content<br/>hand-written, checked by Zod"]
  github["GitHub GraphQL API"]

  subgraph server["Next.js on Vercel"]
    loaders["Loaders<br/>GitHub data cached for an hour"]
    fallback["Text edition<br/>/fallback, no JavaScript"]
  end

  subgraph browser["Browser"]
    scene["Scene<br/>React Three Fiber"]
    stores[("Zustand stores<br/>open object, time of day,<br/>preferences, head position")]
    pages["Pages and panels<br/>HTML set on the objects"]
    head["Head control<br/>MediaPipe, loaded on request"]
  end

  content --> loaders
  github --> loaders
  loaders --> fallback
  loaders --> scene
  scene <--> stores
  stores <--> pages
  stores <--> head
```

The scene reads its state from small vanilla Zustand stores, one per concern, so moving the camera or an object does not re-render React components.

### From Blender script to browser

There are no `.blend` files. Every model is built by a Python script in [`scripts/blender/`](scripts/blender), so any of them can be changed and built again.

```mermaid
flowchart LR
  models["Model scripts<br/>books, globe, catalogue…"]
  layout["layout.json<br/>positions, sun and lamp"]
  room["room.py<br/>desk, walls, bookcase"]
  check{"Contract test"}
  bake["Baked light<br/>four times of day"]
  scene["Scene"]

  models -->|Draco| check --> scene
  layout --> room
  room -->|Draco| scene
  room --> bake --> scene
  layout --> scene
```

- **Soft light is baked, direct light is live.** Sky light and every bounce come from a lightmap for each time of day. The sun and the lamp stay live, so an object that is picked up takes its shadow with it. See [Baking the room and its light](scripts/bake-lightmaps.md).
- **One layout file.** The site and the bake read the same positions and light values, so they cannot drift apart.
- **Models have a contract.** [`interactive-asset-contract.ts`](src/asset/interactive-asset-contract.ts) lists the parts, animations and dimensions each interactive model must have, and a test checks every shipped file against it.

More on the files themselves is in [Scene assets](public/scene/README.md). Scans, fonts and maps made by others are listed in [Credits](CREDITS.md).

### Built with

- **Next.js 15, React 19 and TypeScript**
- **React Three Fiber and Three.js** for the scene, from a single `<Canvas>` in [`src/scene/Scene.tsx`](src/scene/Scene.tsx)
- **Radix Dialog** for the panels, which brings the focus trap and <kbd>Esc</kbd> handling
- **Tailwind CSS v4** with design tokens in [`src/styles/tokens.css`](src/styles/tokens.css), and **Framer Motion** for the interface
- **Zod** for content and environment variables, so a typo stops the build instead of reaching the site
- **Vitest, Playwright and axe-core** for tests

## Run it locally

You need **Node 20**, or 22 and later, and **pnpm 9**, which Corepack installs in the right version.

```bash
corepack enable
pnpm install
cp .env.example .env.local
pnpm dev
```

Before `pnpm dev`, fill in three values in `.env.local`. The site does not start without them.

| Variable | Value |
|---|---|
| `GITHUB_PAT` | A GitHub token with the `read:user` scope |
| `GITHUB_USERNAME` | The account whose activity is shown |
| `REVALIDATE_SECRET` | Any text. It protects `POST /api/revalidate`, which refreshes the GitHub data early |

To try it without a token, set `NEXT_PUBLIC_GITHUB_MODE=fixture` and put any text in the other three. The pinboard then shows sample activity.

Then open http://localhost:3000.

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build`, `pnpm start` | Production build, and serving it |
| `pnpm typecheck`, `pnpm lint` | TypeScript and ESLint |
| `pnpm test` | Unit and component tests, including the model contract |
| `pnpm e2e` | Playwright tests in a real browser, with sample GitHub data |
| `pnpm assets:verify` | Checks the size of the scene files |
| `pnpm bundle:verify` | Checks the size of the JavaScript, after `pnpm build` |

## Performance and quality checks

These run on every push:

- type check, lint, unit, component and end-to-end tests
- **Accessibility:** axe-core finds no serious or critical problem in the scene at any time of day, on the text edition, or on the open pages it checks
- **Scene files:** at most 15 MB, including 2 MB set aside for a lightmap. Today they take 4.4 MB
- **JavaScript:** at most 500 KB gzipped for the first load of the main page, and 1 MB for any other. Post-processing and head tracking must stay out of that first load

On a device that cannot keep up, the scene lowers its own resolution until the motion is smooth.

Lighthouse and screenshot comparison are also set up, for Vercel previews, but do not give results yet.

## Contributing

This is a personal production project, so outside contributions aren't accepted. Bug reports and suggestions are welcome as [issues](https://github.com/essandhu/atelier/issues).

## License

The code is under the [MIT License](LICENSE). The writing in `src/content/` and the files in `public/` and `.github/media/` are not: all rights are reserved, except for third-party material, which keeps the licence given in [Credits](CREDITS.md).
