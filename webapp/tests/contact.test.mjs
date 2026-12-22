import test from 'node:test';
import assert from 'node:assert/strict';
import { handleContact } from '../lib/contact-service.js';
import { validateContact, allowedOrigin } from '../lib/contact-validation.js';

const env = {
  CONTACT_ENABLED: 'true', SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SECRET_KEY: 'test-secret', RESEND_API_KEY: 'test-secret',
  CONTACT_FROM: 'Website <form@example.test>', TURNSTILE_SITE_KEY: 'test-site-key',
  TURNSTILE_SECRET_KEY: 'test-secret', CONTACT_ALLOWED_HOSTS: 'putterpress.com,www.putterpress.com',
  CONTACT_RATE_LIMIT_SECRET: 'test-secret-with-at-least-32-characters',
};
const input = { enquiry:'accounts', name:'Test Person', email:'visitor@example.test', message:'Please contact me.', website:'', token:'test-token' };
const request = (body = input, origin = 'https://putterpress.com') => new Request('https://putterpress.com/api/contact', {
  method:'POST', headers:{ 'Content-Type':'application/json', origin }, body:JSON.stringify(body),
});

function mock({ verification = { success:true, hostname:'putterpress.com', action:'contact' }, quota = true, recipient = 'routing@example.test', sendStatus = 200, sendResult = {id:'test-id'} } = {}) {
  const calls = [];
  return {
    calls,
    deps: {
      fetch: async (url, opts) => {
        calls.push([url, JSON.parse(opts.body)]);
        if (url.includes('siteverify')) return Response.json(verification);
        if (url.includes('api.resend.com')) return Response.json(sendResult, {status:sendStatus});
        throw Error('Unexpected request');
      },
      createClient: () => ({
        rpc: async (name, args) => { calls.push([name,args]); return {data:quota}; },
        from: table => ({ select: columns => ({ eq: (field, value) => ({ eq: () => ({
          maybeSingle: async () => { calls.push([table,field,value]); return {data:recipient ? {recipient}:null}; },
        }) }) }) }),
      }),
    },
  };
}

test('disabled form fails closed without contacting providers', async () => {
  const m = mock();
  const result = await handleContact(request(), {}, m.deps);
  assert.equal(result.status,503); assert.equal(m.calls.length,0);
});
test('input validation rejects unknown enquiry, invalid email, bot field, oversized message', () => {
  for (const update of [{enquiry:'fake'}, {email:'bad'}, {email:'name@example.test\nBcc: other@example.test'}, {website:'bot'}, {message:'x'.repeat(5001)}, {token:''}]) {
    assert.equal(validateContact({...input,...update}),null);
  }
  assert.equal(validateContact(input).label,'Accounts & finance');
});
test('origin allowlist requires exact configured HTTPS hostname', () => {
  assert.equal(allowedOrigin('https://www.putterpress.com.evil.test',env.CONTACT_ALLOWED_HOSTS),null);
  assert.equal(allowedOrigin('http://putterpress.com',env.CONTACT_ALLOWED_HOSTS),null);
  assert.equal(allowedOrigin('https://www.putterpress.com',env.CONTACT_ALLOWED_HOSTS),'www.putterpress.com');
});
test('contact routes through private database and sends a plain-text message with reply-to', async () => {
  const m = mock();
  const result = await handleContact(request(),env,m.deps);
  assert.equal(result.status,200);
  assert.equal(m.calls[1][0],'consume_contact_quota');
  assert.match(m.calls[1][1].client_key,/^[a-f0-9]{64}$/);
  assert.deepEqual(m.calls[2],['contact_destinations','enquiry','accounts']);
  const payload = m.calls[3][1];
  assert.deepEqual(payload.to,['routing@example.test']);
  assert.equal(payload.reply_to,input.email);
  assert.match(payload.text,/Please contact me/);
  assert.equal(payload.html,undefined);
  assert.doesNotMatch(JSON.stringify(result),/routing@example/);
});
test('spam verification, hostname and action failure never trigger delivery', async () => {
  for (const verification of [{success:false}, {success:true,hostname:'evil.test',action:'contact'}, {success:true,hostname:'putterpress.com',action:'other'}]) {
    const m = mock({verification});
    assert.equal((await handleContact(request(),env,m.deps)).status,400);
    assert.equal(m.calls.length,1);
  }
});
test('quota enforced before email routing; inactive destination fails closed', async () => {
  const capped = mock({quota:false});
  assert.equal((await handleContact(request(),env,capped.deps)).status,429);
  assert.equal(capped.calls.length,2);
  const inactive = mock({recipient:null});
  assert.equal((await handleContact(request(),env,inactive.deps)).status,503);
  assert.equal(inactive.calls.length,3);
});
test('provider rejection or missing email id cannot return success', async () => {
  for (const opts of [{sendStatus:400}, {sendResult:{}}]) {
    const m = mock(opts);
    assert.equal((await handleContact(request(),env,m.deps)).status,502);
  }
});
test('bad origin, oversized JSON and malformed body fail', async () => {
  const m = mock();
  assert.equal((await handleContact(request(input,'https://evil.test'),env,m.deps)).status,403);
  assert.equal((await handleContact(request({...input,message:'x'.repeat(26000)}),env,m.deps)).status,400);
  assert.equal(m.calls.length,0);
});
