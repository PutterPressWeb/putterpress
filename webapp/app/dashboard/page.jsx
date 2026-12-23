import {redirect} from 'next/navigation';
import {sessionAccount} from '../../lib/portal-server';
import {adminRouteForRoles} from '../../lib/portal-config';
import {ownDeliveryRecords} from '../../lib/reader-records';
import {formatSubscription} from '../../lib/record-review';
import AuthShell from '../../components/portal/AuthShell';
import {signOut} from '../login/actions';
import styles from '../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Your dashboard | Putter Press',robots:{index:false,follow:false}};
export default async function Dashboard(){
 const account=await sessionAccount();if(!account)redirect('/login');
 const target=adminRouteForRoles(account.roles);if(target)redirect(target);
 const r=await ownDeliveryRecords(account.user.id);
 return <AuthShell title="Your account" subtitle="Manage your existing magazine deliveries.">
  {r.error?<p className={styles.error}>Unable to load your delivery details.</p>:r.data?.length?<div className={styles.recordChoices}>{r.data.map(row=><div className={styles.clubChoice} key={row.id}><span><strong>{formatSubscription(row)}</strong><small>{row.linked_club_name||row.club_name||'Club not specified'}</small><small>{row.address||'No postal address'}</small><a className={styles.reviewLink} href={'/dashboard/records/'+row.id}>Edit delivery details →</a></span></div>)}</div>:<p className={styles.notebox}>No verified existing mailing records are linked to your account yet.</p>}
  <form action={signOut}><button className={styles.primary}>Log out</button></form>
 </AuthShell>
}
