'use client';

import {useEffect, useState} from 'react';
import {branches, contactHours} from '../../lib/branch-contacts';

function detectType(text) {
  const query = text.toLowerCase();
  if (query.includes('записать на установку')) return 'installation_booking';
  if (query.includes('заказать запчасть')) return 'parts_order';
  if (query.includes('подбор') || query.includes('vin')) return 'parts_selection_request';
  return 'general_callback';
}

export default function ContactClient() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [draft, setDraft] = useState('');
  const [city, setCity] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  useEffect(() => { setDraft(sessionStorage.getItem('orderDraft') || ''); }, []);

  async function submit(event) {
    event.preventDefault();
    if (status === 'sending') return;
    setStatus('sending');
    setError('');
    const text = city ? `Город: ${city}\n${draft}` : draft;
    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({type: detectType(draft), source: 'contact', city, name, phone, car: '', text, request_text: text}),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Не удалось отправить вопрос');
      sessionStorage.removeItem('orderDraft');
      setStatus('sent');
    } catch (failure) {
      setError(failure instanceof SyntaxError ? 'Не удалось отправить вопрос. Попробуйте ещё раз.' : failure.message);
      setStatus('idle');
    }
  }

  return <>
    <section className="hero contactHero rs-interior-hero">
      <h1>Контакты</h1>
    </section>
    <section className="contactBranchGrid" aria-label="Адреса и телефоны">
      {branches.map(({city, address, number, digits}) => <article className="card contactBranch" key={city} id={digits}>
        <h2>{city}</h2>
        <p className="contactBranchAddress">{address}</p>
        <a className="contactBranchNumber" href={`tel:+${digits}`}>{number}</a>
        <p className="muted contactBranchHours">{contactHours}</p>
        <div className="contactBranchActions">
          <a className="btn primary" href={`tel:+${digits}`} aria-label={`Позвонить: ${city}`}>Позвонить</a>
          <a className="btn" href={`https://t.me/+${digits}`} aria-label={`Telegram: ${city}`} target="_blank" rel="noopener noreferrer">Telegram</a>
          <a className="btn" href={`https://wa.me/${digits}`} aria-label={`WhatsApp: ${city}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        </div>
        <a className="btn rs-secondary" href={'/booking?city='+encodeURIComponent(city)}>Записаться</a>
        <a className="contactRoute" href={`https://yandex.ru/maps/?mode=routes&rtext=~${encodeURIComponent(`${city}, ${address}`)}&rtt=auto`} aria-label={`Построить маршрут: ${city}`} target="_blank" rel="noopener noreferrer">Маршрут</a>
      </article>)}
    </section>
    <section className="section contactGrid">
      <div className="card">
        <h2>Вопрос менеджеру</h2>
        {error && <p role="alert" className="notice">{error}</p>}
        {status === 'sent' ? <div className="successBox" role="status">
          <h3>Заявка принята</h3>
          <p>Менеджер свяжется с вами по указанному телефону.</p>
          <button type="button" className="btn" onClick={() => { setStatus('idle'); setDraft(''); }}>Отправить ещё вопрос</button>
        </div> : <form className="form contactQuestionForm" onSubmit={submit}>
          <label>Ваше имя<input className="input" required autoComplete="name" value={name} onChange={event => setName(event.target.value)}/></label>
          <label>Телефон<input className="input" type="tel" required autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)}/></label>
          <label>Город<select className="input" value={city} onChange={event => setCity(event.target.value)}>
            <option value="">Любой город</option>
            {branches.map(branch => <option key={branch.city}>{branch.city}</option>)}
          </select></label>
          <label>Ваш вопрос<textarea className="input" required value={draft} onChange={event => setDraft(event.target.value)}/></label>
          <button className="btn primary" disabled={status === 'sending'}>{status === 'sending' ? 'Отправляем…' : 'Отправить вопрос'}</button>
        </form>}
      </div>
      <aside className="card contactAssistant">
        <h2>Telegram-бот</h2>
        <p className="muted">Адреса, цены и запись в Telegram.</p>
        <div className="contactBranchActions">
          <a className="btn" href="https://t.me/rsservice26_manager_bot?start=faq" target="_blank" rel="noopener noreferrer">Открыть бота</a>
          <a className="btn" href="/booking">Записаться</a>
        </div>
      </aside>
    </section>
  </>;
}
