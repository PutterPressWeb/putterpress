import {redirect} from 'next/navigation';
import {sessionAccount,portalDb} from '../../lib/portal-server';
import {readerMagazines} from '../../lib/reader-portal';
import ReaderShell from '../../components/portal/ReaderShell';
import {ProfileForm} from './ReaderForms';
import ContactPreferencesForm from './ContactForms';
import styles from '../../components/portal/reader.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Your reader account | Putter Press',robots:{index:false,follow:false}};
export default async function Dashboard({searchParams}){
 const account=await sessionAccount();if(!account)redirect('/login');if(account.roles.includes('admin'))redirect('/admin');
 const p=await searchParams,source=['tgb','gk'].includes(p.source)?p.source:'web',db=portalDb(),id=account.user.id;
 const [profile,subs,aff,requests,contact,paid]=await Promise.all([
  db.from('portal_profiles').select('full_name,email,job_title').eq('user_id',id).maybeSingle(),
  db.from('portal_subscriptions').select('magazine,medium,status').eq('user_id',id),
  db.from('portal_reader_affiliations').select('magazine,affiliation_kind').eq('user_id',id),
  db.from('portal_reader_requests').select('magazine,state,request_kind,requested_at').eq('user_id',id).order('requested_at',{ascending:false}).limit(20),
  db.from('portal_reader_contact_preferences').select('account_email_kind,additional_email,additional_email_verified_at,delivery_address,newsletters,job_opportunities,breaking_news,updated_at').eq('user_id',id).maybeSingle(),
  db.from('portal_paid_print_interest').select('magazine,state').eq('user_id',id)
 ]);
 const name=profile.data?.full_name;
 return <ReaderShell title={name?'Welcome, '+name.split(' ')[0]+'.':'Complete your reader profile'} subtitle="One account to manage your subscriptions to The Golf Business and Greenkeeping.">
 {profile.error||subs.error||aff.error||requests.error||contact.error||paid.error?<p className={styles.error}>Some account details could not be loaded. Please refresh the page.</p>:<>
 <section className={styles.card}><h2>{name?'Your details':'Tell us about yourself'}</h2><p className={styles.muted}>Verified login email: {account.user.email}</p><ProfileForm profile={profile.data} source={source} accountEmail={account.user.email}/></section>
 {name&&<>{contact.data?.additional_email&&!contact.data.additional_email_verified_at&&<p className={styles.note}>Please verify your additional email address in Email & communication preferences below.</p>}<h2>Your magazines</h2><div className={styles.grid}>{Object.entries(readerMagazines).map(([m,title])=>{
  const digital=subs.data.find(s=>s.magazine===m&&s.medium==='digital'),print=subs.data.find(s=>s.magazine===m&&s.medium==='print'),pending=requests.data.some(s=>s.magazine===m&&s.state==='pending'),selection=aff.data.find(x=>x.magazine===m);
  return <article className={styles.card+' '+styles.mag} key={m}><div className={styles.magTitle}><h2>{title}</h2></div><div className={styles.body}>
  <p className={styles.muted}>{m==='tgb'?'For club managers and golf business professionals.':'For course managers and greenkeeping professionals.'}</p>
  <div className={styles.row}><strong>{m==='tgb'?'Golf club':'Course / facility'}</strong><span className={styles.badge}>{selection?'Selected':'Not selected'}</span></div>
  <div className={styles.row}><strong>Digital edition</strong><span className={styles.badge}>{digital?.status==='active'?'Subscribed':'Not subscribed'}</span></div>
  <div className={styles.row}><strong>Print edition</strong><span className={styles.badge}>{pending?'Under review':print?.status==='active'?'Confirmed':'Not confirmed'}</span></div>
  {paid.data.some(x=>x.magazine===m&&x.state==='interested')&&<p className={styles.muted}>Paid print interest registered</p>}<p><a className={styles.button} href={'/dashboard/magazines/'+m}>Manage subscription →</a></p></div></article>})}</div><p className={styles.note}>If you already receive a printed magazine, it will continue to be sent to your existing address until a change is approved. Registration alone does not affect your current deliveries.</p><section className={styles.card}><h2>Email &amp; communication preferences</h2><ContactPreferencesForm preferences={contact.data} accountEmail={account.user.email}/></section></>}
 </>}
 </ReaderShell>
}
