export function MemoSpaceLogo({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 select-none"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#1F2433" />
      <g transform="rotate(6 17 17)">
        <rect x="7" y="7" width="18" height="18" rx="3.5" fill="#7FB5FF" />
      </g>
      <path
        d="M11 14C11 11.7909 12.7909 10 15 10H25C27.2091 10 29 11.7909 29 14V23.5L23.5 29H15C12.7909 29 11 27.2091 11 25V14Z"
        fill="#FEE47A"
      />
      <path d="M29 23.5L23.5 29V23.5H29Z" fill="#E8B931" />
      <rect x="14.5" y="15" width="10.5" height="2" rx="1" fill="#7A5D12" fillOpacity="0.65" />
      <rect x="14.5" y="19" width="8.5" height="2" rx="1" fill="#7A5D12" fillOpacity="0.55" />
      <rect x="14.5" y="23" width="6" height="2" rx="1" fill="#7A5D12" fillOpacity="0.45" />
    </svg>
  );
}
