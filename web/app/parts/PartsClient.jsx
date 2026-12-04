'use client'
import Link from 'next/link'
import Image from 'next/image'
import {useMemo,useState} from 'react'
import {parts} from '../../data'

const categories=[...new Set(parts.map(part=>part.category))];

export default function PartsClient(){
 const [q,setQ]=useState('');
 const [category,setCategory]=useState('');
 const [hasSelection,setHasSelection]=useState(false);
 const [msg,setMsg]=useState('');
 const [selected,setSelected]=useState(null);
 const [form,setForm]=useState({name:'',phone:'',car:'',vin:'',comment:''});
 const list=useMemo(()=>{const s=q.toLowerCase().trim();return parts.filter(part=>(!category||part.category===category)&&(!s||[part.name,part.sku,part.compatibility,part.category].join(' ').toLowerCase().includes(s)))},[q,category]);
 function add(p){const cart=JSON.parse(localStorage.getItem('cart')||'[]');const item=cart.find(x=>x.sku===p.sku);if(item)item.qty+=1;else cart.push({sku:p.sku,qty:1});localStorage.setItem('cart',JSON.stringify(cart));setHasSelection(true);setMsg(`${p.name} добавлен в подбор. Подбор хранится только как черновик на этом устройстве.`)}
 function openRequest(p,mode='part'){
  setSelected({p,mode});
  setMsg(mode==='install'?'Заполните форму записи на установку.':'Заполните форму заказа запчасти.');
  setTimeout(()=>document.getElementById('parts-request-form')?.scrollIntoView({behavior:'smooth',block:'start'}),50);
 }
 async function submit(e){
  e.preventDefault();
  if(!selected)return;
  setMsg('Отправляем заявку...');
  const {p,mode}=selected;
  const type=mode==='install'?'installation_booking':'parts_order';
  const text=`${mode==='install'?'Записаться на установку':'Заказать запчасть'}:\n${p.name}\nАртикул: ${p.sku}\nЦена клиенту: ${p.price}\nСовместимость: ${p.compatibility}\nКомментарий: ${form.comment||'нет'}`;
  try{
   const r=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type,source:'parts_catalog',name:form.name,phone:form.phone,car:form.car,vin:form.vin,text,request_text:text,client_price:p.price,stock:p.stock,raw_part:p,comment:form.comment})});
   const data=await r.json().catch(()=>({ok:false,error:'Ошибка ответа сервера'}));
   if(data.ok){setMsg('Заявка принята. Менеджер свяжется с вами.');setSelected(null);setForm({name:'',phone:'',car:'',vin:'',comment:''});return}
   setMsg(data.error||'Не удалось отправить заявку');
  }catch(err){setMsg('Не удалось отправить заявку')}
 }
 return <><section className="hero rs-interior-hero"><h1>Каталог запчастей</h1><p>Каталог помогает быстро выбрать позицию. Актуальное наличие и цену лучше проверить по артикулу.</p></section><div className="sectionHead section"><div><h2>Каталог запчастей</h2><p className="muted">Поиск по названию, артикулу, категории или совместимости.</p></div><input className="input" style={{maxWidth:360}} value={q} onChange={e=>setQ(e.target.value)} placeholder="Поиск запчасти" aria-label="Поиск по каталогу"/></div><div className="rs-segmented rs-services-filter" role="group" aria-label="Категории запчастей"><button type="button" aria-pressed={!category} onClick={()=>setCategory('')}>Все категории</button>{categories.map(item=><button type="button" key={item} aria-pressed={category===item} onClick={()=>setCategory(item)}>{item}</button>)}</div><p className="rs-result-count" aria-live="polite">Найдено: {list.length}</p>{msg&&<p className="notice" role="status">{msg}</p>}{hasSelection&&<Link className="btn" href="/cart">Открыть подборку</Link>}{selected&&<section id="parts-request-form" className="section card"><h2>{selected.mode==='install'?'Запись на установку':'Заказ запчасти'}</h2><p className="muted">{selected.p.name} · {selected.p.sku}</p><form className="form" onSubmit={submit}><input className="input" required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Имя"/><input className="input" required value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="Телефон"/><input className="input" value={form.car} onChange={e=>setForm({...form,car:e.target.value})} placeholder="Автомобиль / год / двигатель"/><input className="input" value={form.vin} onChange={e=>setForm({...form,vin:e.target.value})} placeholder="VIN, если есть"/><textarea className="input" value={form.comment} onChange={e=>setForm({...form,comment:e.target.value})} placeholder="Комментарий менеджеру"/><button className="btn primary">{selected.mode==='install'?'Отправить заявку на установку':'Отправить заявку на запчасть'}</button><button type="button" className="btn" onClick={()=>setSelected(null)}>Отмена</button></form></section>}{list.length===0&&<div className="card emptyState"><h2>Запчасти не найдены</h2><p>Уточните название или артикул. Если нужен подбор по автомобилю, отправьте VIN менеджеру.</p><Link className="btn primary" href="/availability?mode=vin">Подобрать по VIN</Link></div>}<div className="grid partsCatalogGrid">{list.map(p=><article className="card catalogPartCard" key={p.sku}><div className="catalogPartVisual"><Image src={p.image} alt={p.name} width={520} height={360} sizes="(max-width: 860px) 100vw, 380px"/></div><span className="badge">{p.category}</span><h2>{p.name}</h2><p className="muted">Артикул: {p.sku}</p><p>{p.compatibility}</p><p className="stock">В наличии: {p.stock} шт.</p><p className="price">{p.price}</p><div className="cardActions"><button className="btn primary" onClick={()=>openRequest(p,'part')}>Заказать запчасть</button><button className="btn" onClick={()=>openRequest(p,'install')}>Записаться на установку</button><button className="btn" onClick={()=>add(p)}>В подбор</button><Link className="btn" href={`/availability?q=${encodeURIComponent(p.sku)}`}>Проверить наличие</Link></div></article>)}</div></>}
