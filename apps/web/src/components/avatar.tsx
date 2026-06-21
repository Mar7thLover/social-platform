// Deterministic initials avatar — falls back to a stable gradient when there is
// no uploaded image. Same seed always yields the same gradient. The palette is a
// muted, harmonious set of earth tones (clay, sand, sage, slate) that sits calmly
// alongside the warm-paper design language.
const GRADIENTS: [string, string][] = [
  ['#C4633F', '#E0926B'], // terracotta → peach
  ['#B5814A', '#D9B077'], // caramel → sand
  ['#7C8B57', '#A8B77E'], // olive → sage
  ['#4F7C6E', '#84AC9C'], // pine → mint
  ['#4E6E8E', '#86A6C2'], // slate → sky
  ['#8A5A7C', '#B98DAB'], // plum → mauve
  ['#C25B5B', '#E29191'], // clay rose
  ['#A98B3E', '#D6BE73'], // ochre → gold
  ['#5B6B8A', '#929FBC'], // indigo slate
  ['#6E8A4F', '#A0BC7E'], // moss → leaf
];

function hashIndex(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h % GRADIENTS.length;
}

export function Avatar({
  seed,
  name,
  src,
  className = 'h-10 w-10 text-sm',
  square = false,
}: {
  seed: string;
  name: string;
  /** Uploaded image URL; when present it is shown instead of the initial. */
  src?: string | null;
  /** Tailwind sizing/typography classes (height, width, text size). */
  className?: string;
  square?: boolean;
}) {
  const fallback: [string, string] = ['#C4633F', '#E0926B'];
  const [from, to] = GRADIENTS[hashIndex(seed || name || '?')] ?? fallback;
  const initial = (name || '?').trim().slice(0, 1).toUpperCase();
  const rounded = square ? 'rounded-xl' : 'rounded-full';

  return (
    <div
      className={`flex shrink-0 select-none items-center justify-center overflow-hidden bg-secondary font-semibold text-white shadow-sm ring-1 ring-black/5 ${rounded} ${className}`}
      style={src ? undefined : { backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}
    >
      {src ? (
        <img src={src} alt={name} className="h-full w-full object-cover" draggable={false} />
      ) : (
        initial
      )}
    </div>
  );
}
