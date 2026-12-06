import { useEffect, useState } from 'react';
import { TECH_BY_ID } from '../data/techniques';

/** Bump when the pictures are redrawn: they're cached for good under their URL. */
const VERSION = 1;
/** A technique's illustration (public/techniques/<id>.webp, drawn by scripts/generate-technique-images.ts). */
export const techniqueImageUrl = (id: string) => `${import.meta.env.BASE_URL}techniques/${id}.webp?v=${VERSION}`;

/** One technique's picture. Drawn orthodox; `mirror` flips it for southpaws. */
export function TechniqueImage({ id, mirror = false, className = '' }: { id: string; mirror?: boolean; className?: string }) {
  const t = TECH_BY_ID[id];
  return (
    <img
      className={`tech-img ${mirror ? 'flip' : ''} ${className}`}
      src={techniqueImageUrl(id)}
      alt={t ? t.name : ''}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}

/**
 * A combo as pictures, one strike after another: the strike being thrown is shown big, with the whole combo as
 * small numbered steps underneath. Restarts whenever `restartKey` changes (e.g. a new callout of the same combo).
 */
export default function ComboPictures({
  items,
  playing = true,
  loop = true,
  stepMs = 800,
  mirror = false,
  restartKey,
  className = '',
}: {
  items: string[];
  playing?: boolean;
  loop?: boolean;
  stepMs?: number;
  mirror?: boolean;
  restartKey?: unknown;
  className?: string;
}) {
  const [i, setI] = useState(0);
  const key = items.join(' ');

  useEffect(() => setI(0), [key, restartKey]);

  useEffect(() => {
    if (!playing || items.length < 2) return;
    // A loop rests a beat on the last strike before starting over.
    const last = i === items.length - 1;
    if (last && !loop) return;
    const id = window.setTimeout(() => setI((n) => (n + 1) % items.length), last ? stepMs * 1.8 : stepMs);
    return () => window.clearTimeout(id);
  }, [i, playing, loop, stepMs, items.length]);

  const cur = items[Math.min(i, items.length - 1)];
  if (!cur) return null;
  return (
    <div className={`combo-pics ${className}`}>
      <div className="combo-pics-stage">
        {/* Every picture stays mounted (preloaded), only the current one is shown. */}
        {items.map((id, n) => (
          <TechniqueImage key={n} id={id} mirror={mirror} className={n === i ? 'on' : ''} />
        ))}
      </div>
      {items.length > 1 && (
        <ol className="combo-pics-steps" aria-label="Strikes in order">
          {items.map((id, n) => (
            <li key={n} className={n === i ? 'on' : n < i ? 'done' : ''}>
              <button type="button" onClick={() => setI(n)}>
                <span className="n">{n + 1}</span>
                {TECH_BY_ID[id]?.call ?? id}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
