"use client";

import { useState } from "react";

interface HeroCardData {
  id: "sun" | "moon" | "star";
  numeral: string;
  name: string;
  theme: string;
  message: string;
}

const HERO_CARDS: HeroCardData[] = [
  {
    id: "sun",
    numeral: "XIX",
    name: "The Sun",
    theme: "Clarity · Warmth",
    message:
      "What feels tangled already knows the light. Bring it honestly, and we will see clearly.",
  },
  {
    id: "moon",
    numeral: "XVIII",
    name: "The Moon",
    theme: "Intuition · Truth",
    message:
      "Not everything asks to be forced tonight. Let the quiet 2 a.m. truth rise gently.",
  },
  {
    id: "star",
    numeral: "XVII",
    name: "The Star",
    theme: "Hope · Renewal",
    message:
      "Even after a heavy chapter, a steadier path is forming. One gentle step meets the rest.",
  },
];

function SunGlyph() {
  return (
    <svg className="card-glyph" width="74" height="74" viewBox="0 0 84 84" fill="none" aria-hidden="true">
      <circle cx="42" cy="42" r="28" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="2 4" />
      <circle cx="42" cy="42" r="15.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="42" cy="42" r="8.5" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="42" cy="42" r="2.5" fill="currentColor" />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i * Math.PI) / 6;
        const long = i % 2 === 0;
        const r1 = 20;
        const r2 = long ? 35 : 28;
        return (
          <line
            key={i}
            x1={42 + r1 * Math.cos(a)}
            y1={42 + r1 * Math.sin(a)}
            x2={42 + r2 * Math.cos(a)}
            y2={42 + r2 * Math.sin(a)}
            stroke="currentColor"
            strokeWidth={long ? "1.9" : "1.4"}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

function MoonGlyph() {
  return (
    <svg className="card-glyph" width="74" height="74" viewBox="0 0 84 84" fill="none" aria-hidden="true">
      <circle cx="42" cy="42" r="30" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="2 4" />
      <path
        d="M55 15a28 28 0 1 0 14 39A31 31 0 0 1 55 15Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M60 19l1.8 4.4L66.2 25l-4.4 1.6L60 31l-1.8-4.4L53.8 25l4.4-1.6L60 19Z"
        fill="currentColor"
      />
      <circle cx="30" cy="60" r="2" fill="currentColor" />
      <circle cx="20" cy="31" r="1.6" fill="currentColor" />
      <circle cx="47" cy="42" r="1.4" fill="currentColor" />
    </svg>
  );
}

function StarGlyph() {
  return (
    <svg className="card-glyph" width="74" height="74" viewBox="0 0 84 84" fill="none" aria-hidden="true">
      <circle cx="42" cy="42" r="28" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1" />
      <path
        d="M42 9l6 23.5L72 28l-17.5 15.5L60 67 42 54.5 24 67l5.5-23.5L12 28l24 4.5L42 9Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M42 22v40M22 42h40" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.1" />
      <circle cx="42" cy="42" r="4" fill="currentColor" />
    </svg>
  );
}

function renderGlyph(id: HeroCardData["id"]) {
  if (id === "sun") return <SunGlyph />;
  if (id === "moon") return <MoonGlyph />;
  return <StarGlyph />;
}

export default function HeroTarotFan() {
  const [flippedId, setFlippedId] = useState<HeroCardData["id"] | null>(null);

  function toggleCard(id: HeroCardData["id"]) {
    setFlippedId((prev) => (prev === id ? null : id));
  }

  return (
    <div className="card-fan-wrap">
      <div className="card-fan" role="group" aria-label="Interactive Major Arcana tarot cards">
        {HERO_CARDS.map((card) => {
          const isFlipped = flippedId === card.id;
          return (
            <div key={card.id} className={`tarot-slot ${card.id}`} data-flipped={isFlipped}>
              <button
                type="button"
                className="tarot-card-btn"
                aria-pressed={isFlipped}
                aria-label={`${card.name} (${card.numeral}) — ${isFlipped ? "show artwork" : "flip card for reflection"}`}
                onClick={() => toggleCard(card.id)}
              >
                <span className="tarot-card-3d">
                  <span className={`tarot-card-face front ${card.id}`}>
                    <span className="tarot-card-inner">
                      <span className="card-name">{card.numeral}</span>
                      {renderGlyph(card.id)}
                      <span className="card-name">{card.name}</span>
                    </span>
                  </span>
                  <span className="tarot-card-face back">
                    <span className="tarot-card-inner back-inner">
                      <span className="card-back-theme">{card.theme}</span>
                      <span className="card-back-title">{card.name}</span>
                      <span className="card-back-copy">{card.message}</span>
                      <span className="card-back-tap">✦ Tap to return</span>
                    </span>
                  </span>
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <p className="card-fan-hint">
        {flippedId ? "✦ Tap again to return, or choose another card" : "✦ Tap any card to turn it over"}
      </p>
    </div>
  );
}
