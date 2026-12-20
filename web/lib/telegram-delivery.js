import {db,getLead} from './db.js';
import {leadActions,send} from './telegram-transport.js';

function notification(lead,job){
 if(job.event_key.startsWith('followup:'))return `Дополнение к заявке ${lead.public_id||''}\n\n${job.message}`;
 const raw=lead.raw_payload||{};
 return [
  'Новая заявка RSService26 '+(lead.public_id||''),
  raw.city&&'Филиал: '+raw.city,
  'Тип: '+lead.type,
  'Имя: '+(lead.name||'Клиент'),
  'Телефон: '+(lead.phone||'не указан'),
  'Авто: '+(lead.car_text||'не указано'),
  lead.vin&&'VIN: '+lead.vin,
  raw.preferred_date&&'Желаемое время: '+raw.preferred_date,
  raw.client_price&&'Цена клиенту: '+raw.client_price,
  raw.stock&&'Остаток: '+raw.stock,
  raw.delivery&&'Срок доставки: '+raw.delivery,
  lead.request_text,
 ].filter(Boolean).join('\n');
}

export async function getTelegramDelivery(leadId){
 const result=await db('telegram_delivery_queue?lead_id=eq.'+encodeURIComponent(leadId)+'&select=event_key,attempts,next_attempt_at,sent_at,telegram_message_id');
 if(!result.ok)throw new Error('Telegram delivery status unavailable');
 return result.data||[];
}

export async function deliverQueuedTelegram({lead,eventKey,now=false}={}){
 const result=await db('rpc/claim_telegram_delivery',{method:'POST',body:{
  target_lead:lead?.id||null,target_event:eventKey||null,retry_now:now,
 }});
 if(!result.ok)throw new Error('Telegram delivery queue unavailable');
 const jobs=result.data||[];
 return Promise.all(jobs.map(async job=>{
  const target=lead||await getLead(job.lead_id);
  if(!target)return false;
  const chat=process.env.TELEGRAM_CHAT_ID||process.env.MANAGER_CHAT_ID;
  let messageId=null;
  if(chat){
   try{
    const receipt=await send(chat,notification(target,job),leadActions(target.id));
    if(Number.isSafeInteger(receipt?.message_id)&&receipt.message_id>0)messageId=receipt.message_id;
   }
   catch{console.error('Queued Telegram notification failed');}
  }
  const time=new Date();
  const next=new Date(+time+60000*Math.min(60,2**Math.min(job.attempts-1,6)));
  const update=await db('telegram_delivery_queue?lead_id=eq.'+job.lead_id
   +'&event_key=eq.'+encodeURIComponent(job.event_key)+'&locked_at=eq.'+encodeURIComponent(job.locked_at),{
   method:'PATCH',body:messageId?{locked_at:null,sent_at:time.toISOString(),telegram_message_id:messageId}:{locked_at:null,next_attempt_at:next.toISOString()},
  });
  if(!update.ok)throw new Error('Telegram delivery acknowledgement unavailable');
  return Boolean(messageId);
 }));
}

export async function tryTelegramDelivery(lead,eventKey){
 try{
  const [sent]=await deliverQueuedTelegram({lead,eventKey});
  if(sent!==undefined)return sent;
  return (await getTelegramDelivery(lead.id)).some(job=>job.event_key===eventKey&&job.sent_at);
 }catch{
  console.error('Telegram delivery deferred');
  return false;
 }
}
