export const runtime='nodejs';

export async function GET(){
  const encoded=process.env.RS_MANAGER_PORTRAIT_WEBP;
  if(!encoded)return new Response(null,{status:404});
  const image=Buffer.from(encoded,'base64');
  return new Response(image,{
    headers:{
      'Content-Type':'image/webp',
      'Cache-Control':'public, max-age=3600, s-maxage=86400',
    },
  });
}
