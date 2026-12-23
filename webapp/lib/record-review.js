import {normalizeEmail} from './portal-config.js';

export const validRecordId=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const validGroupId=value=>typeof value==='string'&&/^[0-9a-f]{32}$/.test(value);
export const validClubUid=value=>typeof value==='string'&&/^GOLF-[A-Z]+-[0-9]+$/.test(value);
export const recordFields='id,recipient_name,email,club_name,linked_club_name,linked_club_postcode,match_evidence,web_evidence_url,display_club_name,job_title,address,postcode,magazine,medium,suggested_club_uid,club_match_status,manual_revision_id,matching_group_key';
export const clubFields='uid,club_name,postcode,nation,address,operating_status,website';
export const recordEditError=result=>({
 conflict:'This record changed while you were editing. Reload it before trying again.',
 forbidden:'You are not authorised to change this record.',
 not_found:'This record is no longer available.',
 invalid:'Please check the details and try again.'
}[result]||'Unable to save. Please try again.');

export function parseRecordEdit(form,{admin=false}={}){
 const recordId=form.get('recordId'),revision=form.get('revision')||null;
 if(!validRecordId(recordId)||(revision!==null&&!validRecordId(revision)))return null;
 const fields=admin?{recipient_name:200,job_title:150,address:2000,postcode:32,email:254,club_name:300}:{recipient_name:200,job_title:150,address:2000,postcode:32};
 const details={};
 for(const [key,max] of Object.entries(fields)){
  const value=form.get(key);
  if(typeof value!=='string'||value.trim().length>max)return null;
  details[key]=value.trim()||null;
 }
 if(!details.recipient_name)return null;
 if(admin&&details.email){details.email=normalizeEmail(details.email);if(!details.email)return null;}
 const reason=admin?form.get('reason'):'Reader updated own delivery details';
 if(typeof reason!=='string'||!reason.trim()||reason.trim().length>500)return null;
 return {record_id:recordId,expected_revision:revision,details,edit_reason:reason.trim()};
}

export function parseClubMatch(form){
 const raw=form.getAll('target'),club=form.get('clubUid'),reason=form.get('reason');
 if(!raw.length||raw.length>100||typeof reason!=='string'||!reason.trim()||reason.trim().length>500)return null;
 if(club!=='unlink'&&!validClubUid(club))return null;
 const targets=[],seen=new Set();
 for(const value of raw){
  if(typeof value!=='string')return null;
  const [id,expected_revision,...rest]=value.split(':');
  if(rest.length||!validRecordId(id)||expected_revision===undefined||(expected_revision&&!validRecordId(expected_revision))||seen.has(id))return null;
  targets.push({id,expected_revision:expected_revision||null});seen.add(id);
 }
 return {targets,target_uid:club==='unlink'?null:club,edit_reason:reason.trim()};
}

export const formatSubscription=row=>(row.magazine==='tgb'?'TGB':'GK')+' · '+(row.medium==='print'?'Print':'Digital');
export function mergeClubChoices(candidates,directory,preferred){
 const lookup=new Map(directory.map(c=>[c.uid,c]));
 const ranked=new Map();
 for(const c of candidates){if(lookup.has(c.club_uid)&&!ranked.has(c.club_uid))ranked.set(c.club_uid,{...lookup.get(c.club_uid),candidate_rank:c.candidate_rank,evidence:c.evidence,record_count:c.record_count});}
 for(const c of directory){if(!ranked.has(c.uid))ranked.set(c.uid,c);}
 const choices=[...ranked.values()];
 return choices.sort((a,b)=>Number(b.uid===preferred)-Number(a.uid===preferred)||(a.candidate_rank??99)-(b.candidate_rank??99)||a.club_name.localeCompare(b.club_name));
}
