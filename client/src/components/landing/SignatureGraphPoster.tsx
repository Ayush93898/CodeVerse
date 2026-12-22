import React from 'react';

interface PosterProps {
  beat?: 0 | 1 | 2;
  className?: string;
}

/**
 * Crisp, readable SVG architecture diagram used on mobile stacked story frames,
 * reduced-motion mode, and non-WebGL fallback.
 */
export const SignatureGraphPoster: React.FC<PosterProps> = ({ beat = 1, className = '' }) => {
  const isImpact = beat === 2;
  const showEdges = beat >= 1;

  const clusters = [
    { x: 100, y: 112, label: 'Frontend', color: '#52B8FF', hot: isImpact },
    { x: 235, y: 66, label: 'Routes', color: isImpact ? '#FF9F0A' : '#2984FF', hot: isImpact },
    { x: 370, y: 132, label: 'Services', color: isImpact ? '#FF9F0A' : '#9E70FF', hot: isImpact },
    { x: 510, y: 78, label: 'Models', color: '#30D16B', hot: false },
    { x: 235, y: 196, label: 'Utils', color: '#B2BCD0', hot: false },
  ];

  const links: Array<[number, number, boolean]> = [
    [0, 1, isImpact],
    [1, 2, isImpact],
    [2, 3, false],
    [0, 4, false],
    [2, 4, false],
  ];

  // Satellite dots around each cluster hub so it reads like real software architecture
  const satellites: Array<{ cx: number; cy: number; r: number; color: string }> = [
    { cx: 74, cy: 84, r: 4, color: '#52B8FF' },
    { cx: 66, cy: 136, r: 3.5, color: '#52B8FF' },
    { cx: 128, cy: 82, r: 3.5, color: '#52B8FF' },
    { cx: 205, cy: 40, r: 3.5, color: '#2984FF' },
    { cx: 268, cy: 44, r: 4, color: '#2984FF' },
    { cx: 342, cy: 96, r: 3.5, color: '#9E70FF' },
    { cx: 406, cy: 112, r: 4, color: '#9E70FF' },
    { cx: 392, cy: 168, r: 3.5, color: '#9E70FF' },
    { cx: 482, cy: 48, r: 3.5, color: '#30D16B' },
    { cx: 540, cy: 102, r: 4, color: '#30D16B' },
    { cx: 204, cy: 186, r: 3.5, color: '#B2BCD0' },
    { cx: 266, cy: 204, r: 3.5, color: '#B2BCD0' },
  ];

  return (
    <div className={`w-full h-full flex items-center justify-center ${className}`}>
      <svg
        viewBox="24 10 560 230"
        className="w-full h-full"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Illustrative software architecture cluster diagram"
      >
        {/* Satellite connections */}
        {showEdges &&
          satellites.map((s, idx) => {
            const hubIdx = idx < 3 ? 0 : idx < 5 ? 1 : idx < 8 ? 2 : idx < 10 ? 3 : 4;
            const hub = clusters[hubIdx];
            return (
              <line
                key={`sl-${idx}`}
                x1={hub.x}
                y1={hub.y}
                x2={s.cx}
                y2={s.cy}
                stroke={hub.color}
                strokeOpacity={0.28}
                strokeWidth={1.2}
              />
            );
          })}

        {/* Primary cross-cluster backbone links */}
        {showEdges &&
          links.map(([a, b, hot], idx) => (
            <line
              key={`lk-${idx}`}
              x1={clusters[a].x}
              y1={clusters[a].y}
              x2={clusters[b].x}
              y2={clusters[b].y}
              stroke={hot ? '#FF9F0A' : '#4C9EFF'}
              strokeOpacity={hot ? 0.9 : 0.45}
              strokeWidth={hot ? 2.6 : 1.6}
            />
          ))}

        {/* Satellite nodes */}
        {satellites.map((s, idx) => (
          <circle key={`sat-${idx}`} cx={s.cx} cy={s.cy} r={s.r} fill={s.color} fillOpacity={0.85} />
        ))}

        {/* Cluster hubs + crisp readable labels */}
        {clusters.map((c) => (
          <g key={c.label}>
            <circle
              cx={c.x}
              cy={c.y}
              r={c.hot ? 30 : 24}
              fill={c.color}
              fillOpacity={c.hot ? 0.2 : 0.12}
            />
            <circle
              cx={c.x}
              cy={c.y}
              r={18}
              fill="none"
              stroke={c.color}
              strokeOpacity={0.42}
              strokeWidth={1.2}
            />
            <circle cx={c.x} cy={c.y} r={10.5} fill={c.color} />
            <text
              x={c.x}
              y={c.y + 36}
              textAnchor="middle"
              fill="#F5F5F7"
              fontFamily="Inter Variable, Inter, sans-serif"
              fontSize="14"
              fontWeight="500"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};
