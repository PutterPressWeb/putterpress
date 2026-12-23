import AdminShell from '../../components/portal/AdminShell';
import DashboardView from '../../components/portal/DashboardView';
import {portalDb, requireAdmin} from '../../lib/portal-server';
import styles from '../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Administration | Putter Press',robots:{index:false,follow:false}};
export default async function Admin(){const account=await requireAdmin();const result=await portalDb().rpc('portal_admin_summary',{actor:account.user.id});return <AdminShell active="Overview" account={account}>{result.error||!result.data?<p className={styles.error}>The dashboard could not load. Please try again.</p>:<DashboardView summary={result.data}/>}</AdminShell>}
