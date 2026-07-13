type BrandLogoProps = {
  size?: number;
  className?: string;
};

export function BrandLogo({ size = 32, className }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <defs>
        <linearGradient id="myapp-brand-gradient" x1="4" y1="4" x2="28" y2="28">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#myapp-brand-gradient)" />
      <path
        d="M9 22V11.5L16 18.5L23 11.5V22"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24.5" cy="8.5" r="2" fill="white" fillOpacity="0.9" />
    </svg>
  );
}

type BrandWordmarkProps = {
  logoSize?: number;
  className?: string;
  textClassName?: string;
};

export function BrandWordmark({
  logoSize = 28,
  className = "inline-flex items-center gap-2.5",
  textClassName = "text-lg font-semibold tracking-tight",
}: BrandWordmarkProps) {
  return (
    <span className={className}>
      <BrandLogo size={logoSize} />
      <span className={textClassName}>My App</span>
    </span>
  );
}
