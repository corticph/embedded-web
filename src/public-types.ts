import type {
  ConfigureAppPayload as GeneratedConfigureApplicationPayload,
  ConfigureFeaturesConfig,
  ConfigurePayload,
} from "./types/config.js";
import type {
  AddFactsPayload,
  ConfigureSessionPayload,
  CreateInteractionPayload,
  DeviceLinkTokenResponse,
  Fact,
  KeycloakTokenResponse,
  NavigatePayload,
  RawRequestPayload,
  SetCredentialsPayload,
  SetInteractionOptionsPayload,
} from "./types/payloads.js";
import type {
  AnyEmbeddedRequest as ProtocolAnyEmbeddedRequest,
  AnyEvent,
  DefaultMode,
  EmbeddedAction as ProtocolEmbeddedAction,
  EmbeddedRequest as ProtocolEmbeddedRequest,
  EmbeddedResponse as ProtocolEmbeddedResponse,
  InitRequest,
} from "./types/protocol.js";
import type {
  AuthResponse,
  ConfigureAppResponse as GeneratedConfigureApplicationResponse,
  ConfigureResponse,
  CreateInteractionResponse,
  GetStatusResponse,
  GetTemplatesResponse,
  RawRequestResponse,
  ShowDeviceLinkQRResponse,
} from "./types/responses.js";

export type {
  AIChatConfig,
  EmbeddedAgentAuth,
  EmbeddedAgentConnector,
  EmbeddedAgentDefinition,
} from "./types/agent.js";
export type {
  AppearanceConfig,
  ConfigureFeaturesConfig,
  ConfigurePayload,
  LocaleConfig,
  NetworkConfig,
  UIConfig,
} from "./types/config.js";
export type {
  AuthChangedEventPayload,
  DocumentEventPayload,
  ErrorEventPayload,
  InteractionCreatedEventPayload,
  NavigationChangedEventPayload,
  UsageEventPayload,
} from "./types/events.js";
export type {
  AddFactsPayload,
  ConfigureSessionPayload,
  CreateInteractionPayload,
  DeviceLinkTokenResponse,
  Fact,
  KeycloakTokenResponse,
  NavigatePayload,
  RawRequestMethod,
  RawRequestPayload,
  RawRequestQueryValue,
  SetCredentialsPayload,
  SetInteractionOptionsPayload,
} from "./types/payloads.js";
export type {
  AnyEvent,
  APIVersion,
  BaseMessage,
  EmbeddedEventMessage,
  MessageType,
} from "./types/protocol.js";
export type {
  AuthResponse,
  ConfigureResponse,
  CreateInteractionResponse,
  EmbeddedTemplate,
  GetStatusResponse,
  GetTemplatesResponse,
  RawRequestResponse,
  ShowDeviceLinkQRResponse,
  UserInfo,
} from "./types/responses.js";

/**
 * @deprecated Use ConfigureFeaturesConfig instead.
 */
export type FeaturesConfig = ConfigureFeaturesConfig;

/**
 * @deprecated Use ConfigurePayload for configure() or ConfigureApplicationPayload for configureApp().
 */
export type ConfigureAppPayload = ConfigurePayload;

export type ConfigureApplicationPayload = GeneratedConfigureApplicationPayload;

/**
 * @deprecated Use ConfigureResponse for configure() or ConfigureApplicationResponse for configureApp().
 */
export type ConfigureAppResponse = ConfigureResponse;

export type ConfigureApplicationResponse =
  GeneratedConfigureApplicationResponse;

export type EmbeddedAction = Exclude<ProtocolEmbeddedAction, "_init">;

export interface EmbeddedRequest extends Omit<
  ProtocolEmbeddedRequest,
  "action"
> {
  action: EmbeddedAction;
}

export interface EmbeddedResponse extends Omit<
  ProtocolEmbeddedResponse,
  "action"
> {
  action: EmbeddedAction;
}

export type AnyEmbeddedRequest = Exclude<
  ProtocolAnyEmbeddedRequest,
  InitRequest
>;

export type AnyEmbeddedResponse = EmbeddedResponse;

export type EmbeddedAnalytics = Record<string, string | number | boolean>;

export type AnyEmbeddedMessage =
  | AnyEmbeddedRequest
  | AnyEmbeddedResponse
  | AnyEvent;

/**
 * User information returned from authentication
 */
export interface User {
  id: string;
  email: string;
}

/**
 * Details of a created interaction
 */
export type InteractionDetails = CreateInteractionResponse;

/**
 * Session configuration options
 */
export interface SessionConfig {
  defaultLanguage?: string;
  defaultOutputLanguage?: string;
  defaultTemplateKey?: string;
  defaultMode?: DefaultMode;
}

