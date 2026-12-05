import test from 'node:test';
import assert from 'node:assert/strict';
import { quotaSlots } from '../../lib/lab-capacity.mjs';

test('capacity respects regional cores, family cores, VM slots, and SSD slots', () => {
  const usage = {cores:64,standardbasv2family:63,standardbsv2family:63,standarddsv3family:61,virtualmachines:100,standardssddiskcount:50};
  assert.equal(quotaSlots(usage,'Basic'),31);
  assert.equal(quotaSlots(usage,'Performance'),15);
  assert.equal(quotaSlots({...usage,cores:1},'Basic'),0);
  assert.equal(quotaSlots({...usage,cores:2},'Basic'),1);
  assert.equal(quotaSlots({...usage,virtualmachines:0},'Basic'),0);
  assert.equal(quotaSlots({...usage,standardssddiskcount:1},'Basic'),1);
  assert.equal(quotaSlots({...usage,cores:null},'Basic'),null);
});
