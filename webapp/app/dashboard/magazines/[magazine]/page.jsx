import {redirect,notFound} from 'next/navigation';
import {sessionAccount,portalDb} from '../../../../lib/portal-server';
import {searchTerm} from '../../../../lib/portal-config';
import {readerMagazines,requestLabels} from '../../../../lib/reader-portal';
import ReaderShell from '../../../../components/portal/ReaderShell';
import {DirectoryChoice,OtherChoice,IndependentChoice,DigitalForm,PrintForm,PaidPrintForm} from '../../ReaderForms';
import styles from '../../../../components/portal/reader.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Manage your subscription | Putter Press',robots:{index:false,follow:false}};
export default async function MagazinePage({params,searchParams}){
 const {magazine:m}=await params;if(!Object.hasOwn(readerMagazines,m))notFound();
 const user=await sessionAccount();if(!user)redirect('/login');if(user.roles.includes('admin'))redirect('/admin');
 const p=await searchParams,db=portalDb(),id=user.user.id,title=readerMagazines[m],tgb=m==='tgb',q=searchTerm(p.q);
 const [profile,aff,subs,requests,delivery,paid]=await Promise.all([
 db.from('portal_profiles').select('full_name,job_title').eq('user_id',id).maybeSingle(),
 db.from('portal_reader_affiliations').select('*').eq('user_id',id).eq('magazine',m).maybeSingle(),
 db.from('portal_subscriptions').select('medium,status').eq('user_id',id).eq('magazine',m),
 db.from('portal_reader_requests').select('id,request_kind,state,requested_at').eq('user_id',id).eq('magazine',m).order('requested_at',{ascending:false}).limit(20),
 db.from('portal_print_requests').select('recipient_name,mailing_address,postcode,state').eq('user_id',id).eq('magazine',m).maybeSingle(),
 db.from('portal_paid_print_interest').select('state').eq('user_id',id).eq('magazine',m).maybeSingle()
 ]);
 if(!profile.data&&!profile.error)redirect('/dashboard?source='+m);
 if([profile,aff,subs,requests,delivery,paid].some(r=>r.error))return <ReaderShell title={title} subtitle="Manage your subscription"><p className={styles.error}>Unable to load subscription details. Please try again.</p></ReaderShell>;
 const a=aff.data,digital=subs.data.find(s=>s.medium==='digital')?.status==='active',active=subs.data.find(s=>s.medium==='print')?.status==='active',pending=requests.data.some(r=>r.state==='pending');
 const table=tgb?'portal_club_directory_original_snapshot':'portal_course_operations',key=tgb?'uid':'id',nameKey=tgb?'club_name':'name';
 let selected=null,results=[];
 if(a?.affiliation_kind==='directory'){const r=await db.from(table).select(key+','+nameKey+',postcode'+(tgb?'':',facility_uid')).eq(key,tgb?a.club_uid:a.course_id).maybeSingle();selected=r.data;}
 let searchError=false;
 if(q.length>=2){const r=await db.from(table).select(key+','+nameKey+',postcode').or(nameKey+'.ilike.*'+q+'*,postcode.ilike.*'+q+'*').order(nameKey).limit(30);results=r.data||[];searchError=!!r.error;}
 const facility=tgb?a?.club_uid:selected?.facility_uid;
 let firstCopyAvailable=!!a&&a.affiliation_kind!=='independent', copyAllocated=false;

 if(facility){
  const [coverage,site]=await Promise.all([db.from('portal_print_mailing_candidates').select('delivery_id',{head:true,count:'exact'}).eq('magazine',m).eq('club_uid',facility),db.from('portal_facilities').select('operating_status').eq('uid',facility).maybeSingle()]);
  firstCopyAvailable=firstCopyAvailable&&!coverage.error&&!site.error&&coverage.count===0&&site.data?.operating_status!=='Closed';
  copyAllocated=!coverage.error&&!site.error&&coverage.count>0&&site.data?.operating_status!=='Closed';
 }
 const label=tgb?'golf club':'course or facility';
 return <ReaderShell title={title} subtitle={'Find your '+label+' and manage your magazine preferences.'}>
 <a className={styles.back} href="/dashboard">← My account</a>
 <section className={styles.card}><h2>Your {label}</h2>
 {a?<div className={styles.note}><strong>{selected?selected[nameKey]:a.affiliation_kind==='missing'?a.other_name:'Independent / unaffiliated'}</strong>{selected?.postcode||a.other_postcode?' · '+(selected?.postcode||a.other_postcode):''}<div>{a.affiliation_kind==='missing'?'Not yet matched to the directory.':'Your selected affiliation; changing it does not transfer an existing print entitlement.'}</div></div>:<p className={styles.muted}>Search by name or postcode. {tgb?'Select your club from the original union-based master directory.':'Select the course or facility maintained by your team, rather than a club that only plays there.'}</p>}
 <details open={!a||!!q}><summary>{a?'Change selection':'Find my '+label}</summary>
 <form method="get" className={styles.form}><label htmlFor="find">Name or postcode</label><div className={styles.search}><input id="find" name="q" defaultValue={q} placeholder={tgb?'e.g. Walton Heath':'e.g. St Andrews'} minLength={2} maxLength={100}/><button className={styles.button}>Search</button></div></form>
 {searchError?<p className={styles.error}>Search unavailable. Try again.</p>:q.length>=2?<div className={styles.results}>{results.length?results.map(r=><div className={styles.result} key={r[key]}><div><strong>{r[nameKey]}</strong><small>{r.postcode||'Postcode not listed'}{!tgb?' · Course identity to be verified':''}</small></div><DirectoryChoice magazine={m} selection={r[key]}/></div>):<p className={styles.empty}>No matches. Try a shorter name or postcode.</p>}{results.length===30&&<p className={styles.muted}>Showing the first 30 matches; refine your search if needed.</p>}</div>:null}
 <details><summary>My {label} isn't listed</summary><OtherChoice magazine={m}/></details><IndependentChoice magazine={m}/>
 </details></section>
 <div className={styles.grid}><section className={styles.card}><h2>Digital edition</h2><div className={styles.badge}>{digital?'Subscribed':'Not subscribed'}</div><p className={styles.muted}>Receive the digital edition free by email. There’s no limit to the number of people at a club or course who can subscribe.</p><DigitalForm magazine={m} active={digital}/></section>
 <section className={styles.card}><h2>Print edition</h2>{!active&&!pending&&copyAllocated&&<div className={styles.note}><strong>A complimentary print copy is already allocated to your {label}.</strong><p>You can still receive the digital edition free of charge or register your interest in a paid printed subscription. If you believe you should receive the existing complimentary copy, submit a claim below and we’ll review it.</p></div>}<div className={styles.paidOffer}><h3>Would you like your own printed copy?</h3><p>We encourage everyone who wants an additional printed copy to take out a paid subscription. Register your interest now and we'll keep you informed about subscription options.</p><PaidPrintForm magazine={m} interested={paid.data?.state==='interested'}/><p className={styles.muted}>No payment is taken at this stage.</p><p>Extra complimentary copies are only available at the discretion of the Editor. <a href="/#contact">Please contact us to apply.</a></p></div><h3>Manage a complimentary print delivery</h3><div className={styles.badge}>{pending?'Awaiting review':active?'Confirmed':'Not confirmed'}</div>
 {active&&delivery.data&&<><p><strong>{delivery.data.recipient_name}</strong></p><p className={styles.address}>{delivery.data.mailing_address}{delivery.data.postcode?'\n'+delivery.data.postcode:''}</p></>}
 {pending?<p className={styles.note}>We have your request. Your existing mailing arrangements are unchanged while we review it.</p>:a?<PrintForm magazine={m} profile={profile.data} active={active} delivery={active?delivery.data:null} firstCopyAvailable={firstCopyAvailable} claimLabel={copyAllocated?'Claim the existing complimentary print copy':undefined}/>:<p className={styles.note}>Select your club or course above before requesting or confirming a printed copy.</p>}
 <p className={styles.muted}>One standard complimentary print copy is available per eligible club or course operation, subject to verification. Closed facilities are digital only. If you have moved club or course, tell us in the request note.</p></section></div>
 {requests.data.length>0&&<section className={styles.card}><h2>Print request history</h2>{requests.data.map(r=><div className={styles.history} key={r.id}><div><strong>{requestLabels[r.request_kind]}</strong><div className={styles.muted}>{new Date(r.requested_at).toLocaleDateString('en-GB')}</div></div><span className={styles.badge}>{r.state==='pending'?'Awaiting review':r.state==='approved'?'Approved':'Declined'}</span></div>)}</section>}
 </ReaderShell>;
}
