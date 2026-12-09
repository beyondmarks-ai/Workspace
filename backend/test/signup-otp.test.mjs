import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { EmailClient } from '@azure/communication-email';
import { forwardAuth } from '../../lib/auth-proxy.mjs';
import { acceptCode, issueCode, releaseCode, sendSignupEmail } from '../../lib/signup-otp.mjs';
import { validRegistrationEmail } from '../../lib/registration-email.mjs';

test('rejects malformed email domains before sending mail', async () => {
  for (const domain of ['example..test', '.example.test', 'example.test.', '-example.test', 'a'.repeat(64) + '.test']) {
    await assert.rejects(sendSignupEmail({email: 'qa@' + domain, contactNumber: '+919000000000'}), {signupStatus: 400});
  }
  assert.ok(validRegistrationEmail("o'brien+qa@sub.example.test"));
  assert.ok(validRegistrationEmail('qa@' + 'a'.repeat(63) + '.test'));
});

test('registration binds both contacts, limits guesses and rejects expired or reused codes', async () => {
  process.env.SIGNUP_EMAIL_CONNECTION = 'test-secret';
  process.env.SIGNUP_EMAIL_FROM = 'test@example.test';
  const stamp = Date.now();
  const phone = '+919' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  const email = randomUUID() + '@example.test';
  const {id,code} = issueCode(email,phone,stamp);
  const body = {name:'Test',password:'example-pass',email,contactNumber:phone,challengeId:id,emailCode:code};
  assert.throws(()=>issueCode(email,phone,stamp+1000),/wait/);
  assert.throws(()=>acceptCode({...body,email:'other@example.test'},stamp));
  assert.throws(()=>acceptCode({...body,contactNumber:'+918888888888'},stamp));
  assert.throws(()=>acceptCode(body,stamp+601000));
  assert.throws(()=>acceptCode({...body,emailCode:'000000'},stamp));
  assert.equal(acceptCode(body,stamp).email,email);
  assert.throws(()=>acceptCode(body,stamp));
  const next=issueCode(email,phone,stamp+61000);
  releaseCode(id);
  assert.throws(()=>acceptCode(body,stamp+61000));
  for (let i=0;i<5;i++) assert.throws(()=>acceptCode({...body,challengeId:next.id,emailCode:'000000'},stamp+61000));
  assert.throws(()=>acceptCode({...body,challengeId:next.id,emailCode:next.code},stamp+61000));
});

test('confirmed email delivery and a matching code reach the shared service without phone proof exactly once', async t => {
  process.env.SIGNUP_EMAIL_CONNECTION = 'endpoint=https://fixture.communication.azure.com;accesskey=dGVzdA==';
  process.env.SIGNUP_EMAIL_FROM = 'sender@example.test';
  const contactNumber = '+917' + String(Math.floor(Math.random()*1e9)).padStart(9,'0');
  const email = randomUUID()+'@example.test';
  let code, created=0, deliveryFails=true;
  t.mock.method(EmailClient.prototype,'beginSend',async message=>{
    assert.equal(message.senderAddress,'DoNotReply@verify.beyondmarks.ai');
    assert.equal(message.recipients.to[0].address,email);
    assert.equal(message.disableUserEngagementTracking,true);
    assert.equal(message.content.subject,'Verify your Beyond Marks Academy email');
    code = message.content.plainText.match(/\b\d{6}\b/)[0];
    assert.ok(message.content.plainText.includes(`\n${code}\n`));
    assert.ok(message.content.html.includes(`<strong>${code}</strong>`));
    assert.doesNotMatch(message.content.html,/<(?:a|img)\b/i);
    return { pollUntilDone: async () => ({ status: deliveryFails ? 'Failed' : 'Succeeded' }) };
  });
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(String(url),'https://dashboard.beyondmarks.ai/api/auth');
    const body=JSON.parse(options.body);
    assert.equal(body.email,email); assert.equal(body.contactNumber,contactNumber);
    assert.equal(body.emailCode,undefined); assert.equal(body.idToken,undefined); created++;
    return Response.json({user:{name:body.name}},{status:201});
  });
  const post = body=>forwardAuth(new Request('https://beyondmarks.ai/api/auth',{method:'POST',headers:{origin:'https://beyondmarks.ai','content-type':'application/json'},body:JSON.stringify(body)}));
  assert.equal((await post({action:'signup-email',email,contactNumber:'bad-number'})).status,400);
  const now=Date.now();
  const previous=issueCode(email,contactNumber,now-61000);
  assert.equal((await post({action:'signup-email',email,contactNumber})).status,503);
  assert.equal(acceptCode({name:'Test',password:'test-password',email,contactNumber,challengeId:previous.id,emailCode:previous.code}).email,email);
  deliveryFails=false;
  t.mock.method(Date,'now',()=>now+61000);
  const started = await post({action:'signup-email',email,contactNumber});
  assert.equal(started.status,200);
  const {challengeId} = await started.json();
  const details={action:'signup',name:'Test',password:'test-password',email,contactNumber,challengeId};
  assert.equal((await post({...details,emailCode:'000000'})).status,400);
  assert.equal(created,0);
  assert.equal((await post({...details,emailCode:code,idToken:'legacy-value-is-ignored'})).status,201);
  assert.equal((await post({...details,emailCode:code})).status,400);
  assert.equal(created,1);
});

test('an unverified phone cannot throttle other email addresses, but IP and recipient limits still hold', async t => {
  process.env.SIGNUP_EMAIL_CONNECTION = 'endpoint=https://fixture.communication.azure.com;accesskey=dGVzdA==';
  process.env.SIGNUP_EMAIL_FROM = 'sender@example.test';
  let sends = 0;
  t.mock.method(EmailClient.prototype,'beginSend',async () => {
    sends++;
    return { pollUntilDone: async () => ({ status: 'Succeeded' }) };
  });
  const ip = '2001:db8::' + randomUUID().slice(0,4);
  const contactNumber = '+919000000000';
  const recipient = () => randomUUID() + '@example.test';
  const email = recipient();
  await sendSignupEmail({ email, contactNumber },ip);
  await assert.rejects(sendSignupEmail({ email, contactNumber:'+918000000000' },ip),{ signupStatus:429 });
  for (let i=0; i<19; i++) await sendSignupEmail({ email:recipient(), contactNumber },ip);
  await assert.rejects(sendSignupEmail({ email:recipient(), contactNumber },ip),{ signupStatus:429 });
  assert.equal(sends,20);
});
