// Response types for embedded API

import type { AIChatConfig } from "./agent.js";
import type {
  AppearanceConfig,
  CompanionAppConfig,
  ConfigureFeaturesConfig,
  ConsentConfig,
  LocaleConfig,
  NetworkConfig,
  UIConfig,
} from "./config.js";
import type { EmbeddedInterviewDetails } from "./generated/interview-details.js";

export interface UserInfo {
  id: string;
  email: string;
  name?: string;
  [key: string]: unknown;
}

export interface AuthResponse {
  user: UserInfo;
}

export interface CreateInteractionResponse {
  id: string;
  createdAt: string;
  status?: string;
}

export interface EmbeddedTemplate {
  id: string;
  name: string;
  description?: string;
  templateType?: "built-in" | "custom" | "schema-driven";
  language: {
    code: string;
    name: string;
    locale?: string;
    localName?: string;
  };
  outputLanguages?: Array<{
    code: string;
    name: string;
    locale?: string;
    hasPreview: boolean;
  }>;
  sections?: Array<{
    id: string;
    title: string;
  }>;
  isCustom: boolean;
}

export interface MedicalDeviceMetadata {
  buildDate: string;
  deviceIdentifier: string;
  udi: string;
}

export type MedicalDeviceStatus =
  | { isMedicalDevice: false; medicalDevice?: undefined }
  | { isMedicalDevice: true; medicalDevice: MedicalDeviceMetadata };

export type GetStatusResponse = {
  auth: {
    isAuthenticated: boolean;
    user?: UserInfo;
  };
  applicationVersion: string;
  currentUrl: string;
  hasInteraction: boolean;
  interaction: EmbeddedInterviewDetails | null;
} & MedicalDeviceStatus;

export interface GetTemplatesResponse {
  templates: EmbeddedTemplate[];
}

export interface ConfigureResponse {
  aiChat?: AIChatConfig;
  debug?: boolean;
  appearance: AppearanceConfig;
  features: ConfigureFeaturesConfig;
  locale: LocaleConfig;
  network: NetworkConfig;
}

export interface ConfigureAppResponse {
  aiChat?: AIChatConfig;
  debug?: boolean;
  appearance: AppearanceConfig;
  ui: UIConfig;
  companionApp: CompanionAppConfig;
  consent: ConsentConfig;
  locale: LocaleConfig;
  network: NetworkConfig;
}

export interface ShowDeviceLinkQRResponse {
  status: "approved" | "denied" | "expired" | "dismissed";
}

export interface RawRequestResponse {
  /** HTTP status returned by the Corti API, including 4xx and 5xx. */
  status: number;
  /** Parsed JSON for JSON responses, text for text responses, base64 string for anything else. */
  body: unknown;
  contentType?: string;
}
