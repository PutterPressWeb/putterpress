import AuthShell from '../../components/portal/AuthShell';
import LoginForm from './LoginForm';
import {portalConfigured} from '../../lib/portal-config';
export const metadata={title:'Log in | Putter Press',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default function LoginPage(){return <AuthShell title="Log in" subtitle="Enter the email address associated with your account."><LoginForm enabled={portalConfigured()}/></AuthShell>}
