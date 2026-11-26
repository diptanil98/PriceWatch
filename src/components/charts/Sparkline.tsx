import { cn } from "@/lib/utils/cn";

export function Sparkline({
  data,
  className,
  tone,
}: {
  data: number[];
  className?: string;
  tone?: "success" | "danger" | "warning" | "muted";
}) {
  const width = 200;
  const height = 40;
  if (data.length < 2) {
    return (
      <svg viewBox={`0 0 ${width} ${height}`} className={cn("h-10 w-full", className)} aria-hidden>
        <line x1="0" x2={width} y1={height / 2} y2={height / 2} stroke="var(--border)" strokeWidth="2" strokeDasharray="4 4" />
      </svg>
    );
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - 4 - ((v - min) / range) * (height - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const resolved =
    tone ?? (data[data.length - 1] < data[0] ? "success" : data[data.length - 1] > data[0] ? "danger" : "muted");
  const color = `var(--${resolved === "muted" ? "muted" : resolved})`;
  const last = pts[pts.length - 1].split(",");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={cn("h-10 w-full", className)} aria-hidden>
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r="3" fill={color} />
    </svg>
  );
}
