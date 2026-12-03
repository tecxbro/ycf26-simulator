import { isSupportedEmbeddedRasterImage } from './local-raster-asset';

export type FounderPortraitIdentity = { companyId: string; founderName: string; founderId?: string };
export type FounderPortraitUnavailableReason =
  | 'invalid-identity'
  | 'invalid-artifact'
  | 'record-not-found'
  | 'ambiguous-record'
  | 'identity-mismatch'
  | 'portrait-unavailable'
  | 'invalid-photo-url'
  | 'invalid-asset-path'
  | 'permission-unverified'
  | 'identity-unverified';
export type FounderPortraitResolution =
  | { status: 'available'; identity: FounderPortraitIdentity; imageUrl: string; alt: string; initials: string }
  | { status: 'unavailable'; identity: FounderPortraitIdentity; reason: FounderPortraitUnavailableReason; initials: string };
export type FounderPortraitPresentation =
  | { kind: 'image'; imageUrl: string; alt: string }
  | { kind: 'initials'; initials: string; label: string; reason: FounderPortraitUnavailableReason | 'image-load-failed' };

type RecordValue = Record<string, unknown>;
function asObject(value: unknown): RecordValue | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as RecordValue : null;
}
function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value !== value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.length > 0 && !url.username && !url.password;
  } catch {
    return false;
  }
}
function isLocalFounderPortraitAssetPath(value: unknown): value is string {
  return typeof value === 'string' && /^\/founder-portraits\/[a-z0-9][a-z0-9_-]*\.(?:png|jpe?g|webp)$/i.test(value);
}
function isUserDirectedDisplayInstruction(value: unknown): boolean {
  const instruction = asObject(value);
  return instruction?.kind === 'user-directed-display' &&
    instruction.scope === 'public-preview' &&
    typeof instruction.sourceMessageId === 'string' &&
    typeof instruction.source === 'string';
}
function isOfficialFounderProfileUrl(value: unknown): boolean {
  if (!isHttpsUrl(value)) return false;
  const url = new URL(value);
  return url.hostname === 'www.ycombinator.com' &&
    /^\/founders\/[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(url.pathname) &&
    !url.search && !url.hash && !url.port;
}
function isOfficialCompanyProfileUrl(value: unknown): boolean {
  if (!isHttpsUrl(value)) return false;
  const url = new URL(value);
  return url.hostname === 'www.ycombinator.com' &&
    /^\/companies\/[a-z0-9-]+$/i.test(url.pathname) &&
    !url.search && !url.hash && !url.port;
}
function isAvatarCandidateUrl(value: unknown): boolean {
  if (!isHttpsUrl(value)) return false;
  const url = new URL(value);
  return /^\/avatars\/[a-f0-9]{40}\.jpg$/i.test(url.pathname) &&
    !url.search && !url.hash && !url.port;
}
function isSameYcAvatar(value: unknown, candidate: string): boolean {
  if (!isHttpsUrl(value)) return false;
  const source = new URL(value);
  const avatar = new URL(candidate);
  return source.origin === avatar.origin && source.pathname === avatar.pathname;
}
function initialsFor(name: unknown): string {
  if (typeof name !== 'string') return '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  if (parts.length === 1) return Array.from(parts[0]!).slice(0, 2).join('').toLocaleUpperCase();
  return `${Array.from(parts[0]!)[0]}${Array.from(parts.at(-1)!)[0]}`.toLocaleUpperCase();
}
function initialsFromRecord(record: RecordValue, name: string): string {
  const fallback = asObject(record.fallback);
  const initials = fallback?.initials;
  return fallback?.genderInference === false && typeof initials === 'string' && /^[\p{L}\p{N}]{1,4}$/u.test(initials)
    ? initials
    : initialsFor(name);
}
function unavailable(identity: FounderPortraitIdentity, reason: FounderPortraitUnavailableReason, initials = initialsFor(identity.founderName)): FounderPortraitResolution {
  return { status: 'unavailable', identity, reason, initials };
}

export function resolveFounderPortrait(artifact: unknown, identity: FounderPortraitIdentity): FounderPortraitResolution {
  if (!identity || typeof identity !== 'object') {
    return unavailable({ companyId: '', founderName: '' }, 'invalid-identity', '');
  }
  if (typeof identity.companyId !== 'string' || !identity.companyId.trim() || typeof identity.founderName !== 'string' || !identity.founderName.trim()) {
    return unavailable(identity, 'invalid-identity');
  }
  const root = asObject(artifact);
  if (root?.schemaVersion !== 1 || !Array.isArray(root.records)) return unavailable(identity, 'invalid-artifact');
  const matches = root.records.filter(item => {
    const record = asObject(item);
    if (identity.founderId) return record?.founderId === identity.founderId && record.companyId === identity.companyId;
    return record?.companyId === identity.companyId && record.founderName === identity.founderName;
  });
  if (!matches.length) return unavailable(identity, 'record-not-found');
  if (matches.length !== 1) return unavailable(identity, 'ambiguous-record');
  const record = asObject(matches[0]);
  if (!record || record.founderName !== identity.founderName || record.companyId !== identity.companyId) return unavailable(identity, 'identity-mismatch');
  const initials = initialsFromRecord(record, identity.founderName);
  const portrait = asObject(record.portrait);
  const localAssetPath = portrait?.assetPath;
  const localAssetIdentitySource = asObject(record.identitySource);
  if (
    (isLocalFounderPortraitAssetPath(localAssetPath) || isSupportedEmbeddedRasterImage(localAssetPath)) &&
    portrait?.canDisplay === true &&
    portrait?.allowedUseVerified === true &&
    portrait?.permissionBasis === 'owner-authorized-game-asset' &&
    isOfficialCompanyProfileUrl(localAssetIdentitySource?.companyProfileUrl) &&
    isOfficialFounderProfileUrl(localAssetIdentitySource?.founderProfileUrl)
  ) {
    return { status: 'available', identity, imageUrl: localAssetPath, alt: `Profile image associated with ${identity.founderName}`, initials };
  }
  const candidatePhotoUrl = portrait?.candidatePhotoUrl;
  if (typeof candidatePhotoUrl !== 'string' || !candidatePhotoUrl) return unavailable(identity, 'portrait-unavailable', initials);
  if (!isHttpsUrl(candidatePhotoUrl)) return unavailable(identity, 'invalid-photo-url', initials);
  const assetPath = portrait?.assetPath;
  if (assetPath !== undefined && assetPath !== null && !isLocalFounderPortraitAssetPath(assetPath)) return unavailable(identity, 'invalid-asset-path', initials);
  const userDirected = isUserDirectedDisplayInstruction(portrait?.displayInstruction);
  if (userDirected && (!isAvatarCandidateUrl(candidatePhotoUrl) || !isLocalFounderPortraitAssetPath(assetPath))) {
    return unavailable(identity, 'permission-unverified', initials);
  }
  if (userDirected && (portrait?.allowedUseVerified !== false || portrait.permittedUseEvidenceUrl !== null)) {
    return unavailable(identity, 'permission-unverified', initials);
  }
  if (portrait?.canDisplay !== true || (!userDirected && (portrait?.allowedUseVerified !== true || !isHttpsUrl(portrait?.permittedUseEvidenceUrl)))) {
    return unavailable(identity, 'permission-unverified', initials);
  }
  const source = asObject(record.identitySource);
  const identityMatch = asObject(portrait.identityMatch);
  const association = asObject(portrait.imageAssociationEvidence);
  const imageAltText = association?.imageAltText;
  const fullNameImageAlt = typeof imageAltText === 'string' &&
    imageAltText.startsWith(`${identity.founderName}, Founder of `) &&
    Boolean(imageAltText.slice(`${identity.founderName}, Founder of `.length).trim());
  if (
    !isHttpsUrl(source?.companyProfileUrl) || source?.companyProfileHttpStatus !== 200 ||
    !isHttpsUrl(source?.founderProfileUrl) || source?.founderProfileHttpStatus !== 200 ||
    (userDirected && (!isOfficialCompanyProfileUrl(source?.companyProfileUrl) || !isOfficialFounderProfileUrl(source?.founderProfileUrl))) ||
    portrait.sourcePageUrl !== source.founderProfileUrl ||
    identityMatch?.confidenceLevel !== 'high' ||
    identityMatch.imageContentVisuallyVerified !== true ||
    (userDirected && identityMatch.faceMatchingPerformed !== false) ||
    association?.matchType !== 'founder-profile-image-alt' ||
    !fullNameImageAlt ||
    (userDirected && association.sourcePageImageSrc !== undefined && !isSameYcAvatar(association.sourcePageImageSrc, candidatePhotoUrl))
  ) {
    return unavailable(identity, 'identity-unverified', initials);
  }
  return {
    status: 'available',
    identity,
    imageUrl: isLocalFounderPortraitAssetPath(assetPath) ? assetPath : candidatePhotoUrl,
    alt: `Profile image associated with ${identity.founderName}`,
    initials,
  };
}

export function founderPortraitPresentation(resolution: FounderPortraitResolution, failedImageUrl?: string | null): FounderPortraitPresentation {
  if (resolution.status === 'available' && failedImageUrl !== resolution.imageUrl) {
    return { kind: 'image', imageUrl: resolution.imageUrl, alt: resolution.alt };
  }
  return {
    kind: 'initials',
    initials: resolution.initials,
    label: `Photo unavailable for ${resolution.identity.founderName}`,
    reason: resolution.status === 'available' ? 'image-load-failed' : resolution.reason,
  };
}
