# Interactive asset GLBs land here

Each file matches a kind defined in `src/asset/interactive-asset-contract.ts`:

- `projectBook.glb`
- `heroBook.glb`
- `skillsCatalog.glb`
- `contactCard.glb`
- `globe.glb`

Commit the files after running `pnpm assets:build`, which compresses them in
place, and list the kind in `src/asset/shipped-models.ts`. Kinds that are not
listed keep their placeholder geometry. Validation runs in CI for every file
present (see `tests/unit/glb-validation.test.ts`).

Review a model on its own at `/asset-review?asset={kind}` (dev only).
