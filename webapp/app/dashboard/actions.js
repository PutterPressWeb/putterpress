'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {portalDb,sessionAccount,consumePortalQuota} from '../../lib/portal-server';
import {readerJobs,readerMagazines} from '../../lib/reader-portal';
import {parseContactPreferences,saveContactPreferencesFor} from '../../lib/reader-contact-server';
import {portalOrigin} from '../../lib/portal-config';
import {randomBytes,createHash} from 'node:crypto';
const field=(f,k,max)=>typeof f.get(k)==='string'?f.get(k).trim().slice(0,max+1):'';
async function reader(){
 const account=await sessionAccount();if(!account)redirect('/login');if(account.roles.includes('admin'))redirect('/admin');
 return {account,db:portalDb()};
}
const formHasContact=f=>f.has('account_email_kind');
async function profileFor(db,id){return db.from('portal_profiles').select('full_name,job_title,email').eq('user_id',id).maybeSingle();}
export async function saveProfile(_p,f){
 const {account,db}=await reader(),id=account.user.id;
 const full_name=field(f,'full_name',200),job_title=field(f,'job_title',120),source=field(f,'source',10);
 if(!full_name||full_name.length>200||!readerJobs.includes(job_title))return {error:'Enter your full name and select your job title.'};
 const existing=await profileFor(db,id);
 if(existing.error)return {error:'Unable to load your profile.'};
 const contact=formHasContact(f)?parseContactPreferences(f,account.user.email):null;
 if(contact?.error)return {error:contact.error};
 const values={user_id:id,full_name,job_title,email:account.user.email.toLowerCase()};
 if(!existing.data)values.registration_source=['tgb','gk'].includes(source)?source:'web';
 const result=await db.from('portal_profiles').upsert(values,{onConflict:'user_id'});
 if(result.error)return {error:'Unable to save your profile. Please try again.'};
 const grant=await db.from('portal_role_grants').upsert({user_id:id,role:'reader'},{onConflict:'user_id,role',ignoreDuplicates:true});
 if(grant.error)return {error:'Your profile was saved, but account activation needs to be retried.'};
 if(contact&&!await saveContactPreferencesFor(db,id,contact))return {error:'Your profile was saved, but your email preferences could not be saved. Please try again.'};
 revalidatePath('/dashboard');if(!existing.data&&['tgb','gk'].includes(source))redirect('/dashboard/magazines/'+source);
 return {success:'Your details have been saved.'};
}
export async function selectAffiliation(_p,f){
 const {account,db}=await reader(),id=account.user.id,magazine=field(f,'magazine',3),kind=field(f,'kind',20);
 if(!Object.hasOwn(readerMagazines,magazine)||!['directory','missing','independent'].includes(kind))return {error:'Choose a valid club or course.'};
 const profile=await profileFor(db,id);if(!profile.data)return {error:'Complete your profile first.'};
 const values={user_id:id,magazine,affiliation_kind:kind,club_uid:null,course_id:null,other_name:null,other_postcode:null,updated_at:new Date().toISOString()};
 if(kind==='directory'){
  const selection=field(f,'selection',150);
  const table=magazine==='tgb'?'portal_club_directory_original_snapshot':'portal_course_operations';
  const key=magazine==='tgb'?'uid':'id';
  const {data,error}=await db.from(table).select(key).eq(key,selection).maybeSingle();
  if(!data||error)return {error:'That directory record is unavailable. Try searching again.'};
  values[magazine==='tgb'?'club_uid':'course_id']=selection;
 }else if(kind==='missing'){
  values.other_name=field(f,'other_name',200);values.other_postcode=field(f,'other_postcode',32);
  if(!values.other_name||values.other_name.length>200||values.other_postcode.length>32)return {error:'Enter the name and postcode of your club or course.'};
 }
 const result=await db.from('portal_reader_affiliations').upsert(values,{onConflict:'user_id,magazine'});
 if(result.error)return {error:'Unable to save your selection. Please try again.'};
 revalidatePath('/dashboard');redirect('/dashboard/magazines/'+magazine+'?selected=1');
}
export async function setDigital(_p,f){
 const {account,db}=await reader(),id=account.user.id,magazine=field(f,'magazine',3),status=field(f,'status',10);
 if(!Object.hasOwn(readerMagazines,magazine)||!['active','cancelled'].includes(status))return {error:'Invalid selection.'};
 const p=await profileFor(db,id);if(!p.data)return {error:'Complete your profile first.'};
 const existing=await db.from('portal_subscriptions').select('status').eq('user_id',id).eq('magazine',magazine).eq('medium','digital').maybeSingle();
 if(existing.error)return {error:'Unable to load subscription.'};
 const result=existing.data?await db.from('portal_subscriptions').update({status}).eq('user_id',id).eq('magazine',magazine).eq('medium','digital'):await db.from('portal_subscriptions').insert({user_id:id,magazine,medium:'digital',status});
 if(result.error)return {error:'Could not update your digital subscription. Please try again.'};
 revalidatePath('/dashboard');revalidatePath('/dashboard/magazines/'+magazine);return {success:status==='active'?'You are subscribed to the digital edition.':'Your digital subscription has been cancelled.'};
}
export async function submitPrintRequest(_p,f){
 const {account,db}=await reader(),id=account.user.id,magazine=field(f,'magazine',3),kind=field(f,'kind',10);
 if(!Object.hasOwn(readerMagazines,magazine)||!['claim','new','change','cancel'].includes(kind))return {error:'Choose a valid print request.'};
 const [p,aff,print]=await Promise.all([profileFor(db,id),db.from('portal_reader_affiliations').select('*').eq('user_id',id).eq('magazine',magazine).maybeSingle(),db.from('portal_subscriptions').select('status').eq('user_id',id).eq('magazine',magazine).eq('medium','print').maybeSingle()]);
 if(p.error||aff.error||print.error||!p.data||!aff.data)return {error:'Complete your profile and select your club/course first.'};
 const active=print.data?.status==='active';
 if(active!==['change','cancel'].includes(kind))return {error:'Your subscription status has changed. Refresh this page.'};
 if(kind==='new'&&aff.data.affiliation_kind==='independent')return {error:'Complimentary copies outside a club or course are at the Editor’s discretion. Please contact us or register interest in a paid subscription.'};
 let organisation=aff.data.other_name||'Independent industry professional',facility=aff.data.club_uid;
 if(aff.data.club_uid){
  const r=await db.from('portal_club_directory_original_snapshot').select('club_name').eq('uid',aff.data.club_uid).single();if(r.error)return {error:'Club not found.'};organisation=r.data.club_name;
 }else if(aff.data.course_id){
  const r=await db.from('portal_course_operations').select('name,facility_uid').eq('id',aff.data.course_id).single();if(r.error)return {error:'Course not found.'};organisation=r.data.name;facility=r.data.facility_uid;
 }
 if(kind==='new'&&facility){
  const [coverage,site]=await Promise.all([db.from('portal_print_mailing_candidates').select('delivery_id',{head:true,count:'exact'}).eq('magazine',magazine).eq('club_uid',facility),db.from('portal_facilities').select('operating_status').eq('uid',facility).maybeSingle()]);
  if(coverage.error||site.error)return {error:'Unable to check print availability. Please try again or contact us.'};
  if(site.data?.operating_status==='Closed')return {error:'Closed facilities receive digital editions only.'};
  if(coverage.count>0)return {error:'Additional print copies are available as paid subscriptions. Extra complimentary copies are only available at the discretion of the Editor; please contact us to apply.'};
 }
 const recipient_name=field(f,'recipient_name',200)||p.data.full_name,mailing_address=field(f,'mailing_address',2000),postcode=field(f,'postcode',32),note=field(f,'reader_note',1000);
 if(recipient_name.length>200||mailing_address.length>2000||postcode.length>32||note.length>1000||(!mailing_address&&kind!=='cancel'))return {error:'Enter a valid recipient name and full mailing address.'};
 const r=await db.from('portal_reader_requests').insert({user_id:id,magazine,request_kind:kind,club_uid:aff.data.club_uid,course_id:aff.data.course_id,organisation,recipient_name,job_title:p.data.job_title,email:account.user.email,mailing_address,postcode:postcode||null,reader_note:note||null});
 if(r.error)return {error:r.error.code==='23505'?'A request for this magazine is already awaiting review.':'Unable to submit your request. Please try again.'};
 revalidatePath('/dashboard');revalidatePath('/dashboard/magazines/'+magazine);
 return {success:'Your request has been submitted. Your current print delivery is unchanged until it is reviewed.'};
}

