'use client';
import {useActionState} from 'react';
import {updateDestination} from '../../app/admin/contact/actions';
import {enquiryOptions} from '../../lib/contact-options';
import styles from './portal.module.css';
function RouteForm({item,preview}){
 const [state,save,pending]=useActionState(updateDestination,{});
 const title=enquiryOptions.find(([key])=>key===item.enquiry)?.[1]||item.enquiry;
 return <form action={preview?undefined:save} className={styles.routeForm}><input type="hidden" name="enquiry" value={item.enquiry}/><div><strong>{title}</strong><small>{item.active?'Active':'Disabled'}</small></div><label className={styles.routeInput}><span>Recipient email</span><input type="email" name="recipient" defaultValue={item.recipient||''} maxLength={254} placeholder="mailbox@example.com" disabled={preview}/></label><label className={styles.toggle}><input type="checkbox" name="active" defaultChecked={item.active} disabled={preview}/>Active</label><button type={preview?'button':'submit'} className={styles.save} disabled={preview||pending}>{pending?'Saving…':'Save'}</button>{(state.success||state.error)&&<p className={state.error?styles.error:styles.success} role="status">{state.success||state.error}</p>}</form>
}
export default function ContactRouting({rows,preview=false}){
 return <><div className={styles.pageHeading}><div><p className={styles.kicker}>Website settings</p><h1>Contact routing</h1><p>Manage where enquiries from the public website are delivered.</p></div></div><section className={styles.panel}><h2>Contact form destinations</h2><p className={styles.muted}>Changing a destination affects new enquiries only. Switch a destination off to temporarily stop that enquiry type. Changes are recorded in an audit log.</p><div className={styles.routes}>{rows.map(r=><RouteForm key={r.enquiry} item={r} preview={preview}/>)}</div></section></>
}
