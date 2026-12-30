import AuthShell from '../../components/portal/AuthShell';
import VerifyForm from './VerifyForm';
export const metadata={title:'Verify your additional email | Putter Press',robots:{index:false,follow:false},referrer:'no-referrer'};
export default function VerifyPage(){return <AuthShell title="Verify your email" subtitle="Confirm your additional Putter Press contact address."><VerifyForm/></AuthShell>}
