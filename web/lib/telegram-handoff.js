import {randomUUID} from 'node:crypto';
import {db} from './db.js';
import {saveSession} from './telegram-sales-store.js';
import {send} from './telegram-transport.js';

const noButtons={inline_keyboard:[]};
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function redactPhone(text){
 return text.replace(/(?<![a-zа-я\d])(?:(?:\+7|8|7)[\s(.-]*\d|\(?9)(?:[\s().-]*\d){9}(?![a-zа-я\d])/gi,'[телефон скрыт до подтверждения]');
}

export function openHandoff(session,text){
 if(session.handoffId)return;
 session.handoffId=randomUUID();
 session.handoffSummary=redactPhone(text).slice(0,600);
}

export async function alertManager(chatId,session){
 if(!session.handoffId||session.handoffMessageId||session.leadId)return;
 try{
  const result=await send(process.env.TELEGRAM_CHAT_ID,[
   'Новое обращение в Telegram · клиент общается с ботом',
   session.city,
   session.handoffSummary,
   'Нажмите «Подключиться к диалогу», затем ответьте на эту карточку.'
  ].filter(Boolean).join('\n\n'),{inline_keyboard:[[
   {text:'Подключиться к диалогу',callback_data:'m:join:'+session.handoffId}
  ]]});
  if(!result?.message_id)throw new Error('Missing group message ID');
  session.handoffMessageId=String(result.message_id);
 }catch{
  const error=new Error('Telegram conversation notification pending');
  error.code='TELEGRAM_DELIVERY_PENDING';
  throw error;
 }
 await saveSession(chatId,session);
}

export async function relayCustomerMessage(session,update){
 const text=update.message?.text||update.message?.caption;
 if(!update.message)return;
 if(!text)return send(update.message.chat.id,'Менеджер подключён. Опишите вопрос текстом.',noButtons);
 try{
  await send(process.env.TELEGRAM_CHAT_ID,'Клиент пишет:\n\n'+redactPhone(text),noButtons,session.handoffMessageId);
 }catch{
  const error=new Error('Telegram customer message pending');
  error.code='TELEGRAM_DELIVERY_PENDING';
  throw error;
 }
}

export async function closeHandoff(session){
 if(!session.handoffOwner)return;
 try{await send(process.env.TELEGRAM_CHAT_ID,'Клиент завершил этот диалог и начал новое обращение.',noButtons,session.handoffMessageId);}
 catch{console.error('Telegram conversation close notice failed');}
}

async function findConversation(field,value){
 const response=await db('telegram_sales_sessions?data->>'+field+'=eq.'+encodeURIComponent(value)
  +'&expires_at=gt.'+encodeURIComponent(new Date().toISOString())+'&select=chat_id,data&limit=1');
 if(!response.ok)throw new Error('Conversation lookup failed');
 return response.data?.[0];
}

export async function handleGroupHandoff({chat,actor,message,action,updateId,isStaff}){
 if(String(chat?.id)!==String(process.env.TELEGRAM_CHAT_ID)||!actor||actor.is_bot||message?.sender_chat)return false;
 const [,kind,id]=action.split(':');
 const control=kind==='join'||kind==='resume';
 const replyId=!action&&message?.text&&message.reply_to_message?.message_id;
 if(!control&&!replyId)return false;
 if(control&&!uuid.test(id||''))return true;
 const row=await findConversation(control?'handoffId':'handoffMessageId',control?id:String(replyId));
 if(!row){
  if(control)await send(chat.id,'Этот диалог уже закрыт или истёк.',noButtons);
  return control;
 }
 if(!await isStaff(actor.id)){await send(chat.id,'Подключиться может администратор или назначенный менеджер рабочей группы.',noButtons);return true;}
 const session=row.data;
 const owner=String(actor.id);
 if(session.handoffOwner&&session.handoffOwner!==owner){
  await send(chat.id,'С этим клиентом уже общается другой менеджер.',noButtons);return true;
 }
 if(kind==='join'){
  if(!session.handoffOwner){
   session.handoffOwner=owner;
   await saveSession(row.chat_id,session);
  }
  if(!session.handoffCustomerInformed){
   await send(row.chat_id,'К диалогу подключился менеджер RS Service 26. Напишите вопрос здесь.',noButtons);
   session.handoffCustomerInformed=true;
   await saveSession(row.chat_id,session);
  }
  await send(chat.id,'Вы ведёте этот диалог. Чтобы написать клиенту, ответьте на исходную карточку обращения.',
   {inline_keyboard:[[{text:'Вернуть боту',callback_data:'m:resume:'+session.handoffId}]]},session.handoffMessageId);
  return true;
 }
 if(!session.handoffOwner){
  await send(chat.id,'Сначала нажмите «Подключиться к диалогу».',noButtons);return true;
 }
 if(kind==='resume'){
  delete session.handoffOwner;
  delete session.handoffCustomerInformed;
  await saveSession(row.chat_id,session);
  await send(row.chat_id,'Менеджер завершил подключение. Бот снова может помочь с заявкой.',noButtons);
  await send(chat.id,'Диалог возвращён боту.',noButtons,session.handoffMessageId);
  return true;
 }
 if(session.lastManagerReplyUpdate===updateId)return true;
 try{await send(row.chat_id,'Менеджер RS Service 26:\n\n'+message.text,noButtons);}
 catch{await send(chat.id,'Telegram не подтвердил доставку клиенту.',noButtons,session.handoffMessageId);return true;}
 session.lastManagerReplyUpdate=updateId;
 await saveSession(row.chat_id,session);
 await send(chat.id,'Ответ отправлен клиенту.',noButtons,session.handoffMessageId);
 return true;
}
