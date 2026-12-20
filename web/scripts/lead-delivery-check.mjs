import assert from 'node:assert/strict';

process.env.NEXT_PUBLIC_SUPABASE_URL='https://database.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
process.env.TELEGRAM_BOT_TOKEN='test-only';
process.env.TELEGRAM_CHAT_ID='test-only';
process.env.NODE_ENV='production';

let failSave=true;
let failTelegram=true;
let saved;
let telegramAttempts=0;
const queue={lead_id:'fixture',event_key:'lead',attempts:0,locked_at:null,sent_at:null};

globalThis.fetch=async(input,options)=>{
  const url=new URL(input);
  if(url.hostname==='api.telegram.org'){
    telegramAttempts++;
    return failTelegram?Response.json({ok:false},{status:503}):Response.json({ok:true,result:{message_id:72}});
  }
  assert.equal(url.hostname,'database.invalid');
  if(url.pathname.endsWith('/rate_limits'))return Response.json([]);
  if(url.pathname.endsWith('/rpc/save_website_lead')){
    assert.equal(url.pathname,'/rest/v1/rpc/save_website_lead');
    const {submission,fingerprint}=JSON.parse(options.body);
    assert.match(fingerprint,/^[a-f0-9]{64}$/);
    if(failSave)return Response.json({}, {status:503});
    if(saved)assert.equal(saved.raw_payload.website_request_fingerprint,fingerprint);
    saved??={...submission,id:'fixture',raw_payload:{...submission.raw_payload,website_request_fingerprint:fingerprint}};
    return Response.json([saved]);
  }
  if(url.pathname.endsWith('/rpc/claim_telegram_delivery')){
    if(queue.sent_at||queue.locked_at)return Response.json([]);
    queue.attempts++;
    queue.locked_at=new Date().toISOString();
    return Response.json([queue]);
  }
  if(url.pathname.endsWith('/telegram_delivery_queue')&&options.method==='PATCH'){
    Object.assign(queue,JSON.parse(options.body));
    return Response.json([]);
  }
  if(url.pathname.endsWith('/telegram_delivery_queue'))return Response.json([queue]);
  assert.fail('Unexpected request to '+url.pathname);
};

const {POST}=await import('../app/api/leads/route.js');
function submit(){
  return POST(new Request('https://site.invalid/api/leads',{
    method:'POST',
    body:JSON.stringify({name:'Тест',phone:'+70000000000',request_text:'Проверка сохранения и доставки'}),
  }));
}

const failure=await submit();
assert.equal(failure.status,500);
assert.equal(saved,undefined);
assert.equal(telegramAttempts,0);

failSave=false;
const retry=await submit();
assert.equal(retry.status,200);
const receipt=await retry.json();
assert.equal(receipt.saved,true);
assert.equal(receipt.telegram,false);
assert.equal(telegramAttempts,1);
assert.ok(queue.next_attempt_at);
assert.equal(queue.sent_at,null);

failTelegram=false;
const duplicate=await submit();
assert.equal(duplicate.status,200);
const duplicateReceipt=await duplicate.json();
assert.equal(duplicateReceipt.lead.id,receipt.lead.id);
assert.equal(duplicateReceipt.telegram,true);
assert.equal(queue.telegram_message_id,72);
assert.ok(queue.sent_at);

const {tryTelegramDelivery}=await import('../lib/telegram-delivery.js');
assert.equal(await tryTelegramDelivery(saved,'lead'),true);
assert.equal(telegramAttempts,2);

console.log('RSService26 lead and Telegram delivery check passed');
