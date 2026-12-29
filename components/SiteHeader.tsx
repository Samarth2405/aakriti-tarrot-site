"use client";

import { useEffect, useState } from "react";
import { SITE } from "@/lib/config";

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Tarot by Aakriti — home">
          <span className="brand-mark" aria-hidden="true">
            ☾
          </span>
          <span className="brand-text">
            <span className="brand-name">Tarot by Aakriti</span>
            <span className="brand-sub">Guidance · Reflection · Energy</span>
          </span>
        </a>

        <nav className="header-nav" aria-label="Main">
          <a href="#readings">Readings</a>
          <a href="#testimonials">Kind words</a>
          <a href="#faq">FAQ</a>
          <a href="/chat">My chat</a>
          <a href={SITE.instagramUrl} target="_blank" rel="noreferrer">
            Instagram
          </a>
          <a className="btn btn-small" href="#book">
            Book a slot
          </a>
        </nav>

        <div className="mobile-header-actions">
          <a className="btn btn-small" href="#book">
            Book
          </a>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              {menuOpen ? (
                <path
                  d="M6 6l12 12M18 6L6 18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M4 7h16M4 12h16M4 17h12"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          className="mobile-drawer-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeMenu();
          }}
        >
          <nav
            id="mobile-nav-drawer"
            className="mobile-drawer"
            aria-label="Mobile navigation"
          >
            <div className="mobile-drawer-head">
              <span className="brand-name">Tarot by Aakriti</span>
              <button
                type="button"
                className="menu-toggle"
                aria-label="Close navigation menu"
                onClick={closeMenu}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            <div className="mobile-drawer-links">
              <a href="#readings" onClick={closeMenu}>
                <span>Readings &amp; prices</span>
                <span className="glyph" aria-hidden="true">✦</span>
              </a>
              <a href="#how" onClick={closeMenu}>
                <span>How it works</span>
                <span className="glyph" aria-hidden="true">✦</span>
              </a>
              <a href="#testimonials" onClick={closeMenu}>
                <span>Client kind words</span>
                <span className="glyph" aria-hidden="true">✦</span>
              </a>
              <a href="#about" onClick={closeMenu}>
                <span>About Aakriti</span>
                <span className="glyph" aria-hidden="true">✦</span>
              </a>
              <a href="#faq" onClick={closeMenu}>
                <span>Before you book (FAQ)</span>
                <span className="glyph" aria-hidden="true">✦</span>
              </a>
              <a href="/chat" onClick={closeMenu}>
                <span>My reading chat</span>
                <span className="glyph" aria-hidden="true">☾</span>
              </a>
              <a href="/admin" onClick={closeMenu}>
                <span>Reader bookings</span>
                <span className="glyph" aria-hidden="true">☾</span>
              </a>
            </div>

            <div className="mobile-drawer-foot">
              <a className="btn" href="#book" onClick={closeMenu}>
                Book a live chat reading
              </a>
              <a
                className="btn btn-ghost"
                href={SITE.instagramDmUrl}
                target="_blank"
                rel="noreferrer"
                onClick={closeMenu}
              >
                DM {SITE.instagramHandle}
              </a>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
