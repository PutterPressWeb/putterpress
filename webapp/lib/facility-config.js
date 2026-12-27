import {validClubUid,validRecordId} from './record-review.js';
export const facilityTypes=['Golf club','Golf centre','Golf resort','Golf course','Driving range','Golf academy','Indoor golf centre','Other','Unknown'];
export const ownershipTypes=['Private','Members-owned','Municipal','Commercial','Other','Unknown'];
export const affiliationStatuses=['Affiliated','Unaffiliated','Unknown'];
export const operatingStatuses=['Active','Closed','Temporarily closed','Unknown / not verified'];
export const aliasTypes=['Trading name','Historical name','Alternative name'];
export const countryOptions=['United Kingdom','Republic of Ireland','Jersey','Guernsey','Isle of Man'];
const clean=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():null;
export function parseFacility(form){
 const target=form.get('uid')||null,revision=form.get('revision')||null;
 if(target&&!validClubUid(target)||revision&&!validRecordId(revision))return null;
 const fields={nation:100,country:100,national_union:150,operator_group:200,evidence:2000};
 if(!target)Object.assign(fields,{club_name:300,address:2000,postcode:32,website:500});
 const d={};for(const [k,max] of Object.entries(fields)){const v=clean(form.get(k),max);if(v===null)return null;d[k]=v||null;}
 for(const [k,choices] of Object.entries({facility_type:facilityTypes,ownership_type:ownershipTypes,affiliation_status:affiliationStatuses,operating_status:operatingStatuses})){const v=form.get(k);if(!choices.includes(v))return null;d[k]=v;}
 if(!d.nation||!d.country||!d.evidence||(!target&&(!d.club_name||!d.address)))return null;
 d.country=countryOptions.find(c=>c.toLowerCase()===d.country.toLowerCase())||d.country;
 if(['uk','united kingdom of great britain and northern ireland'].includes(d.country.toLowerCase()))d.country='United Kingdom';
 if(['ireland','eire','roi'].includes(d.country.toLowerCase()))d.country='Republic of Ireland';
 if(d.affiliation_status==='Affiliated'&&!d.national_union||d.affiliation_status==='Unaffiliated'&&d.national_union)return null;
 if(d.website){try{const u=new URL(d.website);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;}catch{return null;}}
 d.verified=form.get('verified')==='on';
 return {target_uid:target,expected_revision:revision,details:d};
}
