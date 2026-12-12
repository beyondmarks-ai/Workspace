'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { PricingOrnaments } from './PricingBackdrop';
import { answerMarks, privateMarksQuestion } from '../../lib/marks-help.mjs';
import styles from './marks-chat.module.css';

const suggestions = [
  ['Pricing', 'What is Academy pricing?'],
  ['What’s included', 'What will I get with Academy?'],
  ['How credits work', 'How do Academy credits work?'],
  ['Refunds', 'What is the refund policy?'],
];

function MarksIcon() {
  return <Image className={styles.icon} src="/marks-icon.webp" alt="" width={192} height={192} unoptimized />;
}

export default function MarksChat() {
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState([]);
  const [waiting, setWaiting] = useState(false);
  const sending = useRef(false);
  const launcher = useRef(null);
  const closeButton = useRef(null);
  const input = useRef(null);
  const log = useRef(null);
  const nextTurn = useRef(0);

  useEffect(() => {
    if (!open) {
      if (visited) launcher.current?.focus({ preventScroll: true });
      return;
    }
    const target = window.matchMedia('(pointer: coarse)').matches ? closeButton : input;
    target.current?.focus({ preventScroll: true });
  }, [open, visited]);

  useEffect(() => {
    if (open && turns.length && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, turns]);

  function close() {
    setOpen(false);
  }

  async function send(value) {
    const question = value.trim();
    if (!question || sending.current) return;
    const id = ++nextTurn.current;
    let reply = answerMarks(question, turns.at(-1)?.topic);
    setDraft('');
    if (reply.policy) {
      setTurns(current => [...current.slice(-19), { id, question, ...reply }]);
      return;
    }
    sending.current = true;
    setWaiting(true);
    const earlier = turns.slice(-2).map(turn => turn.question).filter(question => !privateMarksQuestion(question));
    setTurns(current => [...current.slice(-19), { id, question, cards: [] }]);
    try {
      const response = await fetch('/api/marks', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, earlier }), signal: AbortSignal.timeout(30000),
      });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.cards) && data.cards.length) reply = data;
      }
    } catch { /* Use the Academy guide when the service is unavailable. */ }
    finally {
      setTurns(current => current.map(turn => turn.id === id ? { ...turn, ...reply } : turn));
      setWaiting(false);
      sending.current = false;
    }
  }

  return <div className={styles.dock} onKeyDown={event => {
    if (open && event.key === 'Escape') { event.stopPropagation(); close(); }
  }}>
    <section id="marks-panel" className={styles.panel} data-open={open}
      role="dialog" aria-labelledby="marks-title" aria-hidden={!open} inert={open ? undefined : ''}>
      <header className={styles.header}>
        <PricingOrnaments />
        <MarksIcon />
        <div><h2 id="marks-title">Marks</h2><p>Academy help</p></div>
        <button ref={closeButton} className={styles.close} type="button" onClick={close} aria-label="Close Marks chat">
          <span aria-hidden="true">×</span>
        </button>
      </header>
      <div className={styles.transcript} ref={log} role="log" tabIndex={0} aria-live="polite" aria-relevant="additions" aria-label="Conversation">
        <div className={styles.answer}>
          <p>Hi, I’m Marks. What would you like to know about Beyond Marks Academy?</p>
        </div>
        {turns.map(turn => <div key={turn.id} className={styles.turn}>
          <p className={styles.question}>{turn.question}</p>
          <div className={styles.answer}>
            {!turn.cards.length && <p>Checking Academy sources?</p>}
            {turn.cards.map((card, index) => <div key={index} className={styles.card}>
              {card.title && <h3>{card.title}</h3>}
              <p>{card.text}</p>
              {card.items && <ul>{card.items.map(item => <li key={item}>{item}</li>)}</ul>}
              <div className={styles.sources}>
                {(card.links ?? (card.link ? [card.link] : [])).map(([label, href]) =>
                  <Link key={href} href={href} onClick={close}>{label} <span aria-hidden="true">?</span></Link>)}
              </div>
            </div>)}
          </div>
        </div>)}
      </div>
      {!turns.length && <div className={styles.suggestions} aria-label="Suggested questions">
        {suggestions.map(([label, question]) => <button type="button" key={label}
          onClick={() => { send(question); input.current?.focus(); }}>{label}</button>)}
      </div>}
      <form className={styles.composer} onSubmit={event => { event.preventDefault(); send(draft); }}>
        <label className={styles.label} htmlFor="marks-question">Ask Marks</label>
        <div className={styles.inputRow}>
          <input id="marks-question" ref={input} value={draft} onChange={event => setDraft(event.target.value)}
            maxLength={500} placeholder="Ask a question…" autoComplete="off" />
          <button type="submit" disabled={waiting || !draft.trim()} aria-label="Send question"><span aria-hidden="true">↑</span></button>
        </div>
      </form>
    </section>
    <button ref={launcher} type="button" className={styles.launcher}
      aria-label="Open Marks chat" aria-expanded={open} aria-controls="marks-panel"
      onClick={() => { setVisited(true); setOpen(true); }}>
      {!visited && <span className={styles.invitation} aria-hidden="true">Ask Marks</span>}
      <MarksIcon />
      {!visited && <span className={styles.dot} aria-hidden="true" />}
    </button>
  </div>;
}
