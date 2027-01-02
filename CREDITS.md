# Credits

Every third-party material in the scene, with where it came from and where it
is used. `scripts/blender/textures.py` downloads the scans and turns them into
the files below.

| Used for | File | Source | Maker | Licence |
|---|---|---|---|---|
| Desk, bookcase and plant stand | `public/scene/textures/walnut/` | [Walnut Veneer 02](https://polyhaven.com/a/walnut_veneer_02) | Poly Haven | CC0 |
| Project books bound in cloth, curtains | `public/scene/textures/cloth/` | [Book Pattern](https://polyhaven.com/a/book_pattern) | Poly Haven | CC0 |
| Books bound in leather or wax, desk mat | `public/scene/textures/leather/` | [Leather Red 02](https://polyhaven.com/a/leather_red_02) | Poly Haven | CC0 |
| View outside the window | `public/scene/view/` | [Belvedere](https://polyhaven.com/a/belvedere) | Poly Haven | CC0 |
| Map on the globe | inside `public/scene/models/globe.glb` | [Natural Earth](https://www.naturalearthdata.com/) | Natural Earth | Public domain |
| Head tracking, only after a visitor switches it on | `public/head-tracking/` | [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) | Google | Apache 2.0 |
| Titles and pages of books, spines on the shelves, globe, cards and drawer labels | `public/fonts/eb-garamond-variable.woff2`, `eb-garamond-italic-variable.woff2` | [EB Garamond](https://github.com/octaviopardo/EBGaramond12) | The EB Garamond Project Authors | [SIL OFL 1.1](public/fonts/eb-garamond-LICENSE.txt) |

Made for this project by the scripts in `scripts/blender/`: the paper binding
(`textures.py`), the page edges (`book_parts.py`), the marbled endpapers
(`build_project_book.py`), the spines on the shelves (`bookshelf.py`), and
every model. Gilding, labels and wear on the
bindings are drawn by `src/scene/project-books/stamp.ts`, and the printed pages
of the open book by `src/scene/hero-book/printed-pages.ts`. The cards on the
pinboard, the contact card and the drawer labels are drawn in the same way. `window_view.py`
blurs and tints the view for each time of day.
