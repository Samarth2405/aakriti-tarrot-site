interface StarPoint {
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
  sparkle?: boolean;
}

const STARS: StarPoint[] = [
  { left: "6%", top: "5%", size: 2, delay: "0s", duration: "4.6s" },
  { left: "14%", top: "14%", size: 3, delay: "1.2s", duration: "5.4s", sparkle: true },
  { left: "24%", top: "8%", size: 2, delay: "0.7s", duration: "4.1s" },
  { left: "38%", top: "4%", size: 2, delay: "2.1s", duration: "5.8s" },
  { left: "48%", top: "11%", size: 3, delay: "0.3s", duration: "4.9s", sparkle: true },
  { left: "63%", top: "6%", size: 2, delay: "1.9s", duration: "5.2s" },
  { left: "74%", top: "15%", size: 2.5, delay: "0.9s", duration: "4.5s" },
  { left: "86%", top: "7%", size: 3, delay: "2.4s", duration: "5.6s", sparkle: true },
  { left: "93%", top: "18%", size: 2, delay: "1.5s", duration: "4.8s" },
  { left: "9%", top: "32%", size: 2, delay: "1.1s", duration: "5.1s" },
  { left: "19%", top: "44%", size: 2.5, delay: "2.6s", duration: "4.7s" },
  { left: "82%", top: "35%", size: 2, delay: "0.5s", duration: "5.5s" },
  { left: "91%", top: "48%", size: 3, delay: "1.7s", duration: "4.4s", sparkle: true },
  { left: "5%", top: "62%", size: 2.5, delay: "2.2s", duration: "5.3s" },
  { left: "16%", top: "76%", size: 2, delay: "0.4s", duration: "4.9s" },
  { left: "88%", top: "68%", size: 2, delay: "1.4s", duration: "5.7s" },
  { left: "77%", top: "84%", size: 3, delay: "0.8s", duration: "4.6s", sparkle: true },
  { left: "31%", top: "89%", size: 2, delay: "2.8s", duration: "5.0s" },
  { left: "56%", top: "93%", size: 2, delay: "1.0s", duration: "4.3s" },
  { left: "12%", top: "94%", size: 2.5, delay: "2.0s", duration: "5.6s" },
];

export default function CelestialBackdrop() {
  return (
    <div className="celestial-backdrop" aria-hidden="true">
      <div className="nebula nebula-top" />
      <div className="nebula nebula-mid" />
      <div className="nebula nebula-low" />

      <svg className="constellation-arc" viewBox="0 0 1200 480" fill="none">
        <path
          d="M80 140 Q 340 40, 620 150 T 1120 90"
          stroke="url(#constellation-grad)"
          strokeWidth="1"
          strokeDasharray="3 7"
        />
        <circle cx="80" cy="140" r="2.2" fill="#f4d284" fillOpacity="0.45" />
        <circle cx="360" cy="92" r="2.5" fill="#f4d284" fillOpacity="0.55" />
        <circle cx="620" cy="150" r="2" fill="#e7a8a0" fillOpacity="0.45" />
        <circle cx="890" cy="138" r="2.5" fill="#f4d284" fillOpacity="0.5" />
        <circle cx="1120" cy="90" r="2" fill="#f4d284" fillOpacity="0.4" />
        <defs>
          <linearGradient id="constellation-grad" x1="80" y1="140" x2="1120" y2="90" gradientUnits="userSpaceOnUse">
            <stop stopColor="#dfaf56" stopOpacity="0.05" />
            <stop offset="0.5" stopColor="#f4d284" stopOpacity="0.3" />
            <stop offset="1" stopColor="#dfaf56" stopOpacity="0.05" />
          </linearGradient>
        </defs>
      </svg>

      {STARS.map((star, idx) =>
        star.sparkle ? (
          <span
            key={idx}
            className="star-sparkle"
            style={{
              left: star.left,
              top: star.top,
              animationDelay: star.delay,
              animationDuration: star.duration,
            }}
          >
            ✦
          </span>
        ) : (
          <span
            key={idx}
            className="star-dot"
            style={{
              left: star.left,
              top: star.top,
              width: star.size,
              height: star.size,
              animationDelay: star.delay,
              animationDuration: star.duration,
            }}
          />
        )
      )}
    </div>
  );
}