export async function saveContactPreferences(_p,f){
 const {account,db}=await reader(),id=account.user.id;
 const parsed=parseContactPreferences(f,account.user.email);if(parsed.error)return {error:parsed.error};
 if(!await saveContactPreferencesFor(db,id,parsed))return {error:'Unable to save email preferences. Complete your reader profile first and try again.'};
 revalidatePath('/dashboard');return {success:'Your email addresses and communication preferences are saved.'};
}
export async function sendAdditionalVerification(){
 const {account,db}=await reader(),id=account.user.id;
 const {data,error}=await db.from('portal_reader_contact_preferences').select('additional_email,additional_email_verified_at').eq('user_id',id).maybeSingle();
 if(error||!data?.additional_email)return {error:'Save your additional email address before requesting verification.'};
 if(data.additional_email_verified_at)return {success:'Your additional email address is already verified.'};
 try{
  if(!await consumePortalQuota(db,data.additional_email,'setup'))return {error:'Please wait before requesting another verification email.'};
  const token=randomBytes(32).toString('hex'),hash=createHash('sha256').update(token).digest('hex');
  const stored=await db.from('portal_reader_email_verifications').upsert({user_id:id,additional_email:data.additional_email,token_hash:hash,expires_at:new Date(Date.now()+24*60*60*1000).toISOString(),consumed_at:null},{onConflict:'user_id'});
  if(stored.error)return {error:'Unable to prepare verification. Please try again.'};
  const url=portalOrigin+'/verify-reader-email#token='+token;
  const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.CONTACT_FROM,to:[data.additional_email],subject:'Verify your additional Putter Press email address',text:'An additional email address was entered on a Putter Press reader account. Confirm that you control this address using the following link:\n\n'+url+'\n\nThis link expires in 24 hours and does not provide account access. If you did not request this, simply ignore this email.'}),signal:AbortSignal.timeout(10000)});
  if(!mail.ok)return {error:'Verification email could not be sent. Please try again later.'};
  return {success:'Check the inbox and junk folder of your additional email address. Open the link to verify it.'};
 }catch{return {error:'Verification email could not be sent. Please try again later.'};}
}
export async function setPaidPrintInterest(_p,f){
 const {account,db}=await reader(),id=account.user.id,magazine=field(f,'magazine',3),state=field(f,'state',20);
 if(!Object.hasOwn(readerMagazines,magazine)||!['interested','withdrawn'].includes(state))return {error:'Invalid selection.'};
 const profile=await profileFor(db,id);if(!profile.data)return {error:'Complete your reader profile first.'};
 const r=await db.from('portal_paid_print_interest').upsert({user_id:id,magazine,state,requested_at:new Date().toISOString()},{onConflict:'user_id,magazine'});
 if(r.error)return {error:'Unable to save your interest. Please try again.'};
 revalidatePath('/dashboard');revalidatePath('/dashboard/magazines/'+magazine);revalidatePath('/admin/reader-requests');
 return {success:state==='interested'?'Your interest has been recorded. No payment has been taken; our team can contact you with subscription details.':'Your request for information has been withdrawn.'};
}
