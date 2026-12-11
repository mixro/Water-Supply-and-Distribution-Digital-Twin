export default function Logo({ className = 'brand-logo' }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5eead4" />
          <stop offset="1" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#0f2238" stroke="#1f3b5e" />
      <path d="M32 10c8 11 14 19 14 27a14 14 0 0 1-28 0c0-8 6-16 14-27z" fill="url(#logo-g)" />
      <path d="M25 39a7 7 0 0 0 7 7" stroke="#e0f2fe" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}
