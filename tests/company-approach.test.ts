import test from 'node:test';
import assert from 'node:assert/strict';
import {companyApproachAfterTransition,companyIdForInteraction,companyIdForVenue,consumeCompanyAutoOpenSuppression,shouldAutoOpenCompany} from '../src/company-approach';

const booths=new Map([
  ['one',{companyId:'one',venueId:'iron-works',record:{founders:[{id:'f1'},{sourceFounderKey:'f2'}]}}],
  ['two',{companyId:'two',venueId:'yc-580',record:{founders:[{id:'f3'}]}}],
]);
test('founder and company identities resolve at their actual venue',()=>{
  assert.equal(companyIdForInteraction('company:one',booths),'one');
  assert.equal(companyIdForInteraction('f2',booths),'one');
  assert.equal(companyIdForVenue('f1','yc-580',booths),null);
  assert.equal(companyIdForVenue('f3','yc-580',booths),'two');
});
test('transition suppression consumes stale nearby identities and company approaches dedupe',()=>{
  const reset=companyApproachAfterTransition();
  assert.equal(shouldAutoOpenCompany('one',reset.lastApproachedCompanyId,false,false,reset.suppressNextCompanyAutoOpen),false);
  const consumed=consumeCompanyAutoOpenSuppression(reset,'f1','iron-works',booths);
  assert.equal(consumed.lastApproachedCompanyId,'one');assert.equal(consumed.suppressNextCompanyAutoOpen,false);
  assert.equal(shouldAutoOpenCompany('one','one',false,false,false),false);
  assert.equal(shouldAutoOpenCompany('one',null,false,false,false),true);
});
