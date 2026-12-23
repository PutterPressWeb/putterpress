import {redirect} from 'next/navigation';
import {sessionAccount} from '../../lib/portal-server';
import {adminRouteForRoles} from '../../lib/portal-config';
import AuthShell from '../../components/portal/AuthShell';
import {signOut} from '../login/actions';
import styles from '../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Your dashboard | Putter Press',robots:{index:false,follow:false}};
export default async function Dashboard(){const account=await sessionAccount();if(!account)redirect('/login');const target=adminRouteForRoles(account.roles);if(target)redirect(target);return <AuthShell title="Your account" subtitle="Your account is signed in. Your dashboard is not yet available."><form action={signOut}><button className={styles.primary}>Log out</button></form></AuthShell>}
