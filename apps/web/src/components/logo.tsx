export function Logo({ className = "h-5" }: { className?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="raive-mark-grad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fafafa" />
            <stop offset="1" stopColor="#b0b0ba" />
          </linearGradient>
        </defs>
        <path
          d="M12 2L22 8V16L12 22L2 16V8L12 2Z"
          stroke="url(#raive-mark-grad)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M12 7L17 10V14L12 17L7 14V10L12 7Z"
          fill="url(#raive-mark-grad)"
        />
      </svg>
      <span className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--color-text-primary)]">
        RAIVE
      </span>
    </div>
  );
}
