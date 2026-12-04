import {timingSafeEqual} from 'node:crypto';
import {deliverQueuedTelegram} from '../../../../lib/telegram-delivery.js';

export const maxDuration=30;

export async function POST(request){
 const secret=Buffer.from(process.env.TELEGRAM_DELIVERY_CRON_SECRET||'');
 const header=Buffer.from(request.headers.get('authorization')||'');
 const expected=Buffer.concat([Buffer.from('Bearer '),secret]);
 if(!secret.length||header.length!==expected.length||!timingSafeEqual(header,expected)){
  return Response.json({ok:false},{status:401});
 }
 try{
  const results=await deliverQueuedTelegram();
  return Response.json({ok:true,attempted:results.length,sent:results.filter(Boolean).length});
 }catch{
  return Response.json({ok:false},{status:503});
 }
}
