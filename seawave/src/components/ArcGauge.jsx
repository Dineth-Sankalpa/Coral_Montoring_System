import { clamp, describeArcPath } from '../utils/gauge';

export function ArcGauge({ value, min, max, gradientId, stops }) {
  // 270-degree arc from -135deg to +135deg
  const ratio = clamp((value - min) / (max - min), 0, 1);
  const r = 48;
  const startAngle = -135;
  const endAngle = 135;
  const currentAngle = startAngle + (endAngle - startAngle) * ratio;

  return (
    <div className="gauge-card">
      <svg className="gauge-svg" viewBox="0 0 120 80" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="-60" y1="0" x2="60" y2="0">
            {stops.map((stop) => (
              <stop key={stop.offset} offset={stop.offset} stopColor={stop.stopColor} />
            ))}
          </linearGradient>
        </defs>
        <g transform="translate(60,60)">
          {/* background track */}
          <path
            d={describeArcPath(0,0, r, startAngle, endAngle)}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="10"
            fill="none"
            strokeLinecap="round"
          />
          {/* gradient arc */}
          <path
            d={describeArcPath(0,0, r, startAngle, currentAngle)}
            stroke={`url(#${gradientId})`}
            strokeWidth="10"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}
