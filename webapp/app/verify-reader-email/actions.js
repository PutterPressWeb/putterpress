'use server';
import {createHash} from 'node:crypto';
import {portalDb} from '../../lib/portal-server';
import {portalConfigured} from '../../lib/portal-config';
export async function verifyEmail(_previous,form){
 const token=form.get('token');
 if(typeof token!=='string'||!(/^[0-9a-f]{64}$/.test(token))||!portalConfigured())return {error:'This verification link is invalid or has expired.'};
 try{const hash=createHash('sha256').update(token).digest('hex');
 const {data,error}=await portalDb().rpc('portal_verify_reader_additional_email',{hashed_token:hash});
 if(error||data!=='verified')return {error:'This verification link is invalid, expired or has already been used. Request a new link in your reader account.'};
 return {success:true};
 }catch{return {error:'Verification could not be completed. Please try again.'};}
}
