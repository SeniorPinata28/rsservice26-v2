import {createLead,dbReady,normalizePhone} from '../../../lib/db.js';
import {tryTelegramDelivery} from '../../../lib/telegram-delivery.js';
import {branches} from '../../../lib/branch-contacts.js';
import {checkRateLimit,rateLimitResponse} from '../../../lib/rate-limit.js';
import {cleanText,normalizeRussianPhone,publicError,readLimitedJson,validVin} from '../../../lib/validation.js';

export async function GET(){return Response.json({ok:false,error:'Method not allowed'},{status:405})}

function value(data,...keys){for(const key of keys){const v=data?.[key];if(v!==undefined&&v!==null&&String(v).trim()!=='')return String(v).trim()}return ''}
function duplicateKey({phone,type,text,vin}){return [phone,type,vin||'',String(text||'').slice(0,220)].join('|')}

export async function POST(request){
  try{
    const data=await readLimitedJson(request,65536);
    const name=cleanText(value(data,'name','client_name'),100);
    const phone=normalizeRussianPhone(value(data,'phone','client_phone'));
    const car=cleanText(value(data,'car_text','car','vehicle'),250);
    const vin=cleanText(value(data,'vin'),17).toUpperCase();
    const mileage=value(data,'mileage')?Number(value(data,'mileage')):null;
    const type=cleanText(value(data,'type'),60)||'question';
    const source=cleanText(value(data,'source'),60)||'site';
    const city=branches.find(branch=>branch.city===data.city)?.city||'';
    const text=cleanText(value(data,'request_text','text','message','comment','request'),3000)||'Заявка без текста';
    if(!name||!phone||!text){return Response.json({ok:false,error:'Проверьте имя, российский номер телефона и текст заявки'},{status:400})}
    if(!validVin(vin))return Response.json({ok:false,error:'VIN должен содержать 17 допустимых символов'},{status:400});

    const duplicateLimit=await checkRateLimit({
      request,
      scope:'lead_duplicate',
      phone,
      customKey:duplicateKey({phone,type,text:city?city+' '+text:text,vin}),
      windowSeconds:Number(process.env.LEAD_DUPLICATE_WINDOW_SECONDS||300),
      limit:1,
      failClosed:true
    });
    if(!duplicateLimit.ok)return rateLimitResponse(duplicateLimit,'Такая заявка уже отправлена. Менеджер свяжется с вами. Повторно отправлять не нужно.');

    const limit=await checkRateLimit({
      request,
      scope:'leads',
      phone,
      windowSeconds:Number(process.env.LEADS_RATE_LIMIT_WINDOW_SECONDS||60),
      limit:Number(process.env.LEADS_RATE_LIMIT_MAX||3),
      failClosed:true
    });
    if(!limit.ok)return rateLimitResponse(limit,'Слишком много заявок. Попробуйте отправить повторно позже или позвоните менеджеру.');

    if(!dbReady()){return Response.json({ok:false,error:'Supabase не настроен. Заявка не сохранена.'},{status:500})}

    const raw={
      source,city,telegram_delivery:'queue',contact_status:'unverified',lead_status:'new_contact',
      client_price:cleanText(data.client_price||data.salePrice||data.price_client||data.price,80),
      stock:cleanText(data.stock||data.totalCount||data.count,80),
      delivery:cleanText(data.delivery||data.deliveryStart||data.delivery_time,120),
      preferred_date:cleanText(data.preferred_date,120),
      comment:cleanText(data.comment,1000)
    };
    let savedLead=null;
    try{savedLead=await createLead({type,name,phone,car,text,vin,mileage,customerId:null,vehicleId:null,source,raw})}
    catch(e){return publicError(e)}
    if(!savedLead){return Response.json({ok:false,error:'Заявка не сохранена в Supabase'},{status:500})}

    const telegram=await tryTelegramDelivery(savedLead,'lead');
    return Response.json({ok:true,telegram,saved:true,dbReady:true,customerId:null,contactStatus:'unverified',lead:{id:savedLead.id,public_id:savedLead.public_id}});
  }catch(e){
    return publicError(e);
  }
}
