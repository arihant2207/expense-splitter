export function SettledIllustration() {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="w-12 h-12 mx-auto text-emerald-500"
    >
      <circle cx="32" cy="32" r="28" className="fill-emerald-50 stroke-emerald-200" strokeWidth="2" />
      <path
        d="M21 33.5L28.5 41L44 25"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EmptyExpensesIllustration() {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="w-12 h-12 mx-auto text-slate-400"
    >
      <rect x="14" y="10" width="36" height="44" rx="6" className="fill-slate-100 stroke-slate-300" strokeWidth="2" />
      <path d="M22 23H42M22 31H38M22 39H32" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

