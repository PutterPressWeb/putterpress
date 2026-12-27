'use client';
import {useActionState,useState} from 'react';
import {saveClubMatch} from '../../app/admin/matching/actions';
import {formatSubscription} from '../../lib/record-review';
import styles from './portal.module.css';

export default function ClubMatchForm({records,clubs,preferred,returnRecord,preview=false}){
 const [state,action,pending]=useActionState(saveClubMatch,{});
 const values=records.map(r=>r.id+':'+(r.manual_revision_id||''));
 const [selected,setSelected]=useState(values);
 const [club,setClub]=useState(clubs.some(c=>c.uid===preferred)?preferred:'');
 return <form action={action} className={styles.matchForm}>
  {returnRecord&&<input type="hidden" name="returnRecord" value={returnRecord}/>}
  <div className={styles.reviewSubhead}><h2>Records to link</h2><button type="button" className={styles.textButton} onClick={()=>setSelected(selected.length===values.length?[]:values)}>{selected.length===values.length?'Deselect all':'Select all'}</button></div>
  <div className={styles.recordChoices}>{records.map((r,i)=><label key={r.id} className={styles.recordChoice}><input type="checkbox" name="target" value={values[i]} checked={selected.includes(values[i])} onChange={e=>setSelected(current=>e.target.checked?[...current,values[i]]:current.filter(v=>v!==values[i]))}/><span><strong>{r.recipient_name||'Unnamed recipient'}</strong> <span className={styles.status}>{formatSubscription(r)}</span><small>{r.job_title||'Role not specified'} · {r.address||'No mailing address'}</small></span></label>)}</div>
  <div className={styles.reviewSubhead}><h2>Choose a master club</h2><span>{clubs.length} options</span></div>
  <div className={styles.clubChoices}>
   {clubs.length?clubs.map(c=><label key={c.uid} className={styles.clubChoice+(club===c.uid?' '+styles.choiceOn:'')}><input type="radio" name="clubUid" value={c.uid} checked={club===c.uid} onChange={()=>setClub(c.uid)}/><span><strong>{c.club_name}</strong><small>{[c.postcode,c.nation,c.uid].filter(Boolean).join(' · ')}</small>{c.operating_status==='Closed'&&<small style={{color:'#a33',fontWeight:700}}>Closed — digital only</small>}{c.address&&<small>{c.address.replaceAll(' | ', ', ')}</small>}{c.evidence&&<small className={styles.matchEvidence}>{c.evidence}</small>}{c.candidate_rank&&<span className={styles.guessTag}>{c.evidence?.startsWith('Saved ')?'Saved alias':c.candidate_rank===1?'Original suggestion':'Alternative '+(c.candidate_rank-1)}</span>}</span></label>):<p className={styles.muted}>No original suggestions for these records. Search the directory above.</p>}
   {returnRecord&&records[0]?.suggested_club_uid&&<label className={styles.clubChoice}><input type="radio" name="clubUid" value="unlink" checked={club==='unlink'} onChange={()=>setClub('unlink')}/><span><strong>Remove current club link</strong><small>Return this record to the matching queue.</small></span></label>}
  </div>
  <label className={styles.editField}>Review note<input name="reason" required maxLength={500} defaultValue="Manual club match" /></label>
  <p className={styles.small}>The chosen club UID is linked to the selected records. Their original mailing addresses and subscriptions stay the same; closed facilities are excluded from future print.</p>
  {state?.error&&<p className={styles.error} role="alert">{state.error}</p>}
  <button type="submit" className={styles.save} disabled={preview||pending||!selected.length||!club}>{pending?'Saving…':club==='unlink'?'Remove club link':'Link '+selected.length+' record'+(selected.length===1?'':'s')}</button>
 </form>
}
