import ContactPhone from '../components/ContactPhone';
import Footer from '../components/Footer';
import HeroExperience from '../components/HeroExperience';
import Header from '../components/Header';
import PartsQuickSearch from '../components/PartsQuickSearch';
import {branches, contactHours} from '../lib/branch-contacts';
import Link from 'next/link';
import Image from 'next/image';
import {services, parts} from '../data';

const pyatigorsk=branches.find(branch=>branch.city==='Пятигорск');

const featured = [
  [0, 'diagnostics'], [3, 'maintenance'], [6, 'engine'],
  [10, 'suspension'], [12, 'brakes'], [13, 'electrics'],
];

export default function Home() {
  return <><Header/><main className="rs-home">
    <HeroExperience/>
    <div className="rs-shell">
      <PartsQuickSearch/>
      <section className="rs-branches" aria-label="Адреса и телефоны">
        {branches.map(({city, address, digits, number})=><article className="rs-branch" key={city}>
          <div><h2>{city}</h2><p>{address}</p><span>{contactHours}</span></div>
          <div className="rs-branch-actions">
            <ContactPhone className="rs-branch-phone" phone={digits} city={city} number={number}/>
            <Link href={'/contact#'+digits}>Контакты</Link>
          </div>
        </article>)}
      </section>
      <section className="rs-manager" aria-labelledby="home-manager">
        <div className="rs-manager-image">
          <Image src="/api/brand/manager" unoptimized alt="Менеджер RS Service 26"
            width={520} height={520} sizes="(max-width: 620px) 42vw, 226px"/>
        </div>
        <div className="rs-manager-copy">
          <p className="rs-manager-city">Пятигорск</p>
          <h2 id="home-manager">Менеджер RS Service 26</h2>
          <ContactPhone className="btn rs-secondary" phone={pyatigorsk.digits}
            number={pyatigorsk.number} city={pyatigorsk.city}>Связаться</ContactPhone>
        </div>
      </section>
      <section className="rs-home-section" aria-labelledby="home-services">
        <div className="rs-section-heading"><div><h2 id="home-services">Услуги автосервиса</h2></div><Link className="btn rs-secondary" href="/services">Все услуги</Link></div>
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
        <div className="rs-section-heading"><div><h2 id="home-parts">Популярные запчасти</h2></div><Link className="btn rs-secondary" href="/parts">Весь каталог</Link></div>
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
        <div><h2>Нужна помощь?</h2><p>Напишите менеджеру или подберите деталь по VIN.</p></div>
        <div className="rs-actions"><Link className="btn primary" href="/contact">Связаться</Link><Link className="btn rs-secondary" href="/availability?mode=vin">Подбор по VIN</Link></div>
      </section>
    </div>
  </main><Footer/></>;
}
