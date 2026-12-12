interface Props {
  data: number[];
  width?: number;
  height?: number;
  stroke?: string;
  fill?: boolean;
  strokeWidth?: number;
}

/** Minimal dependency-free sparkline. Auto-colours by net direction unless a
 *  stroke is given. */
export default function Sparkline({
  data,
  width = 96,
  height = 28,
  stroke,
  fill = false,
  strokeWidth = 1.5,
}: Props) {
  if (!data || data.length < 2) {
    return <div style={{ width, height }} aria-hidden />;
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const n = data.length;
  const pad = strokeWidth + 0.5;
  const innerH = height - pad * 2;

  const pts = data.map((v, i) => {
    const x = (i / (n - 1)) * width;
    const y = pad + innerH - ((v - min) / range) * innerH;
    return [x, y] as const;
  });

  const d = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");

  const up = data[data.length - 1] >= data[0];
  const color = stroke ?? (up ? "var(--color-up)" : "var(--color-down)");
  const gradId = `sg-${Math.round(pts[0][1])}-${n}-${up ? "u" : "d"}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      {fill && (
        <>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <path
            d={`${d} L${width},${height} L0,${height} Z`}
            fill={`url(#${gradId})`}
            stroke="none"
          />
        </>
      )}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
