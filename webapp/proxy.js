import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { portalConfigured } from './lib/portal-config.js';

export async function proxy(request) {
  let response=NextResponse.next({request});
  response.headers.set('Cache-Control','private, no-store');
  if(!portalConfigured())return response;
  const supabase=createServerClient(process.env.SUPABASE_URL,process.env.SUPABASE_PUBLISHABLE_KEY,{
    cookieOptions:{httpOnly:true,secure:true,sameSite:'lax',path:'/'},
    cookies:{
      getAll:()=>request.cookies.getAll(),
      setAll:items=>{
        for(const {name,value} of items)request.cookies.set(name,value);
        response=NextResponse.next({request});
        for(const {name,value,options} of items)response.cookies.set(name,value,options);
        response.headers.set('Cache-Control','private, no-store');
      }
    },
    global:{fetch:(url,opts={})=>fetch(url,{...opts,cache:'no-store',signal:AbortSignal.timeout(10000)})}
  });
  try{await supabase.auth.getUser();}catch{/* protected pages fail closed */}
  return response;
}
export const config={matcher:['/admin/:path*','/dashboard/:path*','/login','/admin-register','/setup-password']};
