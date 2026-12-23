import {redirect,notFound} from 'next/navigation';
import {sessionAccount} from '../../../../lib/portal-server';
import {ownDeliveryRecord} from '../../../../lib/reader-records';
import AuthShell from '../../../../components/portal/AuthShell';
import RecordEditor from '../../../../components/portal/RecordEditor';
import {saveOwnRecord} from './actions';
import styles from '../../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Update delivery details | Putter Press',robots:{index:false,follow:false}};
export default async function EditOwnRecord({params,searchParams}){
 const account=await sessionAccount();
 if(!account)redirect('/login');
 const {id}=await params,p=await searchParams;
 const r=await ownDeliveryRecord(account.user.id,id);
 if(!r.data)notFound();
 // Only return form fields explicitly permitted for reader self-service.
 const {recipient_name,job_title,address,postcode,club_name,linked_club_name,magazine,medium,manual_revision_id}=r.data;
 return <AuthShell title="Update delivery details" subtitle="Change the details for your existing subscription.">
  {['saved','unchanged'].includes(p.saved)&&<p className={styles.notebox} role="status">{p.saved==='saved'?'Changes saved.':'No changes needed.'}</p>}
  <RecordEditor key={manual_revision_id||'original'} record={{id,recipient_name,job_title,address,postcode,club_name:linked_club_name||club_name,magazine,medium,manual_revision_id}} action={saveOwnRecord} accountEmail={account.user.email}/>
 </AuthShell>
}
