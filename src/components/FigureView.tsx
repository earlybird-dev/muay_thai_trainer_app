import { Suspense, lazy, useState } from 'react';
import FighterLoader from './FighterLoader';
import Figure, { type FigureProps } from './Figure';
import type { CameraView } from './Figure3D';
import { useStore } from '../lib/store';
import { fighterById } from '../data/fighters';

const Figure3D = lazy(() => import('./Figure3D'));

export interface FigureViewProps extends FigureProps {
  /** Override the user's 2D/3D setting. */
  mode?: '2d' | '3d';
  view?: CameraView;
  interactive?: boolean;
}

/**
 * Renders the fighter according to the user's setting: the animated figure in 3D (falling back to 2D) or 2D.
 */
export default function FigureView({ mode, view, interactive, ...props }: FigureViewProps) {
  const { data } = useStore();
  const [unsupported, setUnsupported] = useState(false);
  const m = mode ?? data.settings.figure;
  const use3d = m !== '2d' && !unsupported;
  const look = props.look ?? fighterById(data.settings.fighter);

  if (!use3d) return <Figure {...props} look={look} />;
  return (
    <Suspense fallback={<FighterLoader label="Loading 3D fighter…" className={`figure3d-loading ${props.className ?? ''}`} />}>
      <Figure3D {...props} look={look} view={view} interactive={interactive} onUnsupported={() => setUnsupported(true)} />
    </Suspense>
  );
}
