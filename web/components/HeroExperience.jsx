'use client';

import Image from 'next/image';
import Link from 'next/link';
import {useState} from 'react';

const views = [
  {
    label: 'Автосервис',
    heading: <>Автосервис<br/>для разных марок</>,
    text: 'Диагностика, ремонт, ТО и запчасти.',
    image: 'multibrand-hero',
    booking: '/booking',
  },
  {
    label: 'Диагностика',
    heading: 'Диагностика',
    text: 'Проверим ошибки, электронику и системы автомобиля.',
    image: 'service-diagnostics',
    booking: '/booking?service='+encodeURIComponent('Компьютерная диагностика'),
  },
  {
    label: 'Ремонт',
    heading: 'Ремонт',
    text: 'Двигатель, подвеска, тормоза и автоэлектрика.',
    image: 'service-engine',
    booking: '/booking',
  },
  {
    label: 'ТО',
    heading: 'Техническое обслуживание',
    text: 'Заменим масло, фильтры и технические жидкости.',
    image: 'service-maintenance',
    booking: '/booking?service='+encodeURIComponent('Плановое техническое обслуживание'),
  },
];

export default function HeroExperience() {
  const [active,setActive]=useState(0);
  const view=views[active];

  return <section className={'rs-hero rs-hero-experience'+(active?' rs-hero-detail':'')} aria-labelledby="rs-hero-title">
    <div className="rs-hero-image" key={view.image} aria-hidden="true">
      <Image src={'/brand/'+view.image+'.webp'} alt="" fill priority={active===0} sizes="100vw"/>
    </div>
    <div className="rs-shell rs-hero-copy">
      <p className="rs-hero-locations">Ставрополь <span aria-hidden="true">·</span> Пятигорск</p>
      <div className="rs-hero-description" aria-live="polite">
        <h1 id="rs-hero-title">{view.heading}</h1>
        <p>{view.text}</p>
      </div>
      <div className="rs-actions">
        <Link className="btn primary" href={view.booking}>Записаться</Link>
        <Link className="btn rs-secondary" href="/services">Цены</Link>
      </div>
    </div>
    <div className="rs-shell rs-hero-selection">
      <div className="rs-scene-grid" role="group" aria-label="Выберите направление">
        {views.map(({image,label},index)=><button key={image} type="button" aria-pressed={index===active} onClick={()=>setActive(index)}>
          <Image src={'/brand/'+image+'.webp'} alt="" fill sizes="(max-width: 600px) 25vw, 180px"/>
          <span>{label}</span>
        </button>)}
      </div>
    </div>
  </section>;
}
