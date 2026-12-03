import assert from 'node:assert/strict';
import test from 'node:test';
import { createExhibitionLayouts, findBoothTarget } from '../src/exhibition-module/layout';
import { buildExhibitionDirectory, validateHttpUrl } from '../src/exhibition-module/profiles';

test('directory contains all 238 placements with venue labels, table identity, and stable Find targets', () => {
  const records=Array.from({length:238},(_,index)=>({
    id:`directory-${index}`,
    name:`Directory company ${index}`,
    summary:`Summary ${index}`,
    founders:[{id:`founder-${index}`,name:`Founder ${index}`,role:'Founder'}],
    ...(index===7?{venueId:'yc-560'}:{}),
  }));
  const layouts=createExhibitionLayouts(records);
  const entries=buildExhibitionDirectory(layouts);
  assert.equal(entries.length,238);
  assert.deepEqual([...layouts.values()].map(layout=>layout.booths.length),[40,40,158]);
  for(const entry of entries){
    const layout=layouts.get(entry.venueId)!;
    const booth=layout.byCompanyId.get(entry.companyId)!;
    assert.equal(entry.venueLabel,layout.label);
    assert.equal(entry.table,booth.table);
    assert.equal(entry.name,booth.record.name);
    assert.equal(entry.summary,booth.record.summary);
    assert.equal(entry.summaryLabel,booth.record.summaryLabel);
    assert.equal(entry.foundersLabel,booth.record.foundersLabel);
    assert.equal(entry.founders,entry.sourceRecord.founders);
    assert.deepEqual(entry.findTarget,findBoothTarget(booth));
    assert.ok(Object.isFrozen(entry.findTarget)&&Object.isFrozen(entry.findTarget.approach));
  }
  const override=entries.find(entry=>entry.companyId==='directory-7')!;
  assert.equal(override.venueId,'yc-560');
  assert.equal(override.venueLabel,layouts.get('yc-560')!.label);
});

test('directory actions accept only validated HTTP(S) URLs and prefer website over YC profile', () => {
  const layouts=createExhibitionLayouts([
    {id:'valid',name:'Valid',investUrl:' https://invest.example/start ',jobsUrl:'http://jobs.example/open',websiteUrl:'https://site.example/about',ycProfileUrl:'https://www.ycombinator.com/companies/valid'},
    {id:'fallback',name:'Fallback',websiteUrl:'javascript:alert(1)',ycProfileUrl:'https://www.ycombinator.com/companies/fallback'},
    {id:'invalid',name:'Invalid',investUrl:'javascript:alert(1)',jobsUrl:'ftp://jobs.example',websiteUrl:'//evil.example',ycProfileUrl:'https://user:pass@example.com/company',sourceUrl:'https://source.example/company'},
  ]);
  const entries=buildExhibitionDirectory(layouts);
  const valid=entries.find(entry=>entry.companyId==='valid')!;
  assert.equal(valid.actions.invest.href,'https://invest.example/start');
  assert.equal(valid.actions.jobs.href,'http://jobs.example/open');
  assert.deepEqual({status:valid.actions.visit.status,disabled:valid.actions.visit.disabled,href:valid.actions.visit.href,destination:valid.actions.visit.destination},{status:'available',disabled:false,href:'https://site.example/about',destination:'website'});
  const fallback=entries.find(entry=>entry.companyId==='fallback')!;
  assert.equal(fallback.actions.visit.href,'https://www.ycombinator.com/companies/fallback');
  assert.equal(fallback.actions.visit.destination,'yc-profile');
  const invalid=entries.find(entry=>entry.companyId==='invalid')!;
  for(const action of Object.values(invalid.actions)){
    assert.equal(action.status,'unavailable');
    assert.equal(action.disabled,true);
    assert.equal(action.href,undefined);
  }
});

test('missing links remain explicitly unavailable and malformed URL schemes fail closed', () => {
  const entry=buildExhibitionDirectory(createExhibitionLayouts([{id:'empty-links',name:'No links',sourceUrl:'https://source.example/company'}]))[0];
  assert.deepEqual(Object.values(entry.actions).map(action=>[action.status,action.disabled,action.href]),[
    ['unavailable',true,undefined],['unavailable',true,undefined],['unavailable',true,undefined],
  ]);
  for(const value of [undefined,null,'','javascript:alert(1)','data:text/html,hi','ftp://example.com','//evil.example','https://','https://user:pass@example.com','https:\\\\evil.example']){
    assert.equal(validateHttpUrl(value),undefined,String(value));
  }
  assert.equal(validateHttpUrl('http://company.example/path'),'http://company.example/path');
});
