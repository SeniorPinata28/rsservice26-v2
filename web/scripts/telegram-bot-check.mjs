import assert from 'node:assert/strict';
process.env.NEXT_PUBLIC_SUPABASE_URL='https://database.test';process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-key';
process.env.TELEGRAM_BOT_TOKEN='test-token';process.env.TELEGRAM_WEBHOOK_SECRET='test-hook-secret';process.env.TELEGRAM_CHAT_ID='-100123';process.env.TELEGRAM_AI_ENABLED='false';
const {extractPhone,handleTelegramUpdate}=await import('../lib/telegram-bot.js');
const {POST}=await import('../app/api/telegram/webhook/route.js');
const {deliverQueuedTelegram}=await import('../lib/telegram-delivery.js');
const {answerCommonQuestion}=await import('../lib/telegram-faq.js');
assert.doesNotMatch(answerCommonQuestion('Сколько стоит замена масла в коробке?'),/900|двигателя/);
assert.equal(extractPhone('+7 (962) 453-72-97, нужен ремонт'),'79624537297');
assert.equal(extractPhone('8 934 041 60 60, вопрос'),'79340416060');
assert.equal(extractPhone('VIN XTA12379624537297'),'');assert.equal(extractPhone('Артикул 28113-1R100'),'');
let calls=[];const sessions=new Map();const slots=[];const queue=new Map();let lead=null;let managerDeliveryFails=false;let administrator=false;let draft=null;let telegramMessageId=0;const original=global.fetch;
function response(data){return {ok:true,text:async()=>JSON.stringify(data)}}
global.fetch=async(url,opts={})=>{
 const body=opts.body?JSON.parse(opts.body):null;calls.push({url,body,method:opts.method});
 if(url.startsWith('https://database.test')){
  if(url.includes('/telegram_sales_sessions')){
   if(opts.method==='POST'){sessions.set(body[0].chat_id,structuredClone(body[0]));return response([])}
   const filter=new URL(url).searchParams;
   const id=filter.get('chat_id')?.slice(3);
   const match=id?sessions.get(id):[...sessions.values()].find(row=>['handoffId','handoffMessageId'].some(field=>filter.get('data->>'+field)==='eq.'+row.data[field]));
   return response(match?[structuredClone(match)]:[]);
  }
  if(url.includes('/telegram_ai_calls')){
   if(opts.method==='POST'){const row=body[0];if(slots.some(r=>r.request_key===row.request_key||(r.day===row.day&&r.global_slot===row.global_slot)||(r.day===row.day&&r.chat_id===row.chat_id&&r.client_slot===row.client_slot)))return {ok:false,status:409,text:async()=>JSON.stringify({error:'conflict'})};slots.push(row);return response([])}
   const filter=new URL(url).searchParams.get('chat_id')?.slice(3);return response(filter?slots.filter(r=>r.chat_id===filter):slots);
  }
  if(url.includes('/rate_limits'))return response([]);
  if(url.includes('/rpc/claim_telegram_delivery')){
   const jobs=[...queue.values()].filter(job=>!job.sent_at&&!job.locked_at
    &&(!body.target_lead||body.target_lead===job.lead_id)&&(!body.target_event||body.target_event===job.event_key));
   jobs.forEach(job=>{job.attempts++;job.locked_at=new Date().toISOString()});
   return response(jobs);
  }
  if(url.includes('/telegram_delivery_queue')){
   const job=queue.get(new URL(url).searchParams.get('event_key')?.slice(3));
   if(opts.method==='PATCH'&&job)Object.assign(job,body);
   return response([...queue.values()]);
  }
  
  if(url.includes('/telegram_manager_audit'))return response([]);
  if(url.includes('/telegram_reply_drafts')){if(opts.method==='PATCH'){if(url.includes('status=eq.draft')&&draft.status!=='draft')return response([]);Object.assign(draft,body);return response([draft])}return response(draft?[draft]:[]);}
  if(url.includes('/leads')){
   if(opts.method==='PATCH'){
    for(const item of body.raw_payload?.telegram_followups||[]){
     const event_key='followup:'+item.update_id;
     if(!queue.has(event_key))queue.set(event_key,{lead_id:lead.id,event_key,message:item.text,attempts:0});
    }
    Object.assign(lead,body);return response([lead]);
   }
   if(opts.method==='POST'){lead={...body[0],id:'11111111-1111-4111-8111-111111111111',public_id:'RS-TEST'};return response([lead])}
   return response(lead?[lead]:[]);
  }
  return response([]);
 }
 if(managerDeliveryFails&&url.endsWith('/sendMessage')&&body.chat_id==='-100123')return {ok:false,json:async()=>({ok:false})};
 return {ok:true,json:async()=>({ok:true,result:url.endsWith('/getChatAdministrators')?(administrator?[{user:{id:123456},status:'administrator'},{user:{id:999999},status:'administrator'}]:[]):{message_id:++telegramMessageId}})};
};
const message=(id,text)=>({update_id:id,message:{chat:{id:123456,type:'private'},from:{id:123456,first_name:'Тест'},text}});
const authorized=update=>POST(new Request('https://example.test/api/telegram/webhook',{method:'POST',headers:{'x-telegram-bot-api-secret-token':'test-hook-secret'},body:JSON.stringify(update)}));
await handleTelegramUpdate({update_id:1,message:{chat:{id:-100123,type:'group'},from:{id:3},text:'Клиент 79624537297'}});assert.equal(calls.length,0,'group discussion must not become a lead');
const denied=await POST(new Request('https://example.test/api/telegram/webhook',{method:'POST',body:'{"update_id":3}'}));assert.equal(denied.status,401);
const reply=()=>calls.findLast(c=>c.url.endsWith('/sendMessage')&&c.body?.chat_id===123456)?.body;
await authorized(message(101,'Сломан хребет'));
assert.match(reply().text,/112/);
assert.equal(sessions.get('123456').data.pending,undefined);
await authorized(message(102,'Пятигорск'));
assert.match(reply().text,/что случилось с автомобилем/);
assert.equal(sessions.get('123456').data.pending,undefined);
assert.equal(lead,null);
assert.equal((await authorized(message(2,'Нужна замена масла'))).status,200);assert.equal(lead,null,'conversation must not create a lead before consent');
assert.deepEqual(reply().reply_markup.inline_keyboard.flat().map(button=>button.text),['Связаться с менеджером']);
const earlyAlerts=()=>calls.filter(call=>call.body?.chat_id==='-100123'&&call.body?.text?.startsWith('Новое обращение в Telegram'));
assert.equal(earlyAlerts().length,1,'manager must see the enquiry before confirmation');
assert.match(earlyAlerts()[0].body.text,/замена масла/);
assert.equal((await authorized(message(3,'Пятигорск'))).status,200);
assert.equal((await authorized(message(4,'Toyota Camry 2018'))).status,200);
assert.equal((await authorized(message(5,'+7 962 453-72-97'))).status,200);
assert.equal(earlyAlerts().length,1,'subsequent messages must not create extra early alerts');
const clientDraft=sessions.get('123456').data.draftId;assert.ok(clientDraft);assert.equal(lead,null);
const submit={update_id:6,callback_query:{id:'callback-1',from:{id:123456},message:{chat:{id:123456,type:'private'}},data:'c:submit:'+clientDraft}};
const attempts=()=>calls.filter(c=>c.url.endsWith('/sendMessage')&&c.body?.chat_id==='-100123'&&c.body.text.includes('RS-TEST'));
managerDeliveryFails=true;
assert.equal((await authorized(submit)).status,503,'failed manager delivery must request Telegram redelivery');
assert.equal(lead.car_text,'Toyota Camry 2018');assert.equal(lead.raw_payload.city,'Пятигорск');
assert.equal(lead.raw_payload.telegram_draft_id,clientDraft);
assert.equal(attempts().length,1);assert.equal(lead.telegram_manager_notified_at,undefined);
assert.equal(sessions.get('123456').data.draftId,clientDraft,'keep the original confirmation open until delivery');
managerDeliveryFails=false;
assert.equal((await authorized(submit)).status,200);
assert.equal(attempts().length,2);assert.ok(lead.telegram_manager_notified_at);
assert.equal((await authorized(submit)).status,200);
assert.equal((await authorized({...submit,update_id:600,callback_query:{...submit.callback_query,id:'another-tap'}})).status,200);
assert.equal(attempts().length,2,'replays after a Telegram acknowledgment must not send again');
assert.equal(calls.filter(c=>c.url.startsWith('https://database.test/rest/v1/leads')&&c.method==='POST').length,1,'retry and double tap must not insert twice');
await authorized(message(601,'Где вы находитесь?'));
assert.match(reply().text,/Кулакова/);
assert.equal(queue.size,0);
managerDeliveryFails=true;
await authorized(message(602,'Появился стук справа.'));
assert.match(reply().text,/ожидает повтора/);
assert.equal(queue.get('followup:602').attempts,1);
managerDeliveryFails=false;
assert.deepEqual(await deliverQueuedTelegram(),[true]);
assert.ok(queue.get('followup:602').sent_at);
assert.deepEqual(await deliverQueuedTelegram(),[]);
await authorized(message(602,'Появился стук справа.'));
assert.equal(queue.size,1);
const before=calls.filter(c=>c.url.startsWith('https://database.test/rest/v1/leads')).length;
await authorized(message(7,'/manager'));
assert.equal(calls.filter(c=>c.url.startsWith('https://database.test/rest/v1/leads')).length,before,'non-admin must not read CRM');
administrator=true;await authorized(message(8,'/manager'));
assert.ok(calls.some(c=>c.body?.text?.includes('Рабочая панель')));
const status={update_id:9,callback_query:{id:'callback-staff',from:{id:123456},message:{chat:{id:123456,type:'private'}},data:'m:take:'+lead.id}};
await authorized(status);assert.equal(lead.status,'in_progress');assert.ok(calls.some(c=>c.url.includes('/telegram_manager_audit')&&c.body?.[0]?.actor_id==='123456'));
draft={id:'22222222-2222-4222-8222-222222222222',lead_id:lead.id,actor_id:'123456',body:'Уточните удобный день для диагностики.',status:'draft',expires_at:new Date(Date.now()+600000).toISOString()};
const sendDraft=(actor,id)=>({update_id:id,callback_query:{id:'send-'+id,from:{id:actor},message:{chat:{id:actor,type:'private'}},data:'m:send:'+draft.id}});
let customerSends=()=>calls.filter(c=>c.body?.chat_id==='123456'&&c.body?.text?.startsWith('Ответ менеджера')).length;
await authorized(sendDraft(999999,10));assert.equal(customerSends(),0,'another staff member must not send someone else’s draft');
await authorized(sendDraft(123456,11));assert.equal(customerSends(),1,'approved draft should reach only the bound customer chat');
await authorized(sendDraft(123456,12));assert.equal(customerSends(),1,'double click must not send twice');
const {reserve}=await import('../lib/sales-ai.js');process.env.TELEGRAM_AI_DAILY_LIMIT='2';process.env.TELEGRAM_AI_CHAT_DAILY_LIMIT='1';
assert.deepEqual(await Promise.all([reserve('quota-a','chat-a','test'),reserve('quota-b','chat-b','test')]),[true,true]);
assert.equal(await reserve('quota-c','chat-c','test'),false);assert.equal(await reserve('quota-a','chat-a','test'),false);assert.equal(slots.length,2);
lead=null;
await authorized(message(103,'/new'));
await authorized(message(104,'Хочу связаться с менеджером'));
assert.match(reply().text,/В каком городе/);
await authorized(message(105,'Пятигорск'));
assert.match(reply().text,/Оставьте телефон/);
await authorized(message(106,'+7 962 453-72-97'));
assert.match(reply().text,/Передать эти данные менеджеру/);
assert.doesNotMatch(reply().text,/Автомобиль:/);
assert.equal(lead,null);
const callbackDraft=sessions.get('123456').data.draftId;
assert.equal((await authorized({...submit,update_id:107,callback_query:{...submit.callback_query,id:'manager-consent',data:'c:submit:'+callbackDraft}})).status,200);
assert.equal(lead.type,'general_callback');
assert.ok(lead.telegram_manager_notified_at);
lead=null;
await authorized(message(110,'/new'));
managerDeliveryFails=true;
const enquiry=message(111,'Нужен ремонт тормозов, телефон +7 962 453-72-97');
assert.equal((await authorized(enquiry)).status,503);
managerDeliveryFails=false;
assert.equal((await authorized(enquiry)).status,200);
assert.doesNotMatch(earlyAlerts().at(-1).body.text,/962/);
const handoff=sessions.get('123456').data;
const handoffAction=(id,actor,kind)=>({update_id:id,callback_query:{id:'handoff-'+id,from:{id:actor},message:{chat:{id:-100123,type:'supergroup'}},data:'m:'+kind+':'+handoff.handoffId}});
await authorized(handoffAction(112,700000,'join'));
assert.equal(sessions.get('123456').data.handoffOwner,undefined,'non-staff cannot join');
await authorized(handoffAction(113,999999,'join'));
assert.equal(sessions.get('123456').data.handoffOwner,'999999');
await authorized(message(114,'Педаль стала мягкой'));
assert.ok(calls.some(c=>c.body?.reply_parameters?.message_id===Number(handoff.handoffMessageId)&&c.body?.text?.includes('Педаль стала мягкой')));
const groupReply=(id,actor)=>({update_id:id,message:{chat:{id:-100123,type:'supergroup'},from:{id:actor},reply_to_message:{message_id:Number(handoff.handoffMessageId)},text:'Уточните, когда это началось.'}});
const staffReplies=()=>calls.filter(c=>String(c.body?.chat_id)==='123456'&&c.body?.text?.includes('когда это началось')).length;
await authorized(groupReply(115,123456));
assert.equal(staffReplies(),0,'another manager cannot send from the assigned conversation');
await authorized(groupReply(116,999999));
await authorized(groupReply(116,999999));
assert.equal(staffReplies(),1);
assert.equal(lead,null,'taking over a conversation must not confirm a CRM lead');
await authorized(handoffAction(117,999999,'resume'));
assert.equal(sessions.get('123456').data.handoffOwner,undefined);
await authorized(message(118,'Пятигорск'));
assert.match(reply().text,/марку, модель/);
await authorized(message(119,'/new'));
await authorized(message(120,'Хочу записаться на замену масла, Toyota Camry 2018, Пятигорск'));
assert.match(reply().text,/Оставьте телефон/);
assert.equal(sessions.get('123456').data.intent,'booking');
await authorized(message(121,'До скольки вы работаете?'));
assert.match(reply().text,/Оставьте телефон/);
assert.equal(sessions.get('123456').data.car,'Toyota Camry 2018');
global.fetch=original;console.log('Telegram checks passed: early enquiry alert, staff takeover and return, bidirectional relay, consent, delivery retry, and duplicate protection.');
