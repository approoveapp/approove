import { cn } from "@/lib/utils";

function hash(value: string) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

const PEOPLE_TONES = [
  { bg: "#1B1917", fg: "#F4E9E1" },
  { bg: "#E3F0FD", fg: "#00529F" },
  { bg: "#F2E6FE", fg: "#6A27B0" },
  { bg: "#FFF2CF", fg: "#7A5200" },
  { bg: "#DDF5E4", fg: "#0A6B2A" },
  { bg: "#FFE8E1", fg: "#A8300F" },
  { bg: "#EFE2D6", fg: "#45403B" },
];

const CLIENT_TONES = [
  { bg: "#FFB200", fg: "#1B1917" },
  { bg: "#FF5C38", fg: "#1B1917" },
  { bg: "#AB54F7", fg: "#FFFFFF" },
  { bg: "#00AA3C", fg: "#FFFFFF" },
  { bg: "#0072E3", fg: "#FFFFFF" },
  { bg: "#00529F", fg: "#FFFFFF" },
];

export function initials(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Cor estável por cliente, tirada da paleta da marca. */
export function clientTone(seed: string) {
  return CLIENT_TONES[hash(seed) % CLIENT_TONES.length];
}

export function UserAvatar({
  name,
  image,
  seed,
  size = 24,
  className,
  title,
}: {
  name?: string | null;
  image?: string | null;
  /** Chave estável (id ou e-mail) para a cor; sem ela, usa o nome. */
  seed?: string | null;
  size?: number;
  className?: string;
  title?: string;
}) {
  const tone = PEOPLE_TONES[hash(seed || name || "?") % PEOPLE_TONES.length];
  return (
    <span
      className={cn("a-av", className)}
      style={{ ["--s" as string]: `${size}px`, background: tone.bg, color: tone.fg }}
      title={title ?? name ?? undefined}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

/** Monograma do cliente: quadrado arredondado, cor estável pelo slug. */
export function ClientAvatar({ name, seed, size = 24, className }: { name: string; seed?: string; size?: number; className?: string }) {
  const tone = clientTone(seed || name);
  const letter = (name.trim()[0] ?? "?").toUpperCase();
  return (
    <span className={cn("a-cav", className)} style={{ ["--s" as string]: `${size}px`, background: tone.bg, color: tone.fg }} aria-hidden="true">
      {letter}
    </span>
  );
}

export function AvatarStack({
  people,
  size = 22,
  max = 4,
}: {
  people: Array<{ name?: string | null; image?: string | null; seed?: string | null }>;
  size?: number;
  max?: number;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="a-av-stack">
      {shown.map((person, index) => (
        <UserAvatar key={(person.seed ?? person.name ?? "") + index} {...person} size={size} />
      ))}
      {rest > 0 && (
        <span className="a-av" style={{ ["--s" as string]: `${size}px`, background: "var(--sand)", color: "var(--ink-2)" }}>
          +{rest}
        </span>
      )}
    </span>
  );
}
