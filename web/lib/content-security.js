export function contentSecurityPolicy(nonce){
 const scripts=process.env.NODE_ENV==='development'
  ? "'self' 'unsafe-inline' 'unsafe-eval'"
  : `'self' ${nonce?`'nonce-${nonce}' 'strict-dynamic'`:''}`.trim();
 return [
  "default-src 'self'","base-uri 'self'","form-action 'self'","frame-ancestors 'none'","object-src 'none'",
  "img-src 'self' data: blob: https://images.unsplash.com","font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",'script-src '+scripts,"connect-src 'self'",'upgrade-insecure-requests',
 ].join('; ');
}
