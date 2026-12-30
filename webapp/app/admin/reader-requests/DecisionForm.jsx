'use client';
import {useActionState,useState} from 'react';
import {decideReader} from './actions';
import styles from '../../../components/portal/portal.module.css';
export default function DecisionForm({request,candidates}){
 const [state,submit,pending]=useActionState(decideReader,{}),[decision,setDecision]=useState('approve');
 return <form action={submit} className={styles.authForm} style={{maxWidth:760}}>
 <input type="hidden" name="id" value={request.id}/>
 <label htmlFor="decision">Decision</label><select className={styles.printSelect} id="decision" name="decision" value={decision} onChange={e=>setDecision(e.target.value)}><option value="approve">Approve request</option><option value="decline">Decline request</option></select>
 {decision==='approve'&&request.request_kind==='claim'&&<fieldset style={{margin:'17px 0',border:'1px solid #dce4dd',borderRadius:7,padding:12}}><legend>Select the independently verified existing mailing record</legend>{candidates.length?candidates.map(c=><label key={c.id} style={{display:'flex',gap:10,padding:'12px 3px',borderBottom:'1px solid #eee',alignItems:'flex-start'}}><input type="radio" name="legacy" value={c.id} required style={{width:18,minHeight:18,marginTop:4,flexShrink:0}}/><span><strong>{c.recipient_name||'Unnamed recipient'}</strong> · {c.job_title||'No role'}<br/><span style={{fontWeight:400}}>{c.club_name||'No club'} · {c.postcode||'No postcode'}<br/>{c.address||'No address'}{c.email?' · '+c.email:''}</span></span></label>):<p>No candidate mailing records. Search by recipient, club or postcode above.</p>}</fieldset>}
 {decision==='approve'&&request.request_kind==='new'&&<><label htmlFor="basis">Approval basis</label><select name="basis" id="basis" className={styles.printSelect}><option value="exception">Administrator-approved copy / exception</option>{request.magazine==='tgb'&&request.club_uid&&<option value="first">Verified first club copy (no existing or unresolved copy)</option>}</select></>}
 {decision==='approve'&&<label style={{display:'flex',gap:9,alignItems:'flex-start',margin:'15px 0'}}><input name="verified" type="checkbox" value="yes" required style={{width:18,minHeight:18,flexShrink:0}}/>I have independently verified the reader, their affiliation, print eligibility and delivery address. I understand this approval changes the effective mailing list.</label>}
 <label htmlFor="reason">Audit reason (required)</label><textarea name="reason" id="reason" required maxLength={500} rows={3} style={{display:'block',width:'100%',padding:12,border:'1px solid #bac9bf',borderRadius:6,margin:'8px 0'}} placeholder="Record the evidence checked and why this decision is appropriate."/>
 {state.error&&<p role="alert" className={styles.error}>{state.error}</p>}<button className={styles.save} disabled={pending||(decision==='approve'&&request.request_kind==='claim'&&!candidates.length)}>{pending?'Saving…':'Save decision'}</button>
 </form>
}
