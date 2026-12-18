const AVATAR_PALETTES = [
  'bg-sky-100 text-sky-800',
  'bg-emerald-100 text-emerald-800',
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-800',
  'bg-teal-100 text-teal-800',
  'bg-cyan-100 text-cyan-800',
  'bg-orange-100 text-orange-800',
] as const;

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface AvatarProps {
  name: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export function Avatar({ name, size = 'sm', className = '' }: AvatarProps) {
  const palette = AVATAR_PALETTES[hashName(name.toLowerCase()) % AVATAR_PALETTES.length];
  const sizeClass =
    size === 'xs'
      ? 'w-6 h-6 text-xs'
      : size === 'md'
        ? 'w-10 h-10 text-sm'
        : 'w-9 h-9 text-xs';

  return (
    <span
      title={name}
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full font-semibold shrink-0 select-none ${palette} ${sizeClass} ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}
