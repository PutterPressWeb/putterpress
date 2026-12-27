'use client';
import {useActionState} from 'react';
import {saveFacility,saveAlias} from '../../app/admin/facilities/actions';
import {facilityTypes,ownershipTypes,affiliationStatuses,operatingStatuses,aliasTypes,countryOptions} from '../../lib/facility-config';
import styles from './portal.module.css';
function Choices({label,name,options,value}){return <label className={styles.editField}>{label}<select name={name} className={styles.printSelect} defaultValue={value}>{options.map(v=><option key={v}>{v}</option>)}</select></label>}
export default function FacilityEditor({facility,initialName='',returnRecord=''}) {
 const [state,action,pending]=useActionState(saveFacility,{});
 const edit=!!facility;
 return <form action={action} className={styles.recordEditor}>
  <input type="hidden" name="uid" value={facility?.uid||''}/><input type="hidden" name="revision" value={facility?.revision_id||''}/><input type="hidden" name="returnRecord" value={returnRecord}/>
  <div className={styles.editGrid}>
   {edit?<><div><span className={styles.small}>Master facility name / UID</span><p><strong>{facility.club_name}</strong> · {facility.uid}</p></div><div><span className={styles.small}>Original location</span><p>{[facility.address,facility.postcode].filter(Boolean).join(' · ')}</p></div></>:<>
    <label className={styles.editField}>Facility name<input name="club_name" required maxLength={300} defaultValue={initialName}/></label>
    <label className={styles.editField}>Postcode / postal code<input name="postcode" maxLength={32}/></label>
    <label className={styles.editField+' '+styles.editWide}>Facility address<textarea name="address" required maxLength={2000} rows={3}/></label>
    <label className={styles.editField+' '+styles.editWide}>Website<input name="website" type="url" maxLength={500} placeholder="https://"/></label>
   </>}
   <label className={styles.editField}>Nation / territory<input name="nation" required maxLength={100} defaultValue={facility?.nation||''} placeholder="e.g. Scotland"/></label>
   <label className={styles.editField}>Country<input name="country" list="facility-countries" required maxLength={100} defaultValue={facility?.country||''}/><datalist id="facility-countries">{countryOptions.map(c=><option value={c} key={c}/>)}</datalist></label>
   <Choices label="Facility type" name="facility_type" options={facilityTypes} value={facility?.facility_type||'Unknown'}/>
   <Choices label="Ownership type" name="ownership_type" options={ownershipTypes} value={facility?.ownership_type||'Unknown'}/>
   <Choices label="Affiliation status" name="affiliation_status" options={affiliationStatuses} value={facility?.affiliation_status||'Unknown'}/>
   <label className={styles.editField}>National golf union<input name="national_union" maxLength={150} defaultValue={facility?.national_union||''} placeholder="Leave empty if unaffiliated or unknown"/></label>
   <label className={styles.editField}>Operator / group (if known)<input name="operator_group" maxLength={200} defaultValue={facility?.operator_group||''}/></label>
   <Choices label="Operating status" name="operating_status" options={operatingStatuses} value={facility?.operating_status||'Unknown / not verified'}/>
   <label className={styles.editField+' '+styles.editWide}>Evidence / reason for change<textarea required name="evidence" maxLength={2000} rows={4} defaultValue={facility?.evidence||''} placeholder="Source URL, details of verification, or reason for adding this facility"/></label>
   <label className={styles.editWide}><input type="checkbox" name="verified"/> Evidence checked today</label>
  </div>
  <p className={styles.small}>Affiliation, facility type and ownership are independent. A newly added facility needs administrator approval for any new complimentary physical copy. Existing print deliveries are retained unless the facility is closed; closed facilities are digital only.</p>
  {state.error&&<p className={styles.error} role="alert">{state.error}{state.duplicate&&<> <a href={'/admin/facilities?edit='+state.duplicate} className={styles.reviewLink}>Review existing facility</a></>}</p>}
  <div className={styles.editActions}><button className={styles.save} disabled={pending}>{pending?'Saving…':edit?'Save details':'Add facility'}</button><a className={styles.reviewLink} href="/admin/facilities">Cancel</a></div>
 </form>
}
export function AliasEditor({uid}){
 const [state,action,pending]=useActionState(saveAlias,{});
 return <form action={action} className={styles.recordEditor}>
  <input type="hidden" name="uid" value={uid}/>
  <div className={styles.editGrid}><label className={styles.editField}>Alternative name<input name="alias" required maxLength={300}/></label><Choices label="Name type" name="kind" options={aliasTypes} value="Trading name"/><label className={styles.editField+' '+styles.editWide}>Evidence / source<textarea name="reason" required maxLength={2000} rows={2}/></label></div>
  {state.error&&<p className={styles.error} role="alert">{state.error}</p>}
  <button className={styles.save} disabled={pending}>{pending?'Saving…':'Add alternative name'}</button>
 </form>
}
