'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {validClubUid,validRecordId} from '../../../lib/record-review';
import {parseFacility,aliasTypes} from '../../../lib/facility-config';
const refresh=()=>{for(const path of ['/admin/facilities','/admin/matching','/admin/cleanup','/admin/print','/admin/subscribers'])revalidatePath(path);};
export async function saveFacility(previous,form){
 const account=await requireAdmin();
 const parsed=parseFacility(form);
 if(!parsed)return {error:'Check all required details. An affiliated facility needs a union; an unaffiliated facility must have no union.'};
 const {data,error}=await portalDb().rpc('portal_save_facility',{actor:account.user.id,...parsed});
 if(error||data?.status!=='saved')return {error:data?.status==='duplicate'?'A facility or saved alias with this name and postcode already exists. Search the directory before adding another.':data?.status==='conflict'?'This facility has changed. Refresh before editing.':'Unable to save the facility.',duplicate:validClubUid(data?.uid)?data.uid:null};
 refresh();
 const record=form.get('returnRecord');
 if(validRecordId(record)&&!parsed.target_uid)redirect('/admin/matching?'+new URLSearchParams({record,preferred:data.uid}));
 redirect('/admin/facilities?'+new URLSearchParams({edit:data.uid,saved:'1'}));
}
export async function saveAlias(previous,form){
 const account=await requireAdmin(),target=form.get('uid'),alias=form.get('alias'),kind=form.get('kind'),reason=form.get('reason');
 if(!validClubUid(target)||typeof alias!=='string'||alias.trim().length<2||alias.trim().length>300||!aliasTypes.includes(kind)||typeof reason!=='string'||!reason.trim()||reason.trim().length>2000)return {error:'Enter the alternative name and evidence.'};
 const {data,error}=await portalDb().rpc('portal_add_facility_alias',{actor:account.user.id,target_uid:target,alias_text:alias.trim(),kind,reason:reason.trim()});
 if(error||data!=='saved')return {error:data==='duplicate'?'That alternative name is already recorded.':'Unable to save the alternative name.'};
 refresh();redirect('/admin/facilities?'+new URLSearchParams({edit:target,saved:'alias'}));
}
