import {notFound} from 'next/navigation';
import {portalDb,requireAdmin} from '../../../../lib/portal-server';
import {recordFields,validRecordId} from '../../../../lib/record-review';
import AdminShell from '../../../../components/portal/AdminShell';
import RecordEditor from '../../../../components/portal/RecordEditor';
import {saveRecord} from './actions';
import styles from '../../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Edit subscriber | Putter Press',robots:{index:false,follow:false}};
export default async function EditSubscriber({params,searchParams}){
 const account=await requireAdmin(),{id}=await params,p=await searchParams;
 if(!validRecordId(id))notFound();
 const db=portalDb();
 const [effective,original,history]=await Promise.all([
  db.from('portal_original_subscriber_list').select(recordFields).eq('id',id).maybeSingle(),
  db.from('portal_legacy_subscriptions').select('recipient_name,email,club_name,job_title,address,postcode,source_sheet,source_row,club_match_status').eq('id',id).maybeSingle(),
  db.from('portal_legacy_record_edits').select('id,changed_at,reason,actor_id,revision_no').eq('legacy_subscription_id',id).order('revision_no',{ascending:false}).limit(20)
 ]);
 if(effective.error||original.error||history.error)return <AdminShell account={account} active="Users & subscribers"><p className={styles.error}>Unable to load this subscriber.</p></AdminShell>;
 if(!effective.data||!original.data)notFound();
 const r=effective.data,o=original.data,h=history.data||[];
 const actors=[...new Set(h.map(x=>x.actor_id))];
 const [club,admins]=await Promise.all([r.suggested_club_uid?db.from('portal_facilities').select('club_name,postcode,operating_status').eq('uid',r.suggested_club_uid).maybeSingle():Promise.resolve({data:null}),actors.length?db.from('portal_admin_invites').select('display_name,user_id').in('user_id',actors):Promise.resolve({data:[]})]);
 const names=new Map((admins.data||[]).map(a=>[a.user_id,a.display_name]));
 return <AdminShell account={account} active="Users & subscribers"><div className={styles.pageHeading}><div><a href="/admin/subscribers?source=original" className={styles.reviewLink}>← Users & subscribers</a><h1>Edit subscriber</h1><p>Update delivery details without modifying the imported mailing record.</p></div></div><section className={styles.panel}>
  {['saved','unchanged','match'].includes(p.saved)&&<p className={styles.notebox} role="status">{p.saved==='unchanged'?'No changes needed.':p.saved==='match'?'Club link updated.':'Changes saved.'}</p>}
  <div className={styles.reviewSubhead}><div><h2>{r.recipient_name||'Unnamed recipient'}</h2><p className={styles.small}>{r.club_match_status||'Unmatched'}{club.data?' · '+club.data.club_name+' · '+club.data.postcode:r.suggested_club_uid?' · '+r.suggested_club_uid:''}</p></div><a className={styles.reviewLink} href={'/admin/matching?record='+id}>{r.suggested_club_uid?'Review club match':'Match to club'} →</a></div>
  {club.data?.operating_status==='Closed'&&<p className={styles.error}>Closed facility — original record retained, future print excluded. Digital only.</p>}
  <RecordEditor key={r.manual_revision_id||'original'} record={r} action={saveRecord} admin/>
  <details className={styles.historyDetails}><summary>Original imported record</summary><dl>{[['Recipient',o.recipient_name],['Email',o.email],['Club / organisation',o.club_name],['Job title',o.job_title],['Original mailing address',o.address],['Postcode',o.postcode],['Original club status',o.club_match_status],['Source',o.source_sheet+' · row '+o.source_row]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'—'}</dd></div>)}</dl></details>
  <details className={styles.historyDetails}><summary>Change history ({h.length}{h.length===20?'+':''})</summary>{h.length?h.map(e=><div key={e.id} className={styles.historyRow}><strong>{names.get(e.actor_id)||'Reader'}</strong> · {new Date(e.changed_at).toLocaleString('en-GB',{timeZone:'Europe/London'})}<p>{e.reason}</p></div>):<p className={styles.small}>No manual corrections yet.</p>}</details>
 </section></AdminShell>
}
