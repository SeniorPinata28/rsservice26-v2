import {getCabinetSessionFromRequest,isCabinetSessionCurrent} from '../../../../lib/cabinet-auth.js';
import {createLead,dbReady,getCustomer,getCustomerVehicles,normalizePhone} from '../../../../lib/db.js';
import {checkRateLimit,rateLimitResponse} from '../../../../lib/rate-limit.js';
import {tryTelegramDelivery} from '../../../../lib/telegram-delivery.js';
import {cleanText,publicError,readLimitedJson,validVin} from '../../../../lib/validation.js';

function value(data,...keys){for(const key of keys){const v=data?.[key];if(v!==undefined&&v!==null&&String(v).trim()!=='')return String(v).trim()}return ''}
function typeValue(type){const allowed={parts_order:'parts_order',service_booking:'service_booking',general_callback:'general_callback',cabinet_data_correction:'cabinet_data_correction',cabinet_vehicle_request:'cabinet_vehicle_request',cabinet_request:'cabinet_request'};return allowed[type]||'cabinet_request'}
export async function POST(request){
  try{
    if(!dbReady())return Response.json({ok:false,error:'Supabase не настроен'},{status:500});
    const session=getCabinetSessionFromRequest(request);
    if(!session?.customer_id)return Response.json({ok:false,error:'Требуется вход в кабинет'},{status:401});
    const data=await readLimitedJson(request,65536);
    const customer=await getCustomer(session.customer_id);
    if(!isCabinetSessionCurrent(session,customer))return Response.json({ok:false,error:'Сессия недействительна. Выполните вход повторно.'},{status:401});
    const phone=normalizePhone(customer.phone);
    if(!phone)return Response.json({ok:false,error:'У клиента не указан телефон'},{status:400});

    const limit=await checkRateLimit({
      request,
      scope:'cabinet_request',
      phone,
      customKey:'customer:'+customer.id,
      windowSeconds:Number(process.env.CABINET_REQUEST_RATE_LIMIT_WINDOW_SECONDS||300),
      limit:Number(process.env.CABINET_REQUEST_RATE_LIMIT_MAX||3),
      failClosed:true
    });
    if(!limit.ok)return rateLimitResponse(limit,'Слишком много заявок из кабинета. Попробуйте позже или позвоните менеджеру.');

    const vehicles=await getCustomerVehicles(customer.id);
    const requestedVehicleId=value(data,'vehicle_id');
    const vehicle=requestedVehicleId?vehicles.find(v=>String(v.id)===String(requestedVehicleId)):null;
    if(requestedVehicleId&&!vehicle)return Response.json({ok:false,error:'Выбранный автомобиль не принадлежит клиенту'},{status:403});

    const type=typeValue(value(data,'type'));
    const name=customer.full_name||customer.name||'Клиент RSService26';
    const car=cleanText(value(data,'car_text','car')||vehicle?.car_text||[vehicle?.brand||vehicle?.make,vehicle?.model,vehicle?.year].filter(Boolean).join(' '),250);
    const vin=cleanText(value(data,'vin')||vehicle?.vin||'',17).toUpperCase();
    const mileage=value(data,'mileage')||vehicle?.mileage||'';
    const comment=cleanText(value(data,'comment','request_text','text','message'),3000);
    const text=comment||'Заявка из личного кабинета';
    if(!text)return Response.json({ok:false,error:'Укажите текст заявки'},{status:400});
    if(!validVin(vin))return Response.json({ok:false,error:'VIN должен содержать 17 допустимых символов'},{status:400});

    const raw={source:'cabinet',telegram_delivery:'queue',customer_id:customer.id,vehicle_id:vehicle?.id||null,contact_status:'confirmed_client',lead_status:'new_contact'};
    const savedLead=await createLead({type,name,phone,car,text,vin,mileage:mileage?Number(mileage):null,customerId:customer.id,vehicleId:vehicle?.id||null,source:'cabinet',raw});
    const telegram=await tryTelegramDelivery(savedLead,'lead');
    return Response.json({ok:true,saved:true,telegram,lead:{id:savedLead.id,public_id:savedLead.public_id}});
  }catch(e){
    return publicError(e);
  }
}
