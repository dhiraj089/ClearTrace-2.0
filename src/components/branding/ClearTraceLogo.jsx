const LOGO_SOURCES = {
  full: '/branding/cleartrace-logo-transparent.png',
  symbol: '/branding/cleartrace-symbol.png',
};

export default function ClearTraceLogo({
  variant = 'full',
  height = 30,
  className = '',
  alt = 'ClearTrace',
  decorative = false,
}) {
  const src = LOGO_SOURCES[variant] || LOGO_SOURCES.full;
  const isSymbol = variant === 'symbol';

  return (
    <img
      src={src}
      alt={decorative ? '' : alt}
      aria-hidden={decorative ? 'true' : undefined}
      className={`ct-logo-img ${isSymbol ? 'is-symbol' : 'is-full'} ${className}`.trim()}
      style={{
        height: typeof height === 'number' ? `${height}px` : height,
        width: isSymbol ? (typeof height === 'number' ? `${height}px` : height) : 'auto',
        objectFit: 'contain',
        display: 'block',
        flexShrink: 0,
      }}
      draggable="false"
    />
  );
}
