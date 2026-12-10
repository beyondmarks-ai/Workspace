"use client";

import { useEffect, useId, useRef, useState } from 'react';

export default function PlanInfo({ label, children, text }) {
  const id = useId();
  const ref = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!ref.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return <span ref={ref} className="plan-info"
    onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(true); }}
    onPointerLeave={event => { if (event.pointerType === 'mouse' && !ref.current?.contains(document.activeElement)) setOpen(false); }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button className="plan-info-button" type="button" aria-label={label} aria-expanded={open} aria-controls={id}
      aria-describedby={open ? id : undefined}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setOpen(true); }}
      onClick={event => setOpen(current => event.nativeEvent.pointerType === 'touch' ? !current : true)}>
      {text && <span>{text}</span>}
      <span className="plan-info-icon" aria-hidden="true">i</span>
    </button>
    <span className="plan-info-detail" id={id} role="tooltip" hidden={!open}>{children}</span>
  </span>;
}
