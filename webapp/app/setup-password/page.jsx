import AuthShell from '../../components/portal/AuthShell';
import SetupForm from './SetupForm';
export const metadata={title:'Set your password | Putter Press',robots:{index:false,follow:false},referrer:'no-referrer'};
export default function SetupPage(){return <AuthShell title="Set your password" subtitle="Choose a password for your Putter Press account."><SetupForm/></AuthShell>}
