import {notFound} from 'next/navigation';
import AdminShell from '../../../../components/portal/AdminShell';
import {portalDb,requireAdmin} from '../../../../lib/portal-server';
import {validRecordId} from '../../../../lib/record-review';
import {searchTerm} from '../../../../lib/portal-config';
import {readerMagazines,requestLabels} from '../../../../lib/reader-portal';
import DecisionForm from '../DecisionForm';
import styles from '../../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Review reader request | Putter Press',robots:{index:false,follow:false}};
export default async function Review({params,searchParams}){
 const account=await requireAdmin(),db=portalDb(),{id}=await params,p=await searchParams;if(!validRecordId(id))notFound();
 const res=await db.from('portal_reader_requests').select('*').eq('id',id).maybeSingle();if(res.error||!res.data)notFound();const r=res.data;
 const q=searchTerm(p.q),course=r.course_id?await db.from('portal_course_operations').select('facility_uid,verification_status').eq('id',r.course_id).maybeSingle():{data:null},uid=r.club_uid||course.data?.facility_uid;
 const candidatesQuery=db.from('portal_original_subscriber_list').select('id,recipient_name,email,job_title,club_name,address,postcode,suggested_club_uid').eq('magazine',r.magazine).eq('medium','print');
 if(q.length>=2)candidatesQuery.or(['recipient_name','club_name','postcode','email'].map(k=>k+'.ilike.*'+q+'*').join(','));
 else if(uid)candidatesQuery.eq('suggested_club_uid',uid);
 else candidatesQuery.ilike('recipient_name','%'+searchTerm(r.recipient_name)+'%');
 const [candidates,coverage,prior]=await Promise.all([
  r.request_kind==='claim'&&r.state==='pending'?candidatesQuery.order('recipient_name').limit(80):{data:[],error:null},
  uid?db.from('portal_club_print_coverage').select('*').eq('uid',uid).eq('magazine',r.magazine).maybeSingle():{data:null,error:null},
  db.from('portal_print_requests').select('recipient_name,mailing_address,postcode,state,approval_basis,legacy_subscription_id').eq('user_id',r.user_id).eq('magazine',r.magazine).maybeSingle()
 ]);
 return <AdminShell account={account} active="Reader requests"><div className={styles.pageHeading}><div><a className={styles.reviewLink} href="/admin/reader-requests">← Reader requests</a><p className={styles.kicker} style={{marginTop:16}}>Subscription review</p><h1>{r.recipient_name}</h1><p>{readerMagazines[r.magazine]} · {requestLabels[r.request_kind]}</p></div><span className={styles.status}>{r.state}</span></div>
 <section className={styles.panel}><h2>Reader’s submitted details</h2><p><strong>{r.organisation}</strong> · {r.job_title}</p><p>{r.email}</p><p style={{whiteSpace:'pre-line'}}>{r.mailing_address}{r.postcode?'\n'+r.postcode:''}</p>{r.reader_note&&<p className={styles.notebox}>{r.reader_note}</p>}{r.course_id&&<p className={styles.notebox}>Greenkeeping course identity: {course.data?.verification_status||'Unverified'}. Check that the selected facility represents a separate maintenance operation.</p>}
 {coverage.data&&<p className={styles.notebox}>Linked site coverage: {coverage.data.allocated_print_copies} allocated copy/copies · {coverage.data.unresolved_candidate_records} unresolved candidate(s). These counts are conservative and may include historical deliveries.</p>}
 {prior.data&&<p className={styles.notebox}>Previous approval: {prior.data.recipient_name} · {prior.data.mailing_address} · {prior.data.postcode||''}</p>}
 {r.state==='pending'?<>{r.request_kind==='claim'&&<><h2>Find the existing print delivery</h2><form method="get" className={styles.searchRow}><input name="q" defaultValue={q} placeholder="Search recipient, club or postcode" minLength={2} maxLength={100}/><button className={styles.save}>Search</button></form>{candidates.error&&<p className={styles.error}>Candidate search unavailable. Try again before approving.</p>}<p className={styles.small}>Only administrators can see original mailing records. Verify independently before attaching a subscription; a claimed record cannot be reassigned automatically.</p></>}
 <DecisionForm request={r} candidates={candidates.data||[]}/></>:<><h2>Decision</h2><p>{r.decision_reason}</p><p className={styles.small}>{new Date(r.decided_at).toLocaleString('en-GB')}</p></>}</section>
 </AdminShell>
}
