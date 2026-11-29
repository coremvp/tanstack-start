export function OrangeGrain({
  id,
  className,
}: {
  id: string;
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 600 600"
      fill="none"
    >
      <defs>
        <radialGradient id={`${id}-orange`} cx="0.3" cy="0.2" r="0.85">
          <stop stopColor="#ffc078" />
          <stop offset="0.55" stopColor="#fa7a24" />
          <stop offset="1" stopColor="#de4c08" />
        </radialGradient>
        <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.8"
            numOctaves="3"
            seed="7"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.38" />
          </feComponentTransfer>
          <feBlend in="SourceGraphic" mode="soft-light" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <circle
        cx="300"
        cy="300"
        r="300"
        fill={`url(#${id}-orange)`}
        filter={`url(#${id}-grain)`}
      />
    </svg>
  );
}
