'use server';
import {revalidatePath} from 'next/cache';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {validRecordId} from '../../../lib/record-review';

export async function decidePrint(_previous,form){
 const account=await requireAdmin();
 const requestId=form.get('requestId'),decision=form.get('decision'),reason=form.get('reason');
 if(!validRecordId(requestId)||!['approve','decline'].includes(decision)||typeof reason!=='string'||!reason.trim()||reason.trim().length>500)return {error:'Choose a decision and enter a reason.'};
 const {data,error}=await portalDb().rpc('portal_admin_decide_print',{actor:account.user.id,request_id:requestId,approve:decision==='approve',reason:reason.trim()});
 if(error||data!=='saved')return {error:data==='closed_facility'?'This facility is closed. Digital only; print cannot be approved.':data==='unverified_claim'?'Verify the existing recipient’s claim first. Do not create another copy.':data==='conflict'?'This request has already been decided. Refresh the page.':'Unable to save the decision.'};
 revalidatePath('/admin/print');revalidatePath('/admin/subscribers');revalidatePath('/admin');
 return {success:decision==='approve'?'Approved.':'Declined.'};
}
