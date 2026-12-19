export default function LoadingSpinner({ label }: { label?: string }) {
  const statusLabel = label || "Loading"
  return (
    <div
      role="status"
      aria-label={statusLabel}
      className="flex min-h-[calc(100dvh-4rem)] md:min-h-dvh w-full flex-1 flex-col items-center justify-center"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 120 120"
        className="logo-loader h-16 w-16 drop-shadow-sm"
        aria-hidden="true"
      >
        <path
          className="logo-loader-bubble"
          d="M24 16 H96 a12 12 0 0 1 12 12 V70 a12 12 0 0 1 -12 12 H66 L46 104 V82 H24 a12 12 0 0 1 -12 -12 V28 a12 12 0 0 1 12 -12 Z"
        />
        <path
          fill="none"
          stroke="#1FA99B"
          strokeOpacity="0.25"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M24 50 H44 L52 30 L62 66 L70 44 L76 50 H96"
        />
        <path
          className="logo-loader-ecg"
          fill="none"
          stroke="#1FA99B"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
          d="M24 50 H44 L52 30 L62 66 L70 44 L76 50 H96"
        />
      </svg>
      <span className="sr-only">{statusLabel}</span>
    </div>
  )
}
