'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {parseClubMatch,recordEditError,validRecordId} from '../../../lib/record-review';

export async function saveClubMatch(_previous,form){
 const account=await requireAdmin();
 const parsed=parseClubMatch(form);
 if(!parsed)return {error:'Choose at least one record, a club and a reason.'};
 const {data,error}=await portalDb().rpc('portal_apply_club_match',{actor:account.user.id,...parsed});
 if(error||data!=='saved')return {error:recordEditError(data)};
 revalidatePath('/admin/matching');
 revalidatePath('/admin/subscribers');
 revalidatePath('/admin');
 const record=form.get('returnRecord');
 if(validRecordId(record)&&parsed.targets.length===1&&parsed.targets[0].id===record)redirect('/admin/subscribers/'+record+'?saved=match');
 redirect('/admin/matching?saved='+parsed.targets.length);
}
