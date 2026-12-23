'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {portalDb,sessionAccount} from '../../../../lib/portal-server';
import {parseRecordEdit,recordEditError} from '../../../../lib/record-review';
export async function saveOwnRecord(_previous,form){
 const account=await sessionAccount();
 if(!account)redirect('/login');
 const parsed=parseRecordEdit(form);
 if(!parsed)return {error:'Check your name, role and mailing address.'};
 const {data,error}=await portalDb().rpc('portal_save_record_edit',{actor:account.user.id,...parsed});
 if(error||!['saved','unchanged'].includes(data))return {error:recordEditError(data)};
 revalidatePath('/dashboard');revalidatePath('/admin/subscribers');
 redirect('/dashboard/records/'+parsed.record_id+'?saved='+data);
}
