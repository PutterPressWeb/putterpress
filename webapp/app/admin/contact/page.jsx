import AdminShell from '../../../components/portal/AdminShell';
import ContactRouting from '../../../components/portal/ContactRouting';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import styles from '../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Contact routing | Putter Press',robots:{index:false,follow:false}};
export default async function ContactPage(){const account=await requireAdmin();const r=await portalDb().from('contact_destinations').select('enquiry,recipient,active').order('enquiry');return <AdminShell account={account} active="Contact routing">{r.error?<p className={styles.error}>Unable to load contact destinations.</p>:<ContactRouting rows={r.data}/>}</AdminShell>}
