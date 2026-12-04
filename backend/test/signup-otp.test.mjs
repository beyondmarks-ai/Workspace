import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { EmailClient } from '@azure/communication-email';
import { forwardAuth } from '../../lib/auth-proxy.mjs';
import { acceptCode, issueCode, sendSignupEmail } from '../../lib/signup-otp.mjs';
import { validRegistrationEmail } from '../../lib/registration-email.mjs';

test('rejects malformed email domains before requesting phone proof or sending mail', async () => {
  for (const domain of ['example..test', '.example.test', 'example.test.', '-example.test', 'a'.repeat(64) + '.test']) {
    await assert.rejects(sendSignupEmail({email: 'qa@' + domain, contactNumber: '+919000000000'}), {signupStatus: 400});
  }
  assert.ok(validRegistrationEmail("o'brien+qa@sub.example.test"));
  assert.ok(validRegistrationEmail('qa@' + 'a'.repeat(63) + '.test'));
});

test('registration binds both contacts, limits guesses and rejects expired or reused codes', async () => {
  process.env.SIGNUP_EMAIL_CONNECTION = 'test-secret';
  process.env.SIGNUP_FIREBASE_PROJECT = 'test-project';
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
  await assert.rejects(sendSignupEmail({...body,idToken:'invalid'}),/Verify your phone/);
  assert.equal(acceptCode(body,stamp).email,email);
  assert.throws(()=>acceptCode(body,stamp));
  const next=issueCode(email,phone,stamp+61000);
  for (let i=0;i<5;i++) assert.throws(()=>acceptCode({...body,challengeId:next.id,emailCode:'000000'},stamp+61000));
  assert.throws(()=>acceptCode({...body,challengeId:next.id,emailCode:next.code},stamp+61000));
});

test('a verified phone and matching email code reach the shared service exactly once', async t => {
  process.env.SIGNUP_EMAIL_CONNECTION = 'endpoint=https://fixture.communication.azure.com;accesskey=dGVzdA==';
  process.env.SIGNUP_EMAIL_FROM = 'sender@example.test';
  process.env.SIGNUP_FIREBASE_PROJECT = 'test-project';
  const {privateKey,publicKey} = await generateKeyPair('RS256');
  const jwk = {...await exportJWK(publicKey),kid:'fixture',alg:'RS256'};
  const contactNumber = '+917' + String(Math.floor(Math.random()*1e9)).padStart(9,'0');
  const email = randomUUID()+'@example.test';
  const token = await new SignJWT({phone_number:contactNumber,auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:'phone'}})
    .setProtectedHeader({alg:'RS256',kid:'fixture'}).setAudience('test-project').setIssuer('https://securetoken.google.com/test-project')
    .setIssuedAt().setExpirationTime('5m').setSubject('fixture-user').sign(privateKey);
  let code, created=0, deliveryFails=true;
  t.mock.method(EmailClient.prototype,'beginSend',async message=>{
    if (deliveryFails) throw new Error('Mail provider unavailable');
    assert.equal(message.recipients.to[0].address,email);
    code = message.content.plainText.match(/\b\d{6}\b/)[0]; return {};
  });
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if (String(url).startsWith('https://www.googleapis.com/')) return Response.json({keys:[jwk]});
    assert.equal(String(url),'https://dashboard.beyondmarks.ai/api/auth');
    const body=JSON.parse(options.body);
    assert.equal(body.email,email); assert.equal(body.contactNumber,contactNumber);
    assert.equal(body.emailCode,undefined); created++;
    return Response.json({user:{name:body.name}},{status:201});
  });
  const post = body=>forwardAuth(new Request('https://beyondmarks.ai/api/auth',{method:'POST',headers:{origin:'https://beyondmarks.ai','content-type':'application/json'},body:JSON.stringify(body)}));
  assert.equal((await post({action:'signup-email',email,contactNumber:'+919999999999',idToken:token})).status,403);
  const now=Date.now();
  const previous=issueCode(email,contactNumber,now-61000);
  assert.equal((await post({action:'signup-email',email,contactNumber,idToken:token})).status,503);
  assert.equal(acceptCode({name:'Test',password:'test-password',email,contactNumber,challengeId:previous.id,emailCode:previous.code}).email,email);
  deliveryFails=false;
  t.mock.method(Date,'now',()=>now+61000);
  const started = await post({action:'signup-email',email,contactNumber,idToken:token});
  assert.equal(started.status,200);
  const {challengeId} = await started.json();
  const details={action:'signup',name:'Test',password:'test-password',email,contactNumber,challengeId};
  assert.equal((await post({...details,emailCode:'000000'})).status,400);
  assert.equal(created,0);
  assert.equal((await post({...details,emailCode:code})).status,201);
  assert.equal((await post({...details,emailCode:code})).status,400);
  assert.equal(created,1);
});
