import type { Company, Founder } from './data';

export type ResearchedCompany = {
  companyId: string;
  name: string;
  profileUrl: string;
  founders: { sourceId: string; key: string; name: string; role: string; sourceUrl: string; keyType: string }[];
};
export type FounderResearch = {
  manifestSha256: string;
  generatedAtUtc: string;
  companyGaps: string[];
  companies: ResearchedCompany[];
};

export function buildFounderCompanies(existing: readonly Company[], research: FounderResearch): Company[] {
  const previous = new Map(existing.map(company => [company.id, company]));
  const aliases = new Map<string, string>();
  for (const company of existing) {
    for (const founder of company.founders) {
      if (founder.sourceFounderKey) aliases.set(`${company.id}|${founder.sourceFounderKey}`, founder.id);
    }
  }

  const sourceCounts = new Map<string, number>();
  for (const company of research.companies) {
    for (const founder of company.founders) sourceCounts.set(founder.sourceId, (sourceCounts.get(founder.sourceId) ?? 0) + 1);
  }

  const seenCompanies = new Set<string>();
  const seenIdentities = new Set<string>();
  const seenRuntimeIds = new Set<string>();
  const result: Company[] = [];
  for (const company of research.companies) {
    if (seenCompanies.has(company.companyId)) throw new Error(`Duplicate researched company ${company.companyId}`);
    seenCompanies.add(company.companyId);
    const old = previous.get(company.companyId);
    const founders: Founder[] = company.founders.map(founder => {
      const key = `${company.companyId}|${founder.key}`;
      if (!founder.key || !founder.name.trim() || !founder.sourceUrl.startsWith('https://') || seenIdentities.has(key)) {
        throw new Error(`Invalid researched identity ${key}`);
      }
      seenIdentities.add(key);
      const id = aliases.get(key) ?? ((sourceCounts.get(founder.sourceId) ?? 0) > 1 ? `${company.companyId}:${founder.sourceId}` : founder.sourceId);
      if (seenRuntimeIds.has(id)) throw new Error(`Duplicate runtime founder ${id}`);
      seenRuntimeIds.add(id);
      return {
        id,
        founderId: founder.sourceId,
        companyId: company.companyId,
        name: founder.name,
        role: founder.role,
        sourceFounderKey: founder.key,
        sourceFounderKeyType: founder.keyType,
        sourceProfileUrl: founder.sourceUrl,
      };
    });
    const previousOrder = new Map(old?.founders.map((founder, index) => [founder.id, index]) ?? []);
    founders.sort((a, b) => (previousOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (previousOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER));
    result.push({
      ...old,
      id: company.companyId,
      name: company.name,
      summary: old?.summary ?? '',
      source: company.profileUrl,
      checked: research.generatedAtUtc.slice(0, 10),
      founders,
    });
  }
  const order = new Map(existing.map((company, index) => [company.id, index]));
  return result.sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) || a.id.localeCompare(b.id));
}
