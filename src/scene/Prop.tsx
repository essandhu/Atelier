'use client';

import { ModelBoundary } from '@/asset/ModelBoundary';
import { usePropModel, type PropName } from '@/asset/usePropModel';
import { useOwnMaterials, type Dress } from '@/scene/materials/useOwnMaterials';

interface PropProps {
  name: PropName;
  /** Must keep its identity between renders. */
  dress?: Dress;
}

const Model = ({ name, dress }: PropProps): React.ReactElement => {
  const root = usePropModel(name);
  useOwnMaterials(root, dress);
  return <primitive object={root} />;
};

/** A prop in its place. Until it has loaded, or if it fails, nothing shows. */
export const Prop = (props: PropProps): React.ReactElement => (
  <ModelBoundary fallback={null}>
    <Model {...props} />
  </ModelBoundary>
);
