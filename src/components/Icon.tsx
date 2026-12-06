/** Small line icons for the main buttons (24×24, drawn with the text colour). */
const PATHS = {
  play: 'M7 4.5v15l12.5-7.5z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M6.5 6.5h11v11h-11z',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  back: 'M15 6l-6 6 6 6',
  history: 'M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3.5 4v4.5H8M12 7.5V12l3 2',
  copy: 'M8 8h11v11H8zM5 16V5h11',
  trash: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10.5 11v5M13.5 11v5',
  edit: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20.5 20.5',
  chevron: 'M6 9.5l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  calendar: 'M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4M8 14h2M14 14h2M8 17h2',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  bolt: 'M13 3L5 13.5h6.5L10 21l8.5-10.5H12z',
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20zM3.5 12.5h4l1.5-2.5 2.5 5 1.5-2.5h7.5',
  // Favourite: a plain rounded heart.
  fav: 'M12 19.6l-1.15-1.05C6.4 14.5 3.6 11.95 3.6 8.8 3.6 6.3 5.55 4.4 8 4.4c1.4 0 2.75.65 3.6 1.7l.4.5.4-.5c.85-1.05 2.2-1.7 3.6-1.7 2.45 0 4.4 1.9 4.4 4.4 0 3.15-2.8 5.7-7.25 9.75z',
  stretch: 'M13.6 4.6a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0zM4.5 8.5L12 10l7.5-1.5M12 10v5M12 15l-4.5 5M12 15l4.5 5',
} as const;

export type IconName = keyof typeof PATHS;

/** `filled`: solid shape instead of an outline (the play triangle always is). */
export default function Icon({ name, size = 18, filled: fill = false }: { name: IconName; size?: number; filled?: boolean }) {
  const filled = fill || name === 'play';
  return (
    <svg className="btn-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d={PATHS[name]}
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={filled ? 1.5 : 2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
