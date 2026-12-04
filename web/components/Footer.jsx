import Link from 'next/link';
import ContactPhone from './ContactPhone';
import {branches, contactHours} from '../lib/branch-contacts';

export default function Footer() {
  return <footer className="rsChromeFooter">
    <div className="rsChromeFooterGrid">
      <div className="rsChromeFooterIntro">
        <Link className="rsChromeBrand" href="/">
          <img src="/brand/rs-chrome-logo.webp" alt="RS Service 26, главная" width="1100" height="204"/>
        </Link>
        <p>Мультибрендовый автосервис и подбор запчастей</p>
      </div>

      <nav aria-label="Навигация в подвале" className="rsChromeFooterNav">
        <Link href="/services">Услуги и цены</Link>
        <Link href="/availability">Запчасти</Link>
        <Link href="/booking">Записаться на сервис</Link>
        <Link href="/contact">Контакты</Link>
      </nav>

      {branches.map(({city, address, number, digits}) => <div className="rsChromeFooterBranch" key={city}>
        <strong>{city}</strong>
        <a href={`https://yandex.ru/maps/?mode=routes&rtext=~${encodeURIComponent(city + ', ' + address)}&rtt=auto`}
          target="_blank" rel="noopener noreferrer" aria-label={`Построить маршрут: ${city}, ${address}`}>
          {address} <span aria-hidden="true">↗</span>
        </a>
        <ContactPhone className="rsChromeFooterPhone" phone={digits} number={number} city={city}/>
      </div>)}
    </div>
    <div className="rsChromeFooterMeta">
      <small>© 2026 RS Service 26</small>
      <small>Часы работы: {contactHours}</small>
    </div>
  </footer>;
}
