export function MetaMark({ size = 24 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
    <path d="M5 4h17l5 5v19l-11-6-11 6V4Zm5 5v10l6-3.2 6 3.2V9l-6 4.2L10 9Z" fillRule="evenodd" />
  </svg>;
}