// Window API Types
export interface CortiEmbeddedV1API {
  auth(payload: KeycloakTokenResponse): Promise<AuthResponse>;
  createInteraction(
    payload: CreateInteractionPayload,
  ): Promise<CreateInteractionResponse>;
  addFacts(payload: AddFactsPayload): Promise<void>;
  configureApp(
    payload: ConfigureApplicationPayload,
  ): Promise<ConfigureApplicationResponse>;
  configureSession(payload: ConfigureSessionPayload): Promise<void>;
  setInteractionOptions(payload: SetInteractionOptionsPayload): Promise<void>;
  configure(payload: ConfigurePayload): Promise<ConfigureResponse>;
  navigate(payload: NavigatePayload): Promise<void>;
  startRecording(): Promise<void>;
  stopRecording(): Promise<void>;
  setCredentials(payload: SetCredentialsPayload): Promise<void>;
  getStatus(): Promise<GetStatusResponse>;
  getTemplates(): Promise<GetTemplatesResponse>;
  showDeviceLinkQR(
    payload: DeviceLinkTokenResponse,
  ): Promise<ShowDeviceLinkQRResponse>;
  rawRequest(payload: RawRequestPayload): Promise<RawRequestResponse>;
}

export interface CortiEmbeddedWindowAPI {
  v1: CortiEmbeddedV1API;
}

declare global {
  interface Window {
    CortiEmbedded?: CortiEmbeddedWindowAPI;
  }
}

/**
 * Event listener function type
 */
export type EventListener<T = unknown> = (data: T) => void;

/**
 * Public API interface for the Corti Embedded component
 */
export interface CortiEmbeddedAPI {
  /**
   * Authenticate with the Corti system
   * @param credentials Authentication credentials
   * @returns Promise resolving to user information
   */
  auth(credentials: KeycloakTokenResponse): Promise<User>;

  /**
   * Create a new interaction
   * @param encounter Encounter request data
   * @returns Promise resolving to interaction details
   */
  createInteraction(
    encounter: CreateInteractionPayload,
  ): Promise<InteractionDetails>;

  /**
   * Configure the current session
   * @param config Session configuration
   * @returns Promise that resolves when configuration is complete
   * @deprecated Use setInteractionOptions() instead. See https://docs.corti.ai/assistant/deprecation-timeline.
   */
  configureSession(config: SessionConfig): Promise<void>;

  /**
   * Add facts to the current session
   * @param facts Array of facts to add
   * @returns Promise that resolves when facts are added
   */
  addFacts(facts: Fact[]): Promise<void>;

  /**
   * Navigate to a specific path within the embedded UI
   * @param payload Navigation request payload or legacy path string
   * @returns Promise that resolves when navigation is complete
   */
  navigate(payload: NavigatePayload | string): Promise<void>;

  /**
   * Start recording
   * @returns Promise that resolves when recording starts
   */
  startRecording(): Promise<void>;

  /**
   * Stop recording
   * @returns Promise that resolves when recording stops
   */
  stopRecording(): Promise<void>;

  /**
   * Get current component status
   * @returns Promise resolving to current status
   */
  getStatus(): Promise<GetStatusResponse>;

  /**
   * Get all templates available to the current user
   * @returns Promise resolving to list of templates
   */
  getTemplates(): Promise<GetTemplatesResponse>;

  /**
   * Configure the embedded application
   * @param config Application-level configuration
   * @returns Promise that resolves when configuration is applied
   */
  configureApp(
    config: ConfigureApplicationPayload,
  ): Promise<ConfigureApplicationResponse>;

  /**
   * Configure the application
   * @param config Application configuration
   * @returns Promise that resolves when configuration is applied
   * @deprecated Use configureApp() and setInteractionOptions() instead. See https://docs.corti.ai/assistant/deprecation-timeline.
   */
  configure(config: ConfigurePayload): Promise<ConfigureResponse>;

  /**
   * Set one-shot interaction options for the embedded instance.
   *
   * Each call applies the provided interaction-options branches to the current
   * snapshot for the embedded instance. Omitted branches preserve their existing
   * values from previous calls.
   * @param config Interaction/session-level options
   * @returns Promise that resolves when options are applied
   */
  setInteractionOptions(config: SetInteractionOptionsPayload): Promise<void>;

  /**
   * Set authentication credentials without triggering auth flow
   * @param credentials Authentication credentials to store
   * @returns Promise that resolves when credentials are set
   */
  setCredentials(credentials: { password: string }): Promise<void>;

  /**
   * Show the embedded UI
   */
  show(): void;

  /**
   * Hide the embedded UI
   */
  hide(): void;

  /**
   * Show the device-link QR code in the embedded UI
   * @param payload Device-link token response to render as a QR code
   * @returns Promise resolving to the rendered QR code state
   */
  showDeviceLinkQR(
    payload: DeviceLinkTokenResponse,
  ): Promise<ShowDeviceLinkQRResponse>;

  /**
   * Send a request to the Corti API as the signed-in user.
   * Corti API error statuses resolve as `{ status, body }`; the promise rejects only
   * when the request does not reach the Corti API.
   * @param request Method, path relative to the Corti API base URL, query and JSON body
   * @returns Promise resolving to the Corti API's status, body and content type
   */
  rawRequest(request: RawRequestPayload): Promise<RawRequestResponse>;
}
