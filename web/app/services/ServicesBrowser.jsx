'use client';

import {useState} from 'react';
import Link from 'next/link';
import {services} from '../../data';

const groups=[...new Set(services.map(service=>service.group))];

export default function ServicesBrowser(){
  const [group,setGroup]=useState('');
  const visible=group?groups.filter(item=>item===group):groups;
  return <>
    <div className="rs-segmented rs-services-filter" role="group" aria-label="Категории услуг">
      <button type="button" aria-pressed={!group} onClick={()=>setGroup('')}>Все услуги</button>
      {groups.map(item=><button type="button" key={item} aria-pressed={group===item} onClick={()=>setGroup(item)}>{item}</button>)}
    </div>
    {visible.map(item=><section className="section rs-service-group" key={item}>
      <h2>{item}</h2>
      <div className="rs-price-grid">
        {services.map((service,index)=>service.group===item&&<article className="card rs-price-card" key={service.name} id={'service-'+index}>
          <h3>{service.name}</h3><p className="muted">{service.description}</p>
          <div className="rs-price-details"><strong>{service.price}</strong><span>Срок: {service.time}</span></div>
          <Link className="btn primary" href={'/booking?service='+encodeURIComponent(service.name)}>Записаться на услугу</Link>
        </article>)}
      </div>
    </section>)}
  </>;
}
