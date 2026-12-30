import AuthShell from '../../components/portal/AuthShell';
import {portalConfigured} from '../../lib/portal-config';
import ForgotEmailForm from './ForgotEmailForm';
export const metadata={title:'Forgot your login email? | Putter Press',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default function ForgotEmailPage(){return <AuthShell title="Forgot your login email?" subtitle="We can help you remember which email address you registered with."><ForgotEmailForm enabled={portalConfigured()}/></AuthShell>}
