import { createElement, useState, type ReactNode } from 'react';
import portraitArtifact from './public-data/founder-portraits.json';
import {
  founderPortraitPresentation,
  resolveFounderPortrait,
  type FounderPortraitIdentity,
} from './founderPortrait';

export type FounderPortraitProps = {
  identity: FounderPortraitIdentity;
  artifact?: unknown;
};

export type FounderPortraitSourceFounder = {
  founderId?: string;
  companyId?: string;
  founderName?: string;
  name?: string;
};

export type FounderPortraitSourceCompany = {
  companyId?: string;
  id?: string;
};

export function FounderPortrait({ identity, artifact = portraitArtifact }: FounderPortraitProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const resolution = resolveFounderPortrait(artifact, identity);
  const presentation = founderPortraitPresentation(resolution, failedImageUrl);

  return (
    <div
      className="founder-portrait"
      role="group"
      aria-label={`Founder portrait for ${identity.founderName}`}
    >
      {presentation.kind === 'image' ? (
        <img
          className="founder-portrait__image"
          src={presentation.imageUrl}
          alt={presentation.alt}
          onError={() => setFailedImageUrl(presentation.imageUrl)}
        />
      ) : (
        <div className="founder-portrait__placeholder" role="img" aria-label={presentation.kind === 'initials' ? presentation.label : ''}>
          <span className="founder-portrait__silhouette" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

export function renderFounderPortrait(
  founderRecord: FounderPortraitSourceFounder,
  companyRecord: FounderPortraitSourceCompany,
): ReactNode {
  const identity: FounderPortraitIdentity = {
    companyId: companyRecord.companyId ?? companyRecord.id ?? founderRecord.companyId ?? '',
    founderName: founderRecord.founderName ?? founderRecord.name ?? '',
    founderId: founderRecord.founderId,
  };
  return createElement(FounderPortrait, { identity });
}
