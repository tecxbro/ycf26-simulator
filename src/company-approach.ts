export type CompanyBoothIndex=ReadonlyMap<string,{companyId:string;venueId:string;record:{founders:readonly Readonly<Record<string,unknown>>[]}}>;
export type CompanyApproachRefs={lastApproachedCompanyId:string|null;suppressNextCompanyAutoOpen:boolean};

export function companyIdForInteraction(id:string|null,booths:CompanyBoothIndex):string|null{
  if(!id)return null;
  if(id.startsWith('company:')){const companyId=id.slice('company:'.length);return booths.has(companyId)?companyId:null;}
  for(const booth of booths.values())if(booth.record.founders.some(founder=>founder.id===id||founder.sourceFounderKey===id))return booth.companyId;
  return null;
}
export function companyIdForVenue(id:string|null,venueId:string,booths:CompanyBoothIndex):string|null{
  const companyId=companyIdForInteraction(id,booths);return companyId&&booths.get(companyId)?.venueId===venueId?companyId:null;
}
export function companyApproachAfterTransition():CompanyApproachRefs{return {lastApproachedCompanyId:null,suppressNextCompanyAutoOpen:true};}
export function consumeCompanyAutoOpenSuppression(refs:CompanyApproachRefs,id:string|null,venueId:string,booths:CompanyBoothIndex):CompanyApproachRefs{
  if(!refs.suppressNextCompanyAutoOpen)return refs;
  return {lastApproachedCompanyId:companyIdForVenue(id,venueId,booths),suppressNextCompanyAutoOpen:false};
}
export function shouldAutoOpenCompany(companyId:string|null,lastApproachedCompanyId:string|null,arriving:boolean,modalOpen:boolean,suppressed:boolean):boolean{
  return !!companyId&&companyId!==lastApproachedCompanyId&&!arriving&&!modalOpen&&!suppressed;
}
