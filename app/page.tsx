"use client";

import { useState } from "react";
import { READINGS, SITE, TESTIMONIALS } from "@/lib/config";
import CelestialBackdrop from "@/components/CelestialBackdrop";
import CelestialDivider from "@/components/CelestialDivider";
import SiteHeader from "@/components/SiteHeader";
import HeroTarotFan from "@/components/HeroTarotFan";
import BookingForm from "@/components/BookingForm";
import FaqAccordion from "@/components/FaqAccordion";
import MobileBookBar from "@/components/MobileBookBar";

export default function Home() {
  const [selectedReadingId, setSelectedReadingId] = useState("yes-no");

  function bookReading(id: string) {
    setSelectedReadingId(id);
    document.getElementById("book")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <>
      <CelestialBackdrop />

      <div className="wrap">
        <SiteHeader />

        <main id="top">
          {/* ── Hero ─────────────────────────────────────────── */}
          <div className="hero">
            <div>
              <p className="eyebrow">Intuitive tarot · Live chat</p>
              <h1>
                The cards won&apos;t decide for you. <em>They&apos;ll help you see.</em>
              </h1>
              <p className="lede">
                I&apos;m Aakriti. Bring me the question you keep turning over at 2 a.m. — love,
                career, a decision that won&apos;t settle — and we&apos;ll sit with it together over
                one-on-one chat, one honest card at a time.
              </p>
              <div id="hero-ctas" className="hero-ctas">
                <a className="btn btn-full-sm" href="#book">
                  Book a live chat reading
                </a>
                <a className="btn btn-ghost btn-full-sm" href="#readings">
                  See readings &amp; prices
                </a>
              </div>
              <p className="hero-note">Yes/no guidance from ₹21 · Private chat or Instagram DM</p>
            </div>

            <HeroTarotFan />
          </div>

          <CelestialDivider />

          {/* ── Readings ─────────────────────────────────────── */}
          <section id="readings">
            <div className="section-head">
              <p className="eyebrow">The menu</p>
              <h2>Choose how deep you&apos;d like to go</h2>
              <p>
                Every reading happens live over one-on-one chat — inside your private reading room
                here or on Instagram DM, whichever feels easiest. Prices are exactly what you pay;
                no surprises later.
              </p>
            </div>
            <div className="readings-list">
              {READINGS.map((r) => (
                <article
                  className="reading-row"
                  key={r.id}
                  data-selected={selectedReadingId === r.id}
                >
                  <div>
                    <h3>
                      <span>{r.name}</span>
                      {r.tag && <span className="reading-tag">{r.tag}</span>}
                    </h3>
                    <p className="reading-blurb">{r.blurb}</p>
                    <ul className="reading-includes">
                      {r.includes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="reading-side">
                    <span className="reading-price">₹{r.priceInr}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => bookReading(r.id)}
                    >
                      Book this reading
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <CelestialDivider />

          {/* ── How it works ─────────────────────────────────── */}
          <section id="how">
            <div className="section-head">
              <p className="eyebrow">How it works</p>
              <h2>From question to clarity, in four small steps</h2>
            </div>
            <div className="steps">
              <div className="step">
                <div className="step-num">i.</div>
                <h3>Pick your reading</h3>
                <p>
                  A single yes/no, a bundle of questions, love, or the numbers you were born with.
                </p>
              </div>
              <div className="step">
                <div className="step-num">ii.</div>
                <h3>Choose a slot</h3>
                <p>
                  Pick a day and time that suits you. Slots are limited each day and held the moment
                  you book.
                </p>
              </div>
              <div className="step">
                <div className="step-num">iii.</div>
                <h3>Confirm on Instagram DM</h3>
                <p>
                  One tap copies your reference and opens Aakriti&apos;s Instagram DM to confirm and
                  arrange payment.
                </p>
              </div>
              <div className="step">
                <div className="step-num">iv.</div>
                <h3>Meet on live chat</h3>
                <p>
                  Chat right inside your private reading room here or on Instagram DM — no phone
                  numbers needed.
                </p>
              </div>
            </div>
          </section>

          {/* ── Booking ──────────────────────────────────────── */}
          <section id="book" aria-label="Book a slot">
            <div className="section-head">
              <p className="eyebrow">Book a slot</p>
              <h2>Reserve your chat reading</h2>
              <p>
                All times are IST. Your slot is held as soon as you book — then open your private
                chat room or confirm on Instagram DM.
              </p>
            </div>
            <div className="booking-shell">
              <div className="booking-inner">
                <BookingForm
                  selectedReadingId={selectedReadingId}
                  onSelectReading={setSelectedReadingId}
                />
              </div>
            </div>
          </section>

          <CelestialDivider />

          {/* ── About ────────────────────────────────────────── */}
          <section id="about" className="about">
            <div className="about-quote-card">
              <p className="eyebrow" style={{ marginBottom: 12 }}>
                Her philosophy
              </p>
              <p className="about-quote">
                “Let tarot be the light that helps you see your path more clearly.”
              </p>
            </div>
            <div className="about-copy">
              <p className="eyebrow">About Aakriti</p>
              <p>
                Aakriti reads tarot intuitively — less fortune-telling, more holding up a mirror.
                Her readings are built around guidance, reflection, and energy: what is really going
                on beneath the question you asked, and what your next honest step could be.
              </p>
              <p>
                She reads over live chat so you have space to think, react, and ask follow-ups
                honestly — without sharing phone numbers or scheduling calls. Love and
                relationships are where most people find her, but career, education, and plain old
                “what do I do now?” are just as welcome.
              </p>
              <p>
                Curious before you book? Her Instagram has mini readings, seasonal specials, and kind
                words from clients in her highlights.
              </p>
              <a
                className="btn btn-ghost btn-full-sm"
                href={SITE.instagramUrl}
                target="_blank"
                rel="noreferrer"
              >
                {SITE.instagramHandle} on Instagram
              </a>
            </div>
          </section>

          <CelestialDivider />

          {/* ── Testimonials ─────────────────────────────────── */}
          <section id="testimonials">
            <div className="section-head">
              <p className="eyebrow">Kind words</p>
              <h2>Words from clients who sat with the cards</h2>
            </div>
            <div className="testimonials-grid">
              {TESTIMONIALS.map((item) => (
                <blockquote className="testimonial-card" key={item.id}>
                  <div>
                    <div className="testimonial-mark" aria-hidden="true">
                      “
                    </div>
                    <p className="testimonial-quote">{item.quote}</p>
                  </div>
                  <footer className="testimonial-meta">✦ {item.tag}</footer>
                </blockquote>
              ))}
            </div>
          </section>

          <CelestialDivider />

          {/* ── FAQ ──────────────────────────────────────────── */}
          <section id="faq">
            <div className="section-head">
              <p className="eyebrow">Questions</p>
              <h2>Before you book</h2>
            </div>
            <FaqAccordion />
          </section>
        </main>

        <footer className="site-footer">
          <div className="footer-grid">
            <div>
              <span className="brand-name">Tarot by Aakriti</span>
              <p style={{ color: "var(--muted)", marginTop: 6 }}>
                Intuitive tarot readings on live chat · India
              </p>
            </div>
            <nav className="footer-links" aria-label="Footer">
              <a href="#readings">Readings</a>
              <a href="#testimonials">Kind words</a>
              <a href="#book">Book</a>
              <a href="/chat">My chat</a>
              <a href={SITE.instagramUrl} target="_blank" rel="noreferrer">
                Instagram
              </a>
              <a href="/admin">Bookings</a>
            </nav>
          </div>
          <p className="disclaimer">
            Tarot and numerology readings are offered for guidance, reflection, and entertainment.
            They are not guaranteed predictions and are not a substitute for your own judgement, or
            for medical, legal, or financial advice. Take what resonates; leave the rest with the
            cards.
          </p>
        </footer>
      </div>

      <MobileBookBar selectedReadingId={selectedReadingId} />
    </>
  );
}
