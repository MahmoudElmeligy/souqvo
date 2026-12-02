export default function Stars({ value, size = 'text-sm' }: { value: number; size?: string }) {
  return <span className={`${size} text-amber-500`} title={String(value)}>{[1, 2, 3, 4, 5].map((i) => <span key={i}>{i <= Math.round(value) ? '★' : '☆'}</span>)}</span>;
}
