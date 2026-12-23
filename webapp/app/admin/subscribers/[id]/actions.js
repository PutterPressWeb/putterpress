'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {portalDb,requireAdmin} from '../../../../lib/portal-server';
import {parseRecordEdit,recordEditError} from '../../../../lib/record-review';
export async function saveRecord(_previous,form){
 const account=await requireAdmin();
 const parsed=parseRecordEdit(form,{admin:true});
 if(!parsed)return {error:'Enter a valid recipient name, address details, email (if supplied), and reason.'};
 const {data,error}=await portalDb().rpc('portal_save_record_edit',{actor:account.user.id,...parsed});
 if(error||!['saved','unchanged'].includes(data))return {error:recordEditError(data)};
 revalidatePath('/admin/subscribers');revalidatePath('/admin/matching');revalidatePath('/admin');
 redirect('/admin/subscribers/'+parsed.record_id+'?saved='+data);
}
