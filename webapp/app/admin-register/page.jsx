import AuthShell from '../../components/portal/AuthShell';
import AdminRegisterForm from './AdminRegisterForm';
import {portalConfigured} from '../../lib/portal-config';
export const metadata={title:'Administrator registration | Putter Press',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default function AdminRegisterPage(){
 return <AuthShell title="Administrator registration" subtitle="For invited Putter Press administrators. Enter your approved email address to set up your account."><AdminRegisterForm enabled={portalConfigured()}/></AuthShell>
}
