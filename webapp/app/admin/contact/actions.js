'use server';
import {revalidatePath} from 'next/cache';
import {requireAdmin,portalDb} from '../../../lib/portal-server';
import {normalizeEmail} from '../../../lib/portal-config';
import {enquiryOptions} from '../../../lib/contact-options';
export async function updateDestination(_previous,form){
 const account=await requireAdmin();
 const enquiry=form.get('enquiry'),raw=form.get('recipient'),active=form.get('active')==='on';
 const recipient=typeof raw==='string'&&raw.trim()?normalizeEmail(raw):null;
 if(!enquiryOptions.some(([id])=>id===enquiry)||(active&&!recipient)||(raw&&String(raw).trim()&&!recipient))return {error:'Enter a valid email address before saving an active destination.'};
 const {data,error}=await portalDb().rpc('portal_update_destination',{actor:account.user.id,target_enquiry:enquiry,new_address:recipient,enabled:active});
 if(error||data!==true)return {error:'Unable to save this destination.'};
 revalidatePath('/admin/contact');
 return {success:'Destination saved.'};
}
