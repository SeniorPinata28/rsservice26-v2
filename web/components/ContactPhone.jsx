'use client';

import {useId, useRef} from 'react';

export default function ContactPhone({phone, number, city, className, children}) {
  const dialog = useRef(null);
  const titleId = useId();
  const digits = phone.replace(/\D/g, '');
  const tel = `tel:+${digits}`;

  function openChoices(event) {
    if (!dialog.current?.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!dialog.current.open) dialog.current.showModal();
  }

  return <>
    <a className={className} href={tel} onClick={openChoices} aria-haspopup="dialog"
      aria-label={`Способы связи: ${city}, ${number}`}>
      {children ?? number}
    </a>
    <dialog ref={dialog} className="contactPhoneDialog" aria-labelledby={titleId}>
      <form method="dialog" className="contactPhoneHeading">
        <h2 id={titleId}>Как связаться?</h2>
        <button type="submit" className="btn" aria-label="Закрыть">×</button>
      </form>
      <p>{city} · {number}</p>
      <div className="contactPhoneOptions">
        <a className="btn primary" href={tel}>Позвонить</a>
        <a className="btn" href={`https://t.me/+${digits}`} target="_blank" rel="noopener noreferrer">Открыть Telegram</a>
        <a className="btn" href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer">Открыть WhatsApp</a>
      </div>
    </dialog>
  </>;
}
