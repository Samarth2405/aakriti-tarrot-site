"use client";

import { useState } from "react";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How does a live chat reading work?",
    answer:
      "You book a slot here, confirm with Aakriti via Instagram DM, and chat with her one-on-one at your time — right inside your private on-site reading chat room or on Instagram DM. Everything happens over private text chat — no phone numbers needed.",
  },
  {
    question: "What should I prepare?",
    answer:
      "Your name, your Instagram ID, and — if you'd like numerology — your date of birth. You can type your question when booking or share it once your chat opens.",
  },
  {
    question: "How do I pay?",
    answer:
      "After booking, tap 'Copy message & DM on Instagram' to send Aakriti your reference on Instagram DM and she'll confirm payment details there. Nothing is charged on this website.",
  },
  {
    question: "Can I reschedule?",
    answer:
      "Life happens. Message Aakriti on Instagram DM as early as you can and she'll move your slot where possible.",
  },
  {
    question: "Is what I share private?",
    answer:
      "Yes. Your name, Instagram handle, date of birth, question, and private chat messages are only used to run your reading. Nothing is shared or posted.",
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
