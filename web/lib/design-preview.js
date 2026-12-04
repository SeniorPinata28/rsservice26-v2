import {parts} from '../data.js';

export const designPreview=process.env.RS_DESIGN_PREVIEW==='1'
 || (process.env.VERCEL_ENV==='preview' && process.env.VERCEL_GIT_COMMIT_REF==='design-preview-rs26');

export async function previewResponse(request) {
  if(!designPreview)return null;
  const path=request.nextUrl.pathname;
  if(path==='/api/leads'&&request.method==='POST'){
    return Response.json({ok:true,saved:true,telegram:false,preview:true,lead:{public_id:'PREVIEW'}});
  }
  if(path==='/api/availability-search'&&request.method==='POST'){
    const body=await request.json().catch(()=>({}));
    const query=String(body?.q||'').trim().toLowerCase();
    const examples=query?parts.filter(part=>[part.name,part.sku,part.category].some(value=>value.toLowerCase().includes(query))):[];
    const results=examples.map(part=>({
      partnumber:part.sku,name:part.name,brand:'Каталог RS Service 26',totalCount:part.stock,
      minSalePrice:Number(part.price.replace(/\D/g,'')),stocks:[],
    }));
    return Response.json({ok:true,configured:true,parts:results,rawCount:results.length,
      message:'Демонстрационные результаты из каталога'});
  }
  if(path.startsWith('/api/')){
    return Response.json({ok:false,error:'Этот раздел работает только на основном сайте.'},{status:403});
  }
  return null;
}
