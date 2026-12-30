import 'server-only';
import {normalizeEmail} from './portal-config';
export function parseContactPreferences(form,loginEmail){
 const kind=form.get('account_email_kind'),raw=form.get('additional_email'),delivery=form.get('delivery_address')||'account';
 if(!['business','personal'].includes(kind)||typeof raw!=='string'||!['account','additional'].includes(delivery))return {error:'Choose the type of email address and how you would like to receive communications.'};
 const extra=raw.trim()?normalizeEmail(raw):null;
 if(raw.trim()&&!extra)return {error:'Enter a valid additional email address, or leave it blank.'};
 if(extra===loginEmail.toLowerCase())return {error:'Your additional email address must be different from your login email.'};
 return {account_kind:kind,extra_email:extra,target_address:delivery,wants_newsletters:form.get('newsletters')==='yes',wants_jobs:form.get('job_opportunities')==='yes',wants_breaking:form.get('breaking_news')==='yes'};
}
export async function saveContactPreferencesFor(db,id,parsed){
 const {data,error}=await db.rpc('portal_save_reader_contact_preferences',{actor:id,...parsed});
 return !error&&data==='saved';
}
