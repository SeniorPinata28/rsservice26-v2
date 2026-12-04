import ContactPhone from '../components/ContactPhone';
import Footer from '../components/Footer';
import Header from '../components/Header';
import PartsQuickSearch from '../components/PartsQuickSearch';
import {branches, contactHours} from '../lib/branch-contacts';
import Link from 'next/link';
import Image from 'next/image';
import {services, parts} from '../data';

const featured = [
  [0, 'diagnostics'], [3, 'maintenance'], [6, 'engine'],
  [10, 'suspension'], [12, 'brakes'], [13, 'electrics'],
];

export default function Home() {
  return <><Header/><main className="rs-home">
    <section className="rs-hero" aria-labelledby="rs-hero-title">
      <div className="rs-hero-image" aria-hidden="true">
        <Image src="/brand/multibrand-hero.webp" alt="" fill priority sizes="100vw"/>
      </div>
      <div className="rs-shell rs-hero-copy">
        <p className="rs-hero-locations">Ставрополь <span aria-hidden="true">·</span> Пятигорск</p>
        <h1 id="rs-hero-title">Автосервис<br/>для разных марок</h1>
        <p>Диагностика, ремонт, техническое обслуживание и подбор запчастей.</p>
        <div className="rs-actions">
          <Link className="btn primary" href="/booking">Записаться на сервис</Link>
          <Link className="btn rs-secondary" href="/services">Услуги и цены</Link>
        </div>
      </div>
    </section>
    <div className="rs-shell">
      <PartsQuickSearch/>
      <section className="rs-branches" aria-label="Филиалы и телефоны">
        {branches.map(({city, address, digits, number})=><article className="rs-branch" key={city}>
          <div><h2>{city}</h2><p>{address}</p><span>{contactHours}</span></div>
          <div className="rs-branch-actions">
            <ContactPhone className="rs-branch-phone" phone={digits} city={city} number={number}/>
            <Link href={'/contact#'+digits}>Контакты филиала</Link>
          </div>
        </article>)}
      </section>
      <section className="rs-home-section" aria-labelledby="home-services">
        <div className="rs-section-heading"><div><h2 id="home-services">Услуги автосервиса</h2><p>Выберите работу и запишитесь в удобный филиал.</p></div><Link className="btn rs-secondary" href="/services">Весь прайс</Link></div>
        <div className="rs-service-grid">
          {featured.map(([index, image])=>{
            const service=services[index];
            return <Link className="rs-service-card" href={'/services#service-'+index} key={service.name}>
              <div className="rs-service-media"><Image src={'/brand/service-'+image+'.webp'} alt="" width={512} height={384} sizes="(max-width: 600px) 50vw, (max-width: 900px) 45vw, 380px"/></div>
              <div className="rs-service-body"><h3>{service.name}</h3><p>{service.description}</p><strong>{service.price}</strong></div>
            </Link>;
          })}
        </div>
      </section>
      <section className="rs-home-section" aria-labelledby="home-parts">
        <div className="rs-section-heading"><div><h2 id="home-parts">Популярные запчасти</h2><p>Менеджер подтвердит цену и наличие перед заказом.</p></div><Link className="btn rs-secondary" href="/parts">Весь каталог</Link></div>
        <div className="rs-parts-grid">
          {parts.slice(0,3).map(part=><article className="rs-part-card" key={part.sku}>
            <Image src={part.image} width={360} height={220} sizes="(max-width: 600px) 85vw, 360px" alt=""/>
            <div><p className="rs-part-sku">{part.sku}</p><h3>{part.name}</h3><p>{part.compatibility}</p>
              <Link className="btn rs-secondary" href={'/availability?q='+encodeURIComponent(part.sku)}>Проверить наличие</Link>
            </div>
          </article>)}
        </div>
      </section>
      <section className="rs-home-support">
        <div><h2>Нужна помощь с выбором?</h2><p>Опишите задачу менеджеру или оставьте VIN для подбора детали.</p></div>
        <div className="rs-actions"><Link className="btn primary" href="/contact">Связаться</Link><Link className="btn rs-secondary" href="/availability?mode=vin">Подбор по VIN</Link></div>
      </section>
    </div>
  </main><Footer/></>;
}
