import type { Texture } from 'three';

export type FounderGarmentStyle = 'tee' | 'hoodie';

export interface CompanyMerchDesign {
  readonly style: FounderGarmentStyle;
  readonly baseColor: string;
  readonly accentColor: string;
  readonly inkColor: string;
}

export interface FounderMerchOptions {
  companyId: string;
  companyName: string;
  color?: string;
  logoTexture?: Texture;
  printTexture?: Texture;
  style?: FounderGarmentStyle;
}

export interface DeskMerchOptions {
  companyId: string;
  companyName: string;
  width: number;
  depth: number;
  color?: string;
  logoTexture?: Texture;
  printTexture?: Texture;
}
