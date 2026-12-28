export default function CelestialDivider() {
  return (
    <div className="celestial-divider" role="separator" aria-hidden="true">
      <span className="divider-line" />
      <span className="divider-glyphs">
        <span className="divider-moon">☾</span>
        <span className="divider-star">✦</span>
        <span className="divider-orb" />
        <span className="divider-star">✦</span>
        <span className="divider-moon">☽</span>
      </span>
      <span className="divider-line" />
    </div>
  );
}
