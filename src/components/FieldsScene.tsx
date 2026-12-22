/** Crop rows running to the hills: the picture on the welcome and sign-in pages. Three times as wide as it is tall. */
export default function FieldsScene({ className }: { className?: string }) {
  // Rows fan out from one point on the horizon to the bottom edge.
  const rows = Array.from({ length: 23 }, (_, i) => -1100 + i * 170);
  return (
    <svg viewBox="0 80 1200 400" preserveAspectRatio="xMaxYMax slice" className={className} aria-hidden="true">
      <defs>
        <clipPath id="scene-rows">
          <path d="M0 330C260 270 520 262 760 292s320 40 440 20v208H0Z" />
        </clipPath>
        <linearGradient id="scene-grain" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9c878" />
          <stop offset="1" stopColor="#cf9a3c" />
        </linearGradient>
        <linearGradient id="scene-soil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a6340" />
          <stop offset="1" stopColor="#5b3d25" />
        </linearGradient>
      </defs>
      <circle cx="735" cy="152" r="58" fill="#e3b75a" />
      <g transform="matrix(-1 0 0 1 1200 0)">
      <path d="M0 190C150 120 300 110 470 160s300 60 430 10 220-50 300-20v370H0Z" fill="#2f6b4c" />
      <path d="M0 250C190 180 330 200 520 232s420-70 680-32v320H0Z" fill="#5f8f56" />
      <path d="M560 238C760 190 960 176 1200 200v140L700 330Z" fill="url(#scene-grain)" />
      <path d="M0 330C260 270 520 262 760 292s320 40 440 20v208H0Z" fill="url(#scene-soil)" />
      <g clipPath="url(#scene-rows)" fill="#7fa860">
        {rows.map((x) => (
          <path key={x} d={`M640 200 ${x} 520h74Z`} />
        ))}
      </g>
      {/* Barn and silo on the near hill */}
      <path d="M236 170h22v66h-22z" fill="#e4dbc9" />
      <path d="M236 170a11 11 0 0 1 22 0z" fill="#a59679" />
      <path d="M166 236v-38l12-17 24-13 24 13 12 17v38z" fill="#a43c22" />
      <path d="m162 200 14-21 26-14 26 14 14 21-5 3-13-18-22-11-22 11-13 18z" fill="#f3eee3" />
      <path d="M190 236v-28h24v28z" fill="#6c2413" />
      </g>
    </svg>
  );
}
