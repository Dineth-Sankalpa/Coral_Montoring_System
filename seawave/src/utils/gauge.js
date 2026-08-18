// Sensor gauge ranges, condition thresholds, and small numeric/formatting helpers
// shared by the ArcGauge component and the Dashboard readouts.

export const gaugeRanges = {
  ph: { min: 6.5, max: 8.5, label: 'pH', unit: '' },
  salinity: { min: 28, max: 38, label: 'Salinity', unit: 'ppt' },
  temperature: { min: 18, max: 32, label: 'Temp', unit: '°C' },
};

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function hexToRgba(hex, alpha = 1) {
  const value = hex.replace('#', '');
  const normalized = value.length === 3
    ? value.split('').map((char) => char + char).join('')
    : value;
  const int = Number.parseInt(normalized, 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getCondition(key, value) {
  // Handle null, undefined, or NaN
  if (value === null || value === undefined || Number.isNaN(value)) {
    return { label: 'Unknown', color: '#d0d7ff' };
  }

  // Handle sensor not responding (-1)
  if (value === -1) {
    return { label: 'Not Responding', color: '#808080' };
  }

  const thresholds = {
    temperature: [
      // Normal: 18°C - 29°C
      { label: 'Normal', color: '#7cff75', min: 18, max: 29.001 },
      // Warning: 29.1°C - 30.5°C
      { label: 'Warning', color: '#ffd86b', min: 29.001, max: 30.501 },
      // Critical: >30.5°C
      { label: 'Critical', color: '#ff6c6c', min: 30.501, max: Infinity },
      // Critical: <18°C
      { label: 'Critical', color: '#ff6c6c', min: -Infinity, max: 18 },
    ],
    salinity: [
      { label: 'Normal', color: '#7cff75', min: 32, max: 35.001 },
      { label: 'Warning', color: '#ffd86b', min: 30, max: 32 },
      { label: 'Warning', color: '#ffd86b', min: 35.001, max: Infinity },
      { label: 'Critical', color: '#ff6c6c', min: -Infinity, max: 30 },
      { label: 'Critical', color: '#ff6c6c', min: 38, max: Infinity },
    ],
    ph: [
      { label: 'Normal', color: '#7cff75', min: 8.1, max: 8.401 },
      { label: 'Warning', color: '#ffd86b', min: 7.9, max: 8.1 },
      { label: 'Warning', color: '#ffd86b', min: 8.401, max: 8.6 },
      { label: 'Critical', color: '#ff6c6c', min: -Infinity, max: 7.9 },
      { label: 'Critical', color: '#ff6c6c', min: 8.6, max: Infinity },
    ],
  };

  const rules = thresholds[key] || [];
  const condition = rules.find((rule) => value >= rule.min && value < rule.max);
  return condition || { label: 'Unknown', color: '#d0d7ff' };
}

// Check if a sensor value indicates a problem
export function isSensorStatus(value) {
  return value === -1;
}

// Check if a value is valid (not null, undefined, NaN, or -1)
export function isValidValue(value) {
  return value !== null && value !== undefined && !Number.isNaN(value) && value !== -1;
}

// Format value for display
export function formatValue(value) {
  if (value === -1) return 'N/A';
  if (value === null || value === undefined || Number.isNaN(value)) return '--';
  return `${value.toFixed(1)}`;
}

export function polarToCartesian(cx, cy, r, angleDeg) {
  const angleRad = (angleDeg - 90) * Math.PI / 180.0;
  return {
    x: cx + (r * Math.cos(angleRad)),
    y: cy + (r * Math.sin(angleRad))
  };
}

export function describeArcPath(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return ['M', start.x, start.y, 'A', r, r, 0, largeArcFlag, 0, end.x, end.y].join(' ');
}
