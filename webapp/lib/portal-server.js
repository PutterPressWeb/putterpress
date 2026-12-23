import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createHmac } from 'node:crypto';
import { portalConfigured, adminRouteForRoles } from './portal-config.js';

export function portalDb() {
  if (!portalConfigured()) throw new Error('Portal unavailable');
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth:{persistSession:false, autoRefreshToken:false, detectSessionInUrl:false}, global:{fetch:(url,opts={})=>fetch(url,{...opts,cache:'no-store',signal:AbortSignal.timeout(10000)})}});
}
export const portalCookieOptions = {httpOnly:true, secure:true, sameSite:'lax', path:'/'};
export async function portalAuth() {
  if (!portalConfigured()) throw new Error('Portal unavailable');
  const cookieStore=await cookies();
  return createServerClient(process.env.SUPABASE_URL,process.env.SUPABASE_PUBLISHABLE_KEY,{
    cookieOptions:portalCookieOptions,
    cookies:{
      getAll:()=>cookieStore.getAll(),
      setAll:(items)=>{try{for(const {name,value,options} of items) cookieStore.set(name,value,options);}catch{/* proxy refreshes during rendering */}}
    },
    global:{fetch:(url,opts={})=>fetch(url,{...opts,cache:'no-store',signal:AbortSignal.timeout(10000)})}
  });
}
export async function sessionAccount() {
  if(!portalConfigured())return null;
  try{
    const auth=await portalAuth();
    const {data:{user},error}=await auth.auth.getUser();
    if(error || !user?.id || !user.email_confirmed_at)return null;
    const db=portalDb();
    const grants=await db.from('portal_role_grants').select('role').eq('user_id',user.id);
    if(grants.error)return null;
    const roles=grants.data.map(r=>r.role);
    if(roles.includes('admin')){
      const invite=await db.from('portal_admin_invites').select('display_name,email').eq('user_id',user.id).eq('active',true).not('activated_at','is',null).maybeSingle();
      if(invite.error || !invite.data || invite.data.email!==user.email?.toLowerCase()){
        return {user,roles:roles.filter(r=>r!=='admin'),name:user.email};
      }
      return {user,roles,name:invite.data.display_name};
    }
    return {user,roles,name:user.email};
  }catch{return null;}
}
export async function requireAdmin() {
  const account=await sessionAccount();
  if(!account)redirect('/login');
  if(adminRouteForRoles(account.roles)!=='/admin')redirect('/dashboard');
  return account;
}
export async function consumePortalQuota(db,email,flow){
  const h=await headers();
  const ip=h.get('x-vercel-forwarded-for')?.split(',')[0].trim();
  if(!ip)return false;
  const digest=value=>createHmac('sha256',process.env.CONTACT_RATE_LIMIT_SECRET).update('portal:'+value).digest('hex');
  const {data,error}=await db.rpc('portal_consume_quota',{ip_key:digest(ip),email_key:digest(email),flow});
  return !error && data===true;
}
