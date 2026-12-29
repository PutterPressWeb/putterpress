import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { portalConfigured } from './lib/portal-config.js';
import { protectedPortalNavigation, verifiedPortalUser } from './lib/protected-routes.js';

export async function proxy(request) {
  let response = NextResponse.next({request});
  response.headers.set('Cache-Control','private, no-store');
  const protectedNavigation = protectedPortalNavigation(request.method, request.nextUrl.pathname);
  const loginRedirect = () => {
    const redirected = NextResponse.redirect(new URL('/login', request.url));
    // Preserve refreshed or cleared cookies on the redirect.
    for (const cookie of response.cookies.getAll()) redirected.cookies.set(cookie);
    redirected.headers.set('Cache-Control','private, no-store');
    return redirected;
  };
  if (!portalConfigured()) return protectedNavigation ? loginRedirect() : response;
  const supabase = createServerClient(process.env.SUPABASE_URL,process.env.SUPABASE_PUBLISHABLE_KEY,{
    cookieOptions:{httpOnly:true,secure:true,sameSite:'lax',path:'/'},
    cookies:{
      getAll:()=>request.cookies.getAll(),
      setAll:(items,headers)=>{
        for (const {name,value} of items) request.cookies.set(name,value);
        response=NextResponse.next({request});
        for (const {name,value,options} of items) response.cookies.set(name,value,options);
        for (const [name,value] of Object.entries(headers??{})) response.headers.set(name,value);
        response.headers.set('Cache-Control','private, no-store');
      }
    },
    global:{fetch:(url,opts={})=>fetch(url,{...opts,cache:'no-store',signal:AbortSignal.timeout(10000)})}
  });
  let verified = false;
  try { verified = verifiedPortalUser(await supabase.auth.getUser()); } catch { /* fail closed */ }
  if (protectedNavigation && !verified) return loginRedirect();
  // Pages and actions retain their own role/ownership checks, including POSTs.
  return response;
}
export const config={matcher:['/admin/:path*','/dashboard/:path*','/login','/admin-register','/setup-password']};
