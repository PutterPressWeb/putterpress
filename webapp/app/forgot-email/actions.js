'use server';
import {after} from 'next/server';
import {portalConfigured,normalizeEmail,portalOrigin} from '../../lib/portal-config';
import {portalDb,consumePortalQuota} from '../../lib/portal-server';
import {resolveLoginReminder} from '../../lib/login-reminder';
const generic='If the email address you entered is associated with a verified Putter Press account, we’ll send a login reminder to that address. Check both your inbox and junk folder.';
async function sendReminder(db,email){
 try{
  const [primary,alternate,admins]=await Promise.all([
   db.from('portal_profiles').select('user_id').eq('email',email).limit(10),
   db.from('portal_reader_contact_preferences').select('user_id,additional_email,additional_email_verified_at').eq('additional_email',email).not('additional_email_verified_at','is',null).limit(10),
   db.from('portal_admin_invites').select('user_id').eq('email',email).eq('active',true).not('activated_at','is',null).limit(10)
  ]);
  if(primary.error||alternate.error||admins.error){console.error('Portal login reminder lookup failed');return;}
  const ids=[...new Set([...primary.data,...alternate.data,...admins.data].map(r=>r.user_id).filter(Boolean))];
  if(!ids.length)return;
  let result;
  // Cap expensive auth calls. Shared recovery addresses are handled by support,
  // never by disclosing several login addresses.
  if(ids.length>5)result={status:'ambiguous'};
  else{
   const found=await Promise.all(ids.map(id=>db.auth.admin.getUserById(id)));
   if(found.some(r=>r.error)){console.error('Portal login reminder account check failed');return;}
   result=resolveLoginReminder(email,found.map(r=>r.data.user),alternate.data);
  }
  if(result.status==='none')return;
  const subject='Your Putter Press login email reminder';
  const message=result.status==='matched'?
   'The email address you use to log in to Putter Press is:\n\n'+result.loginEmail+'\n\nLog in at '+portalOrigin+'/login. If you have forgotten your password, request a password reset using your login email.':
   'This email may be linked to more than one Putter Press account. To protect your privacy, we cannot identify a single login address automatically. Please contact us at '+portalOrigin+'/#contact so we can help.';
  const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.CONTACT_FROM,to:[email],subject,text:message+'\n\nThis email is a reminder only. It does not sign you in or change your password. If you did not request it, please ignore it.'}),signal:AbortSignal.timeout(10000)});
  if(!mail.ok)console.error('Portal login reminder email provider rejected request');
 }catch{console.error('Portal login reminder failed');}
}
export async function requestLoginReminder(_previous,form){
 const email=normalizeEmail(form.get('email'));
 if(!email)return {error:'Enter a valid email address.'};
 if(!portalConfigured())return {stage:'check-email',message:'Login reminders are not enabled in this preview. No email has been sent.'};
 try{
  const db=portalDb();
  if(await consumePortalQuota(db,email,'setup')){
   // Lookups and email delivery occur after the uniform response, avoiding
   // account existence disclosure through the visible response or mail latency.
   after(()=>sendReminder(db,email));
  }
 }catch{console.error('Portal login reminder request failed');}
 return {stage:'check-email',message:generic};
}
