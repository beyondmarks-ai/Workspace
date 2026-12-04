import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {approveRegistration, validApproval} from '../../lib/signup-approval.mjs';
test('Workspace approval binds the verified registration and has a short lifetime', () => {
  process.env.SIGNUP_EMAIL_CONNECTION='only-for-unit-testing';
  const body={action:'signup',email:'test@example.invalid',contactNumber:'+919000000000',idToken:'fixture'};
  const {workspaceApproval, ...approved}=approveRegistration({...body,workspaceApproval:{mac:'discard'}});
  const fingerprint = data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
  assert.equal(validApproval(fingerprint(approved),workspaceApproval),true);
  assert.equal(validApproval(fingerprint({...approved,action:'phone-login'}),workspaceApproval),false);
  assert.equal(validApproval(fingerprint({...approved,email:'other@example.invalid'}),workspaceApproval),false);
  assert.equal(validApproval(fingerprint(approved),{...workspaceApproval,expires:0}),false);
});
