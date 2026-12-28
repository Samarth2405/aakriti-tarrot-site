"use client";

import { useState } from "react";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How does a video-call reading work?",
    answer:
      "You book a slot here, confirm with Aakriti on Instagram DM, and she sends you a WhatsApp, Google Meet, or Zoom link. At your time, you join the call and she reads for you live — you can ask follow-ups as you go.",
  },
  {
    question: "What should I prepare?",
    answer:
      "Your name, your question(s), and — for numerology — your full name and date of birth. The more honest the question, the more useful the reading. Vague questions get vague cards.",
  },
  {
    question: "How do I pay?",
    answer:
      "After booking, send Aakriti your booking reference on Instagram DM and she'll confirm payment details there. Nothing is charged on this website.",
  },
  {
    question: "Can I reschedule?",
    answer:
      "Life happens. Message Aakriti on Instagram as early as you can and she'll move your slot where possible.",
  },
  {
    question: "Is what I share private?",
    answer:
      "Yes. Your name, contact, date of birth, and question are only used to run your reading. Nothing is shared or posted.",
  },
  {
    question: "Will the cards tell me exactly what will happen?",
    answer:
      "No — and be wary of anyone who promises that. Tarot here is for guidance, reflection, and entertainment. It can clarify your options; the decision, and the future, stay yours.",
  },
];

export default function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="faq-list">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIndex === idx;
        const triggerId = `faq-trigger-${idx}`;
        const panelId = `faq-panel-${idx}`;
        return (
          <div className="faq-item" key={item.question} data-open={isOpen}>
            <h3>
              <button
                type="button"
                id={triggerId}
                className="faq-trigger"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
              >
                <span className="faq-question">{item.question}</span>
                <span className="faq-icon" aria-hidden="true">
                  +
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={triggerId}
              className="faq-panel"
            >
              <div className="faq-panel-inner">
                <p className="faq-answer">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
