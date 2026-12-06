/** A stretch's illustration (public/stretches/<id>.webp, drawn by scripts/generate-stretch-images.ts). */
export const stretchImageUrl = (id: string) => `${import.meta.env.BASE_URL}stretches/${id}.webp`;

export default function StretchImage({ id, name, flip = false, className = '' }: { id: string; name: string; flip?: boolean; className?: string }) {
  return (
    <img
      className={`stretch-img ${flip ? 'flip' : ''} ${className}`}
      src={stretchImageUrl(id)}
      alt={`Illustration: ${name}`}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}
