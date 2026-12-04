import {NextResponse} from 'next/server';
import {CABINET_SESSION_COOKIE,verifyCabinetSessionTokenEdge} from './lib/cabinet-auth-edge.js';
import {designPreview,previewResponse} from './lib/design-preview.js';
import {contentSecurityPolicy} from './lib/content-security.js';

function unauthorized(message='RSService26 admin access required'){
  return new NextResponse(message,{status:401,headers:{'WWW-Authenticate':'Basic realm="RSService26 Admin", charset="UTF-8"'}});
}

function isAllowedByBasicAuth(request){
  const expected=process.env.ADMIN_BASIC_AUTH;
  if(!expected)return false;
  const header=request.headers.get('authorization')||'';
  if(!header.startsWith('Basic '))return false;
  try{return atob(header.slice(6))===expected}catch(e){return false}
}

function isAllowedBySecret(request){
  const secret=process.env.ADMIN_SECRET;
  if(!secret)return false;
  const header=request.headers.get('x-admin-secret')||'';
  return header===secret;
}

function hasAdminGuardConfigured(){return Boolean(process.env.ADMIN_BASIC_AUTH||process.env.ADMIN_SECRET)}
async function hasValidCabinetSession(request){return Boolean(await verifyCabinetSessionTokenEdge(request.cookies.get(CABINET_SESSION_COOKIE)?.value||''))}
function cabinetRedirect(request){
 const query=new URLSearchParams({next:request.nextUrl.pathname});
 return new NextResponse(null,{status:307,headers:{Location:'/cabinet/login?'+query}});
}

async function routeRequest(request,forward){
  const pathname=request.nextUrl.pathname;
  const isAdminSurface=pathname==='/admin'||pathname.startsWith('/admin/')||pathname.startsWith('/api/admin/');
  const isCabinetLogin=pathname==='/cabinet/login'||pathname.startsWith('/api/cabinet/login');
  const isCabinetPage=pathname==='/cabinet'||pathname.startsWith('/cabinet/');
  const isPrivateCabinetApi=pathname.startsWith('/api/cabinet/')&&!isCabinetLogin;

  if(isAdminSurface){
    if(!hasAdminGuardConfigured()){
      if(process.env.NODE_ENV!=='production')return forward();
      return new NextResponse('RSService26 admin guard is not configured. Set ADMIN_BASIC_AUTH or ADMIN_SECRET.',{status:503});
    }
    if(isAllowedByBasicAuth(request)||isAllowedBySecret(request))return forward();
    return unauthorized();
  }

  if(isCabinetLogin)return forward();

  if(isCabinetPage){
    if(await hasValidCabinetSession(request))return forward();
    return cabinetRedirect(request);
  }

  if(isPrivateCabinetApi){
    if(await hasValidCabinetSession(request))return NextResponse.next();
    return Response.json({ok:false,error:'Требуется вход в кабинет'},{status:401});
  }

  return forward();
}

export async function middleware(request){
 const api=request.nextUrl.pathname.startsWith('/api/');
 const nonce=api?null:btoa(crypto.randomUUID());
 const policy=contentSecurityPolicy(nonce);
 const headers=new Headers(request.headers);
 headers.set('Content-Security-Policy',policy);
 const preview=await previewResponse(request);
 const response=preview||await routeRequest(request,()=>NextResponse.next({request:{headers}}));
 response.headers.set('Content-Security-Policy',policy);
 if(designPreview)response.headers.set('X-Robots-Tag','noindex, nofollow');
 return response;
}

export const config={matcher:['/api/:path*','/((?!api/|_next/static|_next/image|.*\\..*).*)','/admin/:path*','/cabinet/:path*']};
