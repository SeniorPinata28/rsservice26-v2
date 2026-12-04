'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useRef} from 'react';
import {branches} from '../lib/branch-contacts';

const routes = [
  {href: '/services', label: 'Услуги и цены'},
  {href: '/availability', label: 'Запчасти'},
  {href: '/contact', label: 'Контакты'},
];

function isCurrentRoute(pathname, href) {
  if (href === '/availability') {
    return pathname === href || pathname === '/cart' || pathname === '/parts' || pathname?.startsWith('/parts/');
  }
  return pathname === href || pathname?.startsWith(href + '/');
}

function Dialog({dialogRef, title, id, children}) {
  return <dialog
    ref={dialogRef}
    className="rsNavDialog"
    aria-labelledby={id}
    onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close();
    }}
  >
    <div className="rsNavDialogBody">
      <div className="rsNavDialogHeading">
        <h2 id={id}>{title}</h2>
        <form method="dialog">
          <button type="submit" className="rsChromeIcon" aria-label="Закрыть">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </form>
      </div>
      {children}
    </div>
  </dialog>;
}

export default function Header() {
  const pathname = usePathname();
  const menu = useRef(null);
  const contacts = useRef(null);

  function current(href) {
    return isCurrentRoute(pathname, href) ? 'page' : undefined;
  }

  return <header className="rsChromeHeader">
    <div className="rsChromeBar">
      <Link className="rsChromeBrand" href="/">
        <img src="/brand/rs-chrome-logo.webp" alt="RS Service 26, главная" width="1100" height="204"/>
      </Link>

      <nav className="rsChromeNav" aria-label="Основная навигация">
        {routes.map(({href, label}) => <Link key={href} href={href} aria-current={current(href)}>{label}</Link>)}
      </nav>

      <div className="rsChromeActions">
        <button type="button" className="rsChromeIcon rsChromeBranches" aria-label="Связаться с филиалом"
          aria-haspopup="dialog" onClick={() => contacts.current?.showModal()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.1 3.5 9.5 8 7.8 9.7c1.2 2.5 3.1 4.4 5.6 5.6l1.7-1.7 4.5 2.4v2.7c0 1-.8 1.8-1.8 1.8C9.9 20.5 3.5 14.1 3.5 6.2c0-1 .8-1.8 1.8-1.8h1.8Z"/></svg>
          <span>Филиалы</span>
        </button>
        <Link className="rsChromeIcon rsChromeAccount" href="/cabinet" aria-label="Личный кабинет" aria-current={current('/cabinet')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c.7-4.1 3.1-6.2 7.5-6.2s6.8 2.1 7.5 6.2"/></svg>
        </Link>
        <Link className="rsChromeBooking" href="/booking" aria-current={current('/booking')}>Записаться</Link>
        <button type="button" className="rsChromeIcon rsChromeMenu" aria-label="Открыть меню"
          aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
      </div>
    </div>

    <Dialog dialogRef={menu} title="Меню" id="rs-menu-title">
      <nav className="rsChromeMobileNav" aria-label="Навигация сайта">
        {[{href: '/booking', label: 'Записаться на сервис'}, ...routes, {href: '/cabinet', label: 'Личный кабинет'}].map(({href, label}) => <Link key={href}
          href={href} aria-current={current(href)} onClick={() => menu.current?.close()}>
          {label}<span aria-hidden="true">↗</span>
        </Link>)}
      </nav>
    </Dialog>

    <Dialog dialogRef={contacts} title="Связаться с филиалом" id="rs-branches-title">
      <div className="rsChromeBranchGrid">
        {branches.map(({city, address, number, digits}) => <section className="rsChromeBranch" key={city}>
          <h3>{city}</h3>
          <p>{address}</p>
          <div className="rsChromeBranchLinks">
            <a className="rsChromeBooking" href={`tel:+${digits}`} aria-label={`Позвонить: ${city}, ${number}`}>Позвонить · {number}</a>
            <a href={`https://t.me/+${digits}`} target="_blank" rel="noopener noreferrer" aria-label={`Telegram: ${city}`}>Telegram</a>
            <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp: ${city}`}>WhatsApp</a>
          </div>
        </section>)}
      </div>
    </Dialog>
  </header>;
}
