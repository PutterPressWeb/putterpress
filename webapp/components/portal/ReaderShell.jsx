import {signOut} from '../../app/login/actions';
import styles from './reader.module.css';
export default function ReaderShell({title,subtitle,children}){
 return <div className={styles.page}><header className={styles.header}><a className={styles.logo} href="/"><img src="/assets/logo.svg" alt="" width="50" height="28"/><strong>PUTTER<br/>PRESS</strong></a><div className={styles.nav}><a href="/dashboard">My account</a><form action={signOut}><button>Log out</button></form></div></header><main className={styles.main}><div className={styles.heading}><p>READER ACCOUNT</p><h1>{title}</h1><p>{subtitle}</p></div>{children}</main></div>
}
