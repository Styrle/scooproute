import type { DemandTrendPoint } from '@scooproute/db';

export interface DemandTrendChartProps {
  points: DemandTrendPoint[];
}

function hourLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Compact hourly demand-trend chart (t28). Pure SVG so it renders on the server
 * with no charting dependency. Scales to the busiest hour in the window.
 */
export function DemandTrendChart({ points }: DemandTrendChartProps) {
  const W = 320;
  const H = 120;
  const pad = { top: 12, right: 8, bottom: 22, left: 8 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = Math.max(1, ...points.map((p) => p.count));
  const n = points.length || 1;
  const slot = innerW / n;
  const barW = Math.max(6, slot * 0.6);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label="Hourly demand trend"
      preserveAspectRatio="xMidYMid meet"
    >
      <line
        x1={pad.left}
        y1={pad.top + innerH}
        x2={W - pad.right}
        y2={pad.top + innerH}
        stroke="#dbc0c4"
        strokeWidth="1"
      />
      {points.map((p, i) => {
        const h = (p.count / max) * innerH;
        const x = pad.left + i * slot + (slot - barW) / 2;
        const y = pad.top + innerH - h;
        const showLabel = i % 2 === 0 || i === points.length - 1;
        return (
          <g key={p.bucket}>
            <rect x={x} y={y} width={barW} height={h} rx="3" fill="#a03b56" opacity={0.85} />
            {p.count > 0 && (
              <text
                x={x + barW / 2}
                y={y - 3}
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill="#28180b"
              >
                {p.count}
              </text>
            )}
            {showLabel && (
              <text
                x={x + barW / 2}
                y={H - 6}
                textAnchor="middle"
                fontSize="8"
                fill="#554245"
              >
                {hourLabel(p.bucket)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
