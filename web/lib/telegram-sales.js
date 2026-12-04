import {randomUUID} from 'node:crypto';
import {createLead,db,getLead,updateLead} from './db.js';
import {services} from '../data.js';
import {checkRateLimit} from './rate-limit.js';
import {cleanText,normalizeRussianPhone} from './validation.js';
import {answerCommonQuestion, faqAnswer, faqMenu} from './telegram-faq.js';
import {customerAdvice} from './sales-ai.js';
import {extractPhone,detectCity,loadSession,saveSession,nextField,questions} from './telegram-sales-store.js';
import {SITE,menu,contacts,send,telegramCall,notifyLead} from './telegram-transport.js';
import {alertManager,closeHandoff,openHandoff,relayCustomerMessage} from './telegram-handoff.js';
import {tryTelegramDelivery} from './telegram-delivery.js';
const onlyDigits=s=>String(s||'').replace(/[^а-яa-z0-9]/gi,'').toLowerCase();
const greeting='Здравствуйте! Я онлайн-помощник RS Service 26. Помогу с ремонтом, обслуживанием или подбором запчастей. При необходимости к диалогу подключится менеджер.\n\nЧто нужно сделать с автомобилем?';
const emptyKeyboard={inline_keyboard:[]};
const managerKeyboard={inline_keyboard:[[{text:'Связаться с менеджером',callback_data:'c:manager'}]]};
const startKeyboard={inline_keyboard:[...menu.inline_keyboard,...managerKeyboard.inline_keyboard]};
const carRequest=/запис|замен|ремонт|диагност|масл|тормоз|детал|запчаст|стуч|завод|глох|скрип|провер|почин|ошиб|обслуж|подбор|артикул|vin|кондицион|фильтр|авто|машин|двигател|коробк|акпп|подвес|колес|шин|аккумулятор|рул|теч[её]т|(?:не|плохо) едет|не тянет/i;
const possibleInjury=/(?:хребет|позвоночник|ше[яюи]|ребр[оа]|ног[ауи]|рук[ауи])|(?:не дышит|без сознания)/i;
const bookingIntent=/записать|запишите|записаться|запись на|нужен ремонт|нужна диагностика/i;
const partsIntent=/запчаст|артикул|подобрать деталь|найти деталь/i;
const explicitCar=/(?<![\p{L}\d])([A-ZА-ЯЁ][\p{L}]+(?:[- ][A-ZА-ЯЁ][\p{L}]+)?\s+[A-ZА-ЯЁ0-9][\p{L}\d-]*(?:\s+[A-ZА-ЯЁ0-9][\p{L}\d-]*)?\s+(?:19[789]\d|20[0-4]\d))(?![\p{L}\d])/u;
export async function customerUpdate(update){
 const message=update.message||update.callback_query?.message;
 const from=update.message?.from||update.callback_query?.from;
 const chat=message?.chat;
 if(chat?.type!=='private'||String(chat.id)!==String(from?.id)||from?.is_bot)return;
 let session=await loadSession(chat.id);
 const callback=update.callback_query?.data||'';
 const text=cleanText(update.message?.text,2000);
 const command=text.split(/[\s@]/)[0].toLowerCase();
 async function deliverReply(text,markup){
  if(!session.handoffId||session.handoffMessageId||session.leadId)return send(chat.id,text,markup);
  if(session.lastCustomerReplyUpdate!==update.update_id){
   await send(chat.id,text,markup);
   session.lastCustomerReplyUpdate=update.update_id;
   await saveSession(chat.id,session);
  }
  await alertManager(chat.id,session);
 }
 async function respond(text,markup=menu){
  session.lastUpdate=update.update_id;session.lastReply=text;session.lastMarkup=markup;
  await saveSession(chat.id,session);
  return deliverReply(text,markup);
 }
 if(session.lastUpdate===update.update_id&&session.lastReply){
  return deliverReply(session.lastReply,session.lastMarkup||menu);
 }
 if(callback==='new'||callback==='c:cancel'||['/new','/reset'].includes(command)){
  const previous=session;
  session={};
  await respond(greeting,startKeyboard);
  await closeHandoff(previous);
  return;
 }
 if(session.handoffOwner&&!callback.startsWith('c:submit:')){
  if(session.lastRelayedUpdate===update.update_id)return;
  await relayCustomerMessage(session,update);
  session.lastRelayedUpdate=update.update_id;
  await saveSession(chat.id,session);
  return;
 }
 if(callback==='faq')return respond('Частые вопросы',faqMenu);
 if(callback.startsWith('faq:')){
  const answer=faqAnswer(callback.slice(4));
  if(answer)return respond(answer,faqMenu);
 }
 if(callback==='contacts')return respond(contacts);
 if(callback==='services')return respond('Ориентиры по услугам:\n\n'+services.slice(0,16).map(s=>s.name+' — '+s.price).join('\n')+'\n\nОкончательная стоимость зависит от автомобиля и объёма работ. Её подтвердит менеджер.\n'+SITE+'/services');
 if(callback.startsWith('c:submit:')){
  const draftId=callback.slice('c:submit:'.length);
  const ownsDraft=session.draftId===draftId;
  if(!/^[a-f0-9-]{36}$/i.test(draftId)||(!ownsDraft&&!session.leadId)){
   return respond('Эта заявка уже изменилась. Продолжим уточнение.\n'+(questions[nextField(session)]||'Напишите, что нужно сделать.'));
  }

  // Look up the confirmed draft before consuming rate limits. A failed delivery
  // or a second tap must reuse the persisted lead, even with a new update ID.
  const lookup='leads?source=eq.telegram&raw_payload->>telegram_draft_id=eq.'+encodeURIComponent(draftId)
   +'&raw_payload->>telegram_chat_id=eq.'+encodeURIComponent(String(chat.id))+'&select=*&limit=1';
  let found=await db(lookup);
  if(!found.ok)throw new Error('Lead lookup failed');
  let lead=found.data?.[0];
  if(!lead){
   if(session.leadId)return respond('Заявка уже сохранена.');
   if(!ownsDraft||nextField(session))return respond('Эта заявка уже изменилась. Начните новое обращение.');
   const limit=await checkRateLimit({request:new Request(SITE),scope:'telegram_leads',customKey:String(chat.id),windowSeconds:60,limit:3,failClosed:true});
   if(!limit.ok)return respond('Сейчас не удалось сохранить заявку. Подождите минуту или позвоните в автосервис.');
   const requestText=(session.history||[]).filter(message=>message.role==='user').map(message=>message.text).join('\n').slice(-3000);
   try{
    lead=await createLead({
     type:session.intent==='booking'?'service_booking':session.intent==='parts'?'parts_selection_request':'general_callback',
     name:cleanText([from.first_name,from.last_name].filter(Boolean).join(' '),100)||'Клиент Telegram',
     phone:session.phone,car:session.car,text:requestText,source:'telegram',
     raw:{city:session.city,service_interest:session.service||'',sales_intent:session.intent||'question',
      telegram_update_id:String(update.update_id),telegram_draft_id:draftId,telegram_chat_id:String(chat.id),
      contact_status:'unverified',consent_at:new Date().toISOString()},
    });
   }catch(error){
    found=await db(lookup);
    lead=found.ok?found.data?.[0]:null;
    if(!lead)throw error;
   }
  }

  if(!lead.telegram_manager_notified_at){
   if(!await notifyLead(lead)){
    // A non-2xx webhook response asks Telegram to redeliver the update.
    const error=new Error('Telegram manager notification pending');
    error.code='TELEGRAM_DELIVERY_PENDING';
    throw error;
   }
   await updateLead(lead.id,{telegram_manager_notified_at:new Date().toISOString()});
  }
  session.leadId=lead.id;
  session.draftId=null;
  return respond(`Заявка ${lead.public_id||''} сохранена и передана менеджеру. Он свяжется с вами, чтобы согласовать цену и время.\n\nДополнения можно написать здесь. Для другого обращения нажмите «Начать новую заявку».`);
 }
 if(command==='/faq'||/^\/start(?:@\w+)?\s+faq$/i.test(text))return respond('Частые вопросы',faqMenu);
 if(['/start','/menu','/help'].includes(command))return respond(greeting,startKeyboard);
 if(command==='/contacts')return respond(contacts);
 const wantsManager=callback==='c:manager'||/^(?:(?:позовите|соедините|свяжите)(?: меня)? (?:с )?(?:менеджер[аом]*|оператор[аом]*)|(?:хочу (?:поговорить|связаться) )?с (?:менеджером|оператором)|(?:нужен )?(?:менеджер|оператор)|связаться с менеджером)[.!?\s]*$/i.test(text);
 if(possibleInjury.test(text)&&!carRequest.test(text)){
  return respond('Если речь о травме человека и нужна срочная помощь, звоните 112. Если речь об автомобиле, напишите, что именно сломалось.',emptyKeyboard);
 }
 const commonAnswer=!extractPhone(text)?answerCommonQuestion(text):'';
 if(commonAnswer&&!wantsManager&&(session.pending||session.leadId)){
  const next=questions[session.pending];
  return respond(next?commonAnswer+'\n\n'+next:commonAnswer,managerKeyboard);
 }
 if(session.leadId){
  if(!text)return respond('Напишите дополнение к заявке текстом.');
  const limit=await checkRateLimit({request:new Request(SITE),scope:'telegram_followup',customKey:String(chat.id),windowSeconds:60,limit:5,failClosed:true});
  if(!limit.ok)return respond('Подождите минуту перед следующим сообщением.');
  const lead=await getLead(session.leadId);if(!lead||String(lead.raw_payload?.telegram_chat_id)!==String(chat.id))throw new Error('Lead ownership mismatch');
  const followups=[...(lead.raw_payload?.telegram_followups||[]),{text,at:new Date().toISOString(),update_id:update.update_id}].slice(-20);
  const already=(lead.raw_payload?.telegram_followups||[]).some(m=>m.update_id===update.update_id);
  if(!already)await updateLead(lead.id,{raw_payload:{...(lead.raw_payload||{}),telegram_followups:followups}});
  const delivered=await tryTelegramDelivery(lead,'followup:'+update.update_id);
  return respond(delivered?'Дополнение сохранено и отправлено менеджеру.':'Дополнение сохранено. Отправка менеджеру ожидает повтора.');
 }
 if(commonAnswer&&!wantsManager){
  if(carRequest.test(text)&&/сколько (?:стоит|будет стоить)|стоимость|как .*записаться|в наличии|есть ли .*запчаст/i.test(text))openHandoff(session,text);
  return respond(commonAnswer,managerKeyboard);
 }
 const contact=update.message?.contact;
 if(contact&&String(contact.user_id)!==String(from.id))return respond('Отправьте свой номер телефона текстом или поделитесь собственным контактом.');
 const car=explicitCar.exec(text)?.[1];
 if(car)session.car=car;
 const input=wantsManager?'Клиент просит связаться с менеджером':text||(contact?'Мой номер телефона':'');
 if(!input)return respond('Расскажите текстом, какая услуга или запчасть нужна.',managerKeyboard);
 if(!session.pending&&!wantsManager&&!carRequest.test(text)){
  return respond('Уточните, пожалуйста, что случилось с автомобилем или какая запчасть нужна.',managerKeyboard);
 }
 const limit=await checkRateLimit({request:new Request(SITE),scope:'telegram_dialogue',customKey:String(chat.id),windowSeconds:60,limit:10,failClosed:true});
 if(!limit.ok)return respond('Давайте продолжим через минуту. Для срочной связи откройте «Адреса и телефоны».');
 const previousField=session.pending;
 session.phone=extractPhone(text)||(contact?normalizeRussianPhone(contact.phone_number):'')||session.phone||'';
 session.city=detectCity(text)||session.city||'';
 if(!car&&previousField==='car'&&!wantsManager&&text.length>=4&&!extractPhone(text)&&!detectCity(text))session.car=cleanText(text,180);
 const meaningful=text.replace(/(?:\+7|8|7)[\s(.-]*\d(?:[\s().-]*\d){9}(?!\d)/g,'').replace(/Ставрополь|Пятигорск/gi,'').trim();
 if(bookingIntent.test(text))session.intent='booking';
 else if(!session.intent&&partsIntent.test(text))session.intent='parts';
 if(wantsManager){session.managerRequested=true;session.hasNeed=true;}
 if(!['car','city','phone'].includes(previousField)&&carRequest.test(meaningful))session.hasNeed=true;
 if(previousField==='need'&&meaningful.length>4)session.hasNeed=true;
 session.history=[...(session.history||[]),{role:'user',text:input}].slice(-10);
 if(!session.managerRequested)await telegramCall('sendChatAction',{chat_id:chat.id,action:'typing'}).catch(()=>null);
 const advice=session.managerRequested?{}:await customerAdvice({chat:chat.id,updateId:update.update_id,history:session.history,car:session.car||'',city:session.city||''});
 let explanation='';
 if(advice.ok){
  const data=advice.data||{};explanation=cleanText(data.reply,700)||explanation;
  const quoted=cleanText(data.car,180);const transcript=onlyDigits(session.history.filter(m=>m.role==='user').map(m=>m.text).join(' '));
  if(quoted&&onlyDigits(quoted).length>=3&&transcript.includes(onlyDigits(quoted)))session.car=quoted;
  if(data.has_need===true)session.hasNeed=true;
  if(!session.intent&&['booking','parts','question'].includes(data.intent))session.intent=data.intent;
  if(services.some(s=>s.name===data.service))session.service=data.service;
 }
 if(session.hasNeed)openHandoff(session,wantsManager?input:session.history.find(message=>message.role==='user')?.text||input);
 session.pending=nextField(session);
 if(!session.pending){
  session.draftId=randomUUID();
  const requestText=session.history.filter(m=>m.role==='user').map(m=>m.text).join('\n').slice(-1000);
  const carLine=session.car?`\nАвтомобиль: ${session.car}`:'';
  const confirmation=`Проверьте заявку:\n${session.city}${carLine}\nТелефон: +${session.phone}\n\n${requestText}\n\nПередать эти данные менеджеру?`;
  return respond(confirmation,{inline_keyboard:[[{text:'Передать заявку менеджеру',callback_data:'c:submit:'+session.draftId}],[{text:'Начать заново',callback_data:'c:cancel'}]]});
 }
 const question=questions[session.pending];
 const answer=explanation&&!explanation.includes(question)?`${explanation}\n\n${question}`:explanation||question;
 session.history=[...session.history,{role:'assistant',text:answer}].slice(-10);
 return respond(answer,session.managerRequested?emptyKeyboard:managerKeyboard);
}
