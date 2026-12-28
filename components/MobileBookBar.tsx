"use client";

import { useEffect, useState } from "react";
import { getReading } from "@/lib/config";

export default function MobileBookBar({ selectedReadingId }: { selectedReadingId: string }) {
  const [heroVisible, setHeroVisible] = useState(true);
  const [bookVisible, setBookVisible] = useState(false);

  const reading = getReading(selectedReadingId);

  useEffect(() => {
    const heroEl = document.getElementById("hero-ctas");
    const bookEl = document.getElementById("book");

    if (typeof IntersectionObserver === "undefined" || !heroEl || !bookEl) {
      return;
    }

    const heroObserver = new IntersectionObserver(
      (entries) => {
        setHeroVisible(entries[0]?.isIntersecting ?? false);
      },
      { threshold: 0.1 }
    );

    const bookObserver = new IntersectionObserver(
      (entries) => {
        setBookVisible(entries[0]?.isIntersecting ?? false);
      },
      { threshold: 0.08 }
    );

    heroObserver.observe(heroEl);
    bookObserver.observe(bookEl);

    return () => {
      heroObserver.disconnect();
      bookObserver.disconnect();
    };
  }, []);

  const visible = !heroVisible && !bookVisible;

  return (
    <div className="mobile-book-bar" data-visible={visible} aria-hidden={!visible}>
      <div className="mobile-bar-meta">
        <span className="mobile-bar-label">Selected reading</span>
        <span className="mobile-bar-title">
          {reading ? `${reading.name} · ₹${reading.priceInr}` : "Yes/no from ₹21"}
        </span>
      </div>
      <a className="btn btn-small" href="#book" tabIndex={visible ? 0 : -1}>
        Book a slot ☾
      </a>
    </div>
  );
}
