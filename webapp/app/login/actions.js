'use server';

import { redirect } from 'next/navigation';
import { portalConfigured, normalizeEmail, validPassword, portalOrigin } from '../../lib/portal-config.js';
import { portalDb, portalAuth, consumePortalQuota } from '../../lib/portal-server.js';

const genericSetup='If your account is eligible for password setup or reset, you’ll receive a secure email link.';
const unavailable='Account access is not enabled on this preview. No email has been sent.';
async function emailSetup(email,mode='admin',source='web'){
  if(!portalConfigured())return {message:unavailable};
  try {
    const db=portalDb();
    if(!await consumePortalQuota(db,email,'setup'))return {message:genericSetup};
    const invite=await db.from('portal_admin_invites').select('active,activated_at').eq('email',email).eq('active',true).maybeSingle();
    if(invite.error)return {message:genericSetup};
    const profile=await db.from('portal_profiles').select('user_id').eq('email',email).limit(1);
    if(profile.error)return {message:genericSetup};
    if(mode==='admin'&&(!invite.data||invite.data.activated_at))return {message:genericSetup};
    if(mode==='reader'&&(invite.data||profile.data.length))return {message:genericSetup};
    if(mode==='reset'&&!invite.data&&!profile.data.length)return {message:genericSetup};
    // Admin generateLink creates a one-time email token without sending it.
    // Custom Resend message avoids relying on Supabase's default SMTP.
    const link=await db.auth.admin.generateLink({type:'magiclink',email});
    if(link.error || !link.data?.properties?.hashed_token)return {message:genericSetup};
    const url=portalOrigin+'/setup-password#token='+encodeURIComponent(link.data.properties.hashed_token)+'&source='+encodeURIComponent(source);
    const mail=await fetch('https://api.resend.com/emails',{
      method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({from:process.env.CONTACT_FROM,to:[email],subject:'Set up your Putter Press password',
      text:'You requested to set up or reset your Putter Press account password. Use this single-use link to choose your password:\n\n'+url+'\n\nIf you did not request this, ignore this email. Do not forward the link.'}),
      signal:AbortSignal.timeout(10000)
    });
    if(!mail.ok)console.error('Portal email provider rejected setup request');
  }catch{console.error('Portal password setup request failed');}
  return {message:genericSetup};
}
export async function beginAdminRegistration(_previous,form){
  const email=normalizeEmail(form.get('email'));
  if(!email)return {error:'Enter a valid email address.'};
  const result=await emailSetup(email);
  return {email,stage:'check-email',message:result.message};
}
export async function beginReaderRegistration(_previous,form){
  const email=normalizeEmail(form.get('email')),source=['tgb','gk'].includes(form.get('source'))?form.get('source'):'web';
  if(!email)return {error:'Enter a valid email address.'};
  const result=await emailSetup(email,'reader',source);
  return {email,stage:'check-email',message:result.message};
}
export async function requestSetup(_previous,form){
  const email=normalizeEmail(form.get('email'));
  if(!email)return {error:'Enter a valid email address.'};
  const result=await emailSetup(email,'reset');
  return {email,stage:'check-email',message:result.message};
}
export async function signIn(_previous,form){
  const email=normalizeEmail(form.get('email'));
  const password=form.get('password');
  if(!email || typeof password!=='string' || password.length<1 || password.length>128)return {error:'Enter your email address and password.'};
  if(!portalConfigured())return {error:unavailable};
  let signedIn=false;
  try{
    const db=portalDb();
    if(!await consumePortalQuota(db,email,'signin'))return {error:'Too many attempts. Please try again in a few minutes.'};
    const client=await portalAuth();
    const {data,error}=await client.auth.signInWithPassword({email,password});
    signedIn=!error && !!data.user && !!data.user.email_confirmed_at;
    if(!signedIn){await client.auth.signOut({scope:'local'});return {error:'Email or password incorrect. You can request a password setup link.'};}
  }catch{return {error:'Unable to log in. Please try again.'};}
  redirect('/dashboard');
}
export async function setPassword(_previous,form){
  const token=form.get('token'),password=form.get('password'),confirm=form.get('confirm');
  if(!portalConfigured())return {error:unavailable};
  if(typeof token!=='string'||!token||token.length>256||!validPassword(password)||password!==confirm)return {error:'Use the setup link and enter matching passwords of at least 12 characters.'};
  let auth;
  try{
    auth=await portalAuth();
    const verified=await auth.auth.verifyOtp({token_hash:token,type:'email'});
    const user=verified.data?.user;
    if(verified.error||!user?.email_confirmed_at||!user.email)return {error:'This setup link is invalid or expired. Request a new link from the login page.'};
    const db=portalDb();
    const invite=await db.from('portal_admin_invites').select('user_id').eq('email',user.email.toLowerCase()).eq('active',true).maybeSingle();
    if(invite.error||(invite.data?.user_id && invite.data.user_id!==user.id)){
      await auth.auth.signOut({scope:'local'});return {error:'This account is not eligible for setup.'};
    }
    const changed=await auth.auth.updateUser({password});
    if(changed.error){await auth.auth.signOut({scope:'local'});return {error:'Password could not be set. Request a fresh setup link and try again.'};}
    if(invite.data){const activated=await db.rpc('portal_activate_admin',{actor:user.id,verified_email:user.email.toLowerCase()});
    if(activated.error||activated.data!==true){await auth.auth.signOut({scope:'local'});return {error:'Account activation could not be completed. Please request a new setup link.'};}}
  }catch{if(auth)try{await auth.auth.signOut({scope:'local'});}catch{}return {error:'Unable to set your password. Please request a new link.'};}
  const source=['tgb','gk'].includes(form.get('source'))?form.get('source'):'web';
  redirect('/dashboard?source='+source);
}
export async function signOut(){
  try{if(portalConfigured()){const auth=await portalAuth();await auth.auth.signOut({scope:'local'});}}catch{}
  redirect('/login');
}
