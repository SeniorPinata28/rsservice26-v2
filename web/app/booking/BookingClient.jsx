'use client';

import {useState} from 'react';
import {branches} from '../../lib/branch-contacts';

export default function BookingClient({initialService,initialCity}){
 const [status,setStatus]=useState('idle');
 const [error,setError]=useState('');

 async function submit(event){
  event.preventDefault();
  if(status==='sending')return;
  setStatus('sending');
  setError('');
  const {name,phone,city,car,service,date,comment}=Object.fromEntries(new FormData(event.currentTarget));
  const text=`Запись на сервис:\nФилиал: ${city}\nУслуга: ${service}\nАвтомобиль: ${car}\nЖелаемая дата: ${date||'уточнить'}\nКомментарий: ${comment||'нет'}`;
  try{
   const response=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    type:'service_booking',source:'booking',name,phone,city,car,text,preferred_date:date,comment,
   })});
   const data=await response.json();
   if(!response.ok||!data.saved)throw new Error(data.error||'Не удалось отправить заявку');
   setStatus('sent');
  }catch(failure){
   setStatus('idle');
   setError(failure.message);
  }
 }

 return <>
  <section className="hero contactHero rs-interior-hero">
   <h1>Записаться на ремонт или диагностику</h1>
   <p>Менеджер подтвердит время, стоимость и необходимость запчастей.</p>
  </section>
  <section className="section contactGrid rs-booking-grid">
   <aside className="card">
    <h2>Как проходит запись</h2>
    <p>Уточним симптомы и согласуем работы до визита.</p>
    <a className="btn" href="/availability">Проверить наличие запчасти</a>
   </aside>
   <section className="card">
    {error&&<p className="notice" role="alert">{error}</p>}
    {status==='sent'?<div className="successBox" role="status">
     <h2>Заявка на сервис принята</h2>
     <p>Менеджер свяжется с вами для подтверждения записи.</p>
     <button className="btn primary" onClick={()=>setStatus('idle')}>Создать ещё одну</button>
    </div>:<form className="form contactQuestionForm" onSubmit={submit}>
     <label>Имя<input className="input" name="name" required autoComplete="name"/></label>
     <label>Телефон<input className="input" name="phone" type="tel" required autoComplete="tel"/></label>
     <label><span id="booking-city-label">Филиал</span><select aria-labelledby="booking-city-label" className="input" name="city" required defaultValue={initialCity}>
      <option value="" disabled>Выберите филиал</option>
      {branches.map(({city})=><option key={city}>{city}</option>)}
     </select></label>
     <label>Автомобиль<input className="input" name="car" required placeholder="Марка, модель, год и двигатель"/></label>
     <label>Что нужно сделать?<input className="input" name="service" defaultValue={initialService} required/></label>
     <label>Желаемая дата и время<input className="input" name="date"/></label>
     <label>Комментарий<textarea className="input" name="comment"/></label>
     <button className="btn primary" disabled={status==='sending'}>{status==='sending'?'Отправляем…':'Отправить заявку на сервис'}</button>
    </form>}
   </section>
  </section>
 </>;
}
