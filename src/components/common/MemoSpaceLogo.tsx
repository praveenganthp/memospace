import logoSrc from '../../assets/memospace-logo.png';

export function MemoSpaceLogo({ size = 24 }: { size?: number }) {
  return (
    <img
      src={logoSrc}
      width={size}
      height={size}
      alt="MemoSpace logo"
      draggable={false}
      className="shrink-0 select-none object-contain"
    />
  );
}
