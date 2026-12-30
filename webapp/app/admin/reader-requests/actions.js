'use server';
import {revalidatePath} from 'next/cache';
import {redirect} from 'next/navigation';
import {requireAdmin,portalDb} from '../../../lib/portal-server';
import {validRecordId} from '../../../lib/record-review';
const errors={conflict:'This request has already been decided.',no_active:'The reader no longer has an active print entitlement.',already_active:'This reader already has an active print entitlement.',select_record:'Select the existing mailing record first.',invalid_record:'That record is not a print subscription for this title.',already_claimed:'This record is already claimed by another reader. A transfer requires separate review.',different_club:'The selected legacy record is linked to a different club or site. Reconcile the match before approving.',suppressed:'That delivery has been stopped. Review the history before restoring print.',closed_facility:'This facility is closed. Digital only.',no_vacancy:'A first-copy vacancy cannot be confirmed. Review existing and unresolved records, or explicitly approve an exception.'};
export async function decideReader(_previous,form){
 const a=await requireAdmin(),id=form.get('id'),decision=form.get('decision'),reason=form.get('reason'),legacy=form.get('legacy'),first=form.get('basis')==='first';
 if(!validRecordId(id)||!['approve','decline'].includes(decision)||typeof reason!=='string'||!reason.trim()||reason.trim().length>500)return {error:'Choose a decision and enter an audit reason.'};
 if(decision==='approve'&&form.get('verified')!=='yes')return {error:'Confirm you have independently checked the reader’s details and entitlement.'};
 if(legacy&&!validRecordId(legacy))return {error:'Select a valid original mailing record.'};
 const r=await portalDb().rpc('portal_decide_reader_request',{actor:a.user.id,target_id:id,decision,legacy_id:legacy||null,reason:reason.trim(),first_copy:first});
 if(r.error||r.data!=='saved')return {error:errors[r.data]||'Unable to save the decision. No changes were made.'};
 revalidatePath('/admin/reader-requests');revalidatePath('/admin/print');revalidatePath('/admin/subscribers');revalidatePath('/dashboard');
 redirect('/admin/reader-requests?saved='+decision);
}
