import type { InteractiveAssetKind } from '@/asset/interactive-asset-contract';

/**
 * Interactive assets whose GLB is committed under `public/scene/models/`.
 * Objects not listed keep their placeholder geometry, so nothing probes for
 * files that do not exist. `shipped-models.test.ts` keeps this in step with
 * the directory.
 */
export const SHIPPED_MODELS: ReadonlySet<InteractiveAssetKind> = new Set([
  'projectBook',
  'heroBook',
  'skillsCatalog',
  'contactCard',
  'globe',
]);
