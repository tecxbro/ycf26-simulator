import assert from 'node:assert/strict';
import test from 'node:test';
import { canonicalYcProfileUrl, normalizePrivateRoster } from '../src/exhibition-module/roster-adapter';

test('private roster adapter joins only supplied sample founders and preserves source fields', () => {
  const records=normalizePrivateRoster({records:[
    {id:'fixture-company-140',slug:'fixture-company-140',name:'fixture-company-140',ycProfileUrl:'https://www.ycombinator.com/companies/fixture-company-140/',venueId:'yc-560',summary:'Unreviewed',summaryState:'generated_factual_paraphrase_unreviewed',founders:[{name:'Fixture Founder 799',sourceUrl:'https://source.example/maria'},{name:'Extra Raw Founder',role:'Founder'}]},
    {slug:'unmatched',name:'Unmatched',founders:[{name:'Unknown'}]},
  ]},[
    {id:'fixture-company-140',ycProfileUrl:'https://www.ycombinator.com/companies/fixture-company-140',source:'https://source.example/fixture-company-140',founders:[{id:'fixture-founder-maria',name:'Fixture Founder 799',role:'Founder/CEO'},{id:'fixture-founder-aryaman',name:'Fixture Founder 151',role:'Founder/CTO'}]},
  ]);
  assert.equal(records[0].id,'fixture-company-140');
  assert.equal(records[0].founders?.length,3);
  assert.equal(records[0].founders?.[0].id,'fixture-founder-maria');
  assert.equal(records[0].founders?.[0].sourceUrl,'https://source.example/maria');
  assert.equal(records[0].founders?.[2].name,'Extra Raw Founder');
  assert.equal(records[0].venueId,'yc-560');
  assert.equal(records[0].summarySourceUrl,undefined);
  assert.equal(records[1].id,'unmatched');
  assert.deepEqual(records[1].founders,[{name:'Unknown'}]);
  const mismatched=normalizePrivateRoster([{id:'fixture-company-140',ycProfileUrl:'https://example.com/fixture-company-140'}],[{id:'fixture-company-140',ycProfileUrl:'https://www.ycombinator.com/companies/fixture-company-140',founders:[{id:'source-id',name:'Source Founder',role:'Founder'}]}]);
  assert.deepEqual(mismatched[0].founders,[]);
});

test('canonical profile URL removes tracking and trailing slash', () => {
  assert.equal(canonicalYcProfileUrl('HTTP://WWW.YCOMBINATOR.COM/companies/fixture-company-140/?utm_source=test#founders'),'https://www.ycombinator.com/companies/fixture-company-140');
  assert.throws(()=>normalizePrivateRoster([{name:'No opaque ID'}]),/missing an id or slug/);
});
