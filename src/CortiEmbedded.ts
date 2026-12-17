/* eslint-disable no-console */
import type { Corti } from "@corti/sdk";
import { html, LitElement, type PropertyValues } from "lit";
import { property } from "lit/decorators.js";
import type {
  AuthResponse,
  AddFactsPayload,
  ConfigureApplicationPayload,
  ConfigureApplicationResponse,
  ConfigurePayload,
  ConfigureResponse,
  ConfigureSessionPayload,
  CreateInteractionPayload,
  CreateInteractionResponse,
  DeviceLinkTokenResponse,
  NavigatePayload,
  RawRequestPayload,
  RawRequestResponse,
  SetInteractionOptionsPayload,
  SetCredentialsPayload,
  CortiEmbeddedAPI,
  EmbeddedAnalytics,
  InteractionDetails,
  SessionConfig,
  User,
  GetStatusResponse,
  GetTemplatesResponse,
  KeycloakTokenResponse,
  ShowDeviceLinkQRResponse,
} from "./public-types.js";
import { baseStyles } from "./styles/base.js";
import { containerStyles } from "./styles/container-styles.js";
import {
  EMBEDDED_WEB_PACKAGE_NAME,
  EMBEDDED_WEB_PACKAGE_VERSION,
} from "./packageMetadata.js";
import { validateAndNormalizeBaseURL } from "./utils/baseUrl.js";
import { buildEmbeddedUrl, isRealEmbeddedLoad } from "./utils/embedUrl.js";
import { formatError } from "./utils/errorFormatter.js";
import {
  PostMessageHandler,
  type PostMessageHandlerCallbacks,
} from "./utils/PostMessageHandler.js";

const IFRAME_SANDBOX_POLICY =
  "allow-forms allow-modals allow-scripts allow-same-origin";

const DEPRECATION_TIMELINE_URL =
  "https://docs.corti.ai/assistant/deprecation-timeline";

const CONFIGURATION_MIGRATION_URL =
  "https://docs.corti.ai/assistant/configuration-migration";

export class CortiEmbedded extends LitElement implements CortiEmbeddedAPI {
  static styles = [baseStyles, containerStyles];

  @property({ type: String, reflect: true })
  visibility = "hidden";

  @property({ type: String, reflect: true })
  baseURL!: string;

  @property({
    attribute: "data-analytics",
    converter: {
      fromAttribute(value: string | null): EmbeddedAnalytics | undefined {
        if (!value) return undefined;
        try {
          return JSON.parse(value) as EmbeddedAnalytics;
        } catch {
          return undefined;
        }
      },
    },
  })
  analytics?: EmbeddedAnalytics;

  // Used by the public API. Set once the iframe has loaded or the Assistant has
  // sent 'embedded.ready', whichever comes first. Until then, API calls fail
  // fast with "Component not ready".
  private postMessageHandler: PostMessageHandler | null = null;

  // Listens from the moment the iframe is rendered, so 'embedded.ready' is not
  // missed when it arrives before the iframe 'load' event. Promoted to
  // postMessageHandler as described above.
  private pendingPostMessageHandler: PostMessageHandler | null = null;

  private normalizedBaseURL: string | null = null;

  // eslint-disable-next-line class-methods-use-this
  private getIframeAllowPolicy(normalizedBaseURL?: string | null): string {
    const permissionTarget = normalizedBaseURL
      ? new URL(normalizedBaseURL).origin
      : "*";

    return [
      `microphone ${permissionTarget}`,
      `camera ${permissionTarget}`,
      `device-capture ${permissionTarget}`,
      `display-capture ${permissionTarget}`,
      `clipboard-write ${permissionTarget}`,
    ].join("; ");
  }

  connectedCallback() {
    super.connectedCallback();

    // Ensure baseURL is provided
    if (!this.baseURL) {
      this.dispatchErrorEvent({
        message: "baseURL is required",
      });
      return;
    }

    // Validate and normalize the initial baseURL early (fail fast)
    try {
      this.normalizedBaseURL = validateAndNormalizeBaseURL(this.baseURL);
    } catch (error) {
      this.dispatchErrorEvent({
        message: (error as Error).message || "Invalid baseURL",
      });
      // Dispatch the error event rather than throwing so consumers can handle it
      // via the 'error' event listener without wrapping connectedCallback in try/catch.
    }

    // Re-inserting a rendered element reloads its iframe
    this.ensurePostMessageHandler();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.teardownPostMessageHandler();
  }

  private teardownPostMessageHandler() {
    this.postMessageHandler?.destroy();
    this.pendingPostMessageHandler?.destroy();
    this.postMessageHandler = null;
    this.pendingPostMessageHandler = null;
  }

  /**
   * Listen as soon as the iframe exists, not on its 'load' event. The Assistant
   * sends 'embedded.ready' once, and on a cold load it can arrive before 'load'
   * fires. A missed ready means the component never initializes.
   */
  private ensurePostMessageHandler() {
    if (
      this.postMessageHandler ||
      this.pendingPostMessageHandler ||
      !this.normalizedBaseURL ||
      !this.isConnected ||
      !this.getIframe()?.contentWindow
    ) {
      return;
    }
    this.setupPostMessageHandler();
  }

  private promotePostMessageHandler(handler: PostMessageHandler | null) {
    if (!handler || handler !== this.pendingPostMessageHandler) {
      return;
    }
    this.postMessageHandler = handler;
    this.pendingPostMessageHandler = null;
  }

  private setupPostMessageHandler() {
    // Prevent multiple setups
    if (this.postMessageHandler || this.pendingPostMessageHandler) {
      return;
    }

    const iframe = this.getIframe();

    if (iframe?.contentWindow) {
      // Assigned below, before the iframe can trigger any callback
      let handler: PostMessageHandler;
      const callbacks: PostMessageHandlerCallbacks = {
        onReady: async () => {
          const analytics = this.getAnalytics();
          await handler.postMessage({
            type: "CORTI_EMBEDDED",
            version: "v1",
            action: "_init",
            payload: {
              web_component: EMBEDDED_WEB_PACKAGE_NAME,
              web_component_version: EMBEDDED_WEB_PACKAGE_VERSION,
              ...(analytics === undefined ? {} : { analytics }),
            },
          });
        },
        onEvent: event => {
          // The Assistant is ready, so the API is usable even before 'load'
          if (event.name === "embedded.ready") {
            this.promotePostMessageHandler(handler);
          }
          this.dispatchEmbeddedEvent(event.name, event.payload);
        },
        onError: error => {
          this.dispatchErrorEvent(error);
        },
      };

      handler = new PostMessageHandler(iframe, callbacks);
      this.pendingPostMessageHandler = handler;
    } else {
      this.dispatchErrorEvent({
        message: "No iframe or contentWindow available",
      });
    }
  }

  private dispatchPublicEvent(event: string, data: unknown) {
    this.dispatchEvent(new CustomEvent(event, { detail: data }));
  }

  private getAnalytics(): EmbeddedAnalytics | undefined {
    if (
      !this.analytics ||
      typeof this.analytics !== "object" ||
      Array.isArray(this.analytics)
    ) {
      return undefined;
    }

    return Object.fromEntries(
      Object.entries(this.analytics).filter(
        ([, value]) =>
          typeof value === "string" ||
          typeof value === "boolean" ||
          (typeof value === "number" && Number.isFinite(value)),
      ),
    );
  }

  private dispatchEmbeddedEvent(rawEventName: string, payload: unknown) {
    // Pass events through as raw DOM events for direct listeners.
    this.dispatchPublicEvent(rawEventName, payload);

    // Forward supported embedded events through the generic 'event' stream so
    // consumers can observe them without subscribing to each raw event name.
    this.dispatchPublicEvent("event", {
      name: rawEventName,
      payload,
    });
  }

  private dispatchErrorEvent(error: {
    message: string;
    code?: string;
    details?: unknown;
  }) {
    this.dispatchPublicEvent("error", error);
  }

  private static warnDeprecatedAPI(
    methodName: string,
    replacement: string,
  ): void {
    console.warn(
      `[Corti Embedded] ${methodName} is deprecated and will be removed in a future release. Use ${replacement} instead. See ${CONFIGURATION_MIGRATION_URL} and ${DEPRECATION_TIMELINE_URL}.`,
    );
  }

  private isRealIframeLoad(iframe: HTMLIFrameElement): boolean {
    const src = iframe.getAttribute("src") || "";
    if (!this.normalizedBaseURL) return false;
    return isRealEmbeddedLoad(src, this.normalizedBaseURL);
  }

  private handleIframeLoad(event: Event) {
    const iframe = event.target as HTMLIFrameElement | null;
    if (!iframe) {
      return;
    }
    // Only initialize on real URL load, ignore about:blank
    if (!this.isRealIframeLoad(iframe)) {
      return;
    }
    try {
      // Normally already listening since the iframe was rendered (see updated())
      this.setupPostMessageHandler();
      this.promotePostMessageHandler(this.pendingPostMessageHandler);
    } catch (error) {
      this.dispatchErrorEvent({
        message: `Failed to setup PostMessageHandler on iframe load: ${error}`,
      });
    }
  }

  private getIframe(): HTMLIFrameElement | null {
    return this.shadowRoot?.querySelector("iframe") || null;
  }

  protected updated(changedProps: PropertyValues) {
    super.updated(changedProps);
    if (changedProps.has("baseURL")) {
      // Tear down the existing handler; a new one is created below for the new URL
      this.teardownPostMessageHandler();

      // Validate the new URL
      try {
        this.normalizedBaseURL = validateAndNormalizeBaseURL(this.baseURL);
      } catch (error) {
        this.normalizedBaseURL = null;
        const iframe = this.getIframe();
        if (iframe) {
          iframe.setAttribute("src", "about:blank");
        }
        this.dispatchErrorEvent({
          message: (error as Error).message || "Invalid baseURL",
        });
        return;
      }

      // Update the iframe to the new URL
      const iframe = this.getIframe();
      if (iframe) {
        const expected = buildEmbeddedUrl(this.normalizedBaseURL);
        iframe.setAttribute("allow", this.getIframeAllowPolicy(expected));
        if (iframe.getAttribute("src") !== expected) {
          iframe.setAttribute("src", expected);
        }
      }
    }

    this.ensurePostMessageHandler();
  }

  // Public API Implementation

  /**
   * Authenticate with the Corti system
   * @param credentials Authentication credentials
   * @returns Promise resolving to user information
   */
  async auth(credentials: KeycloakTokenResponse): Promise<User> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      const payload: KeycloakTokenResponse = {
        access_token: credentials.access_token,
        token_type: credentials.token_type,
        expires_at: credentials.expires_at,
        expires_in: credentials.expires_in,
        refresh_expires_in: credentials.refresh_expires_in,
        refresh_token: credentials.refresh_token,
        id_token: credentials.id_token,
        "not-before-policy": credentials["not-before-policy"],
        session_state: credentials.session_state,
        scope: credentials.scope,
        profile: credentials.profile,
      };

      const response = await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "auth",
        payload,
      });

      if (response.success && response.payload) {
        return (response.payload as AuthResponse).user;
      }
      throw new Error(response.error);
    } catch (error) {
      const formattedError = formatError(error, "Authentication failed");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Create a new interaction
   * @param encounter Encounter request data
   * @returns Promise resolving to interaction details
   */
  async createInteraction(
    encounter: CreateInteractionPayload,
  ): Promise<InteractionDetails> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      const response = await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "createInteraction",
        payload: encounter,
      });

      if (response.success && response.payload) {
        return response.payload as CreateInteractionResponse;
      }
      throw new Error(response.error);
    } catch (error) {
      const formattedError = formatError(error, "Failed to create interaction");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Configure the current session
   * @param config Session configuration
   * @returns Promise that resolves when configuration is complete
   */
  async configureSession(config: SessionConfig): Promise<void> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      CortiEmbedded.warnDeprecatedAPI(
        "configureSession()",
        "setInteractionOptions()",
      );
      const payload: ConfigureSessionPayload = {
        defaultLanguage: config.defaultLanguage,
        defaultOutputLanguage: config.defaultOutputLanguage,
        defaultTemplateKey: config.defaultTemplateKey,
        defaultMode: config.defaultMode,
      };

      await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "configureSession",
        payload,
      });
    } catch (error) {
      const formattedError = formatError(error, "Failed to configure session");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Add facts to the current session
   * @param facts Array of facts to add
   * @returns Promise that resolves when facts are added
   */
  async addFacts(facts: Corti.FactsCreateInput[]): Promise<void> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      const payload: AddFactsPayload = { facts };
      await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "addFacts",
        payload,
      });
    } catch (error) {
      const formattedError = formatError(error, "Failed to add facts");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Navigate to a specific path within the embedded UI
   * @param payload Navigation request payload or legacy path string
   * @returns Promise that resolves when navigation is complete
   */
  async navigate(payload: NavigatePayload | string): Promise<void> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      const normalizedPayload: NavigatePayload =
        typeof payload === "string" ? { path: payload } : payload;
      await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "navigate",
        payload: normalizedPayload,
      });
    } catch (error) {
      const formattedError = formatError(error, "Failed to navigate");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Start recording
   * @returns Promise that resolves when recording starts
   */
  async startRecording(): Promise<void> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "startRecording",
        payload: {},
      });
    } catch (error) {
      const formattedError = formatError(error, "Failed to start recording");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Stop recording
   * @returns Promise that resolves when recording stops
   */
  async stopRecording(): Promise<void> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "stopRecording",
        payload: {},
      });
    } catch (error) {
      const formattedError = formatError(error, "Failed to stop recording");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Get current component status
   * @returns Promise resolving to current status
   */
  async getStatus(): Promise<GetStatusResponse> {
    if (!this.postMessageHandler) {
      return {
        auth: {
          isAuthenticated: false,
          user: undefined,
        },
        applicationVersion: "",
        currentUrl: "",
        hasInteraction: false,
        interaction: null,
        isMedicalDevice: false,
      };
    }

    try {
      const response = await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "getStatus",
        payload: {},
      });

      if (response.success && response.payload) {
        return response.payload as GetStatusResponse;
      }
      throw new Error(response.error);
    } catch (error) {
      const formattedError = formatError(error, "Failed to get status");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Configure the component
   * @param config Component configuration
   * @returns Promise that resolves when configuration is applied
   */
  async configureApp(
    config: ConfigureApplicationPayload,
  ): Promise<ConfigureApplicationResponse> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      const response = await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "configureApp",
        payload: config,
      });

      if (response.success && response.payload) {
        return response.payload as ConfigureApplicationResponse;
      }
      throw new Error(response.error);
    } catch (error) {
      const formattedError = formatError(error, "Failed to configure app");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Configure the component
   * @param config Component configuration
   * @returns Promise that resolves when configuration is applied
   */
  async configure(config: ConfigurePayload): Promise<ConfigureResponse> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      CortiEmbedded.warnDeprecatedAPI("configure()", "configureApp()");
      const response = await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "configure",
        payload: config,
      });

      if (response.success && response.payload) {
        return response.payload as ConfigureResponse;
      }
      throw new Error(response.error);
    } catch (error) {
      const formattedError = formatError(
        error,
        "Failed to configure component",
      );
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Set one-shot interaction options for the embedded instance.
   * @param config Interaction/session-level options
   * @returns Promise that resolves when options are applied
   */
  async setInteractionOptions(
    config: SetInteractionOptionsPayload,
  ): Promise<void> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      const response = await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "setInteractionOptions",
        payload: config,
      });

      if (response.success === false || response.error) {
        throw new Error(response.error);
      }
    } catch (error) {
      const formattedError = formatError(
        error,
        "Failed to set interaction options",
      );
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Set authentication credentials without triggering auth flow
   * @param credentials Authentication credentials to store
   * @returns Promise that resolves when credentials are set
   */
  async setCredentials(credentials: SetCredentialsPayload): Promise<void> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      if (!credentials.password) {
        throw new Error("Password is required");
      }
      await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "setCredentials",
        payload: credentials,
      });
    } catch (error) {
      const formattedError = formatError(error, "Failed to set credentials");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Show the embedded UI
   */
  show(): void {
    this.visibility = "visible";
  }

  /**
   * Hide the embedded UI
   */
  hide(): void {
    this.visibility = "hidden";
  }

  /**
   * Get templates
   */
  async getTemplates(): Promise<GetTemplatesResponse> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      const response = await this.postMessageHandler.postMessage({
        type: "CORTI_EMBEDDED",
        version: "v1",
        action: "getTemplates",
      });

      if (response.success && response.payload) {
        return response.payload as GetTemplatesResponse;
      }
      throw new Error(response.error);
    } catch (error) {
      const formattedError = formatError(error, "Failed to get templates");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Send a request to the Corti API as the signed-in user
   * @param request Method, path relative to the Corti API base URL, query and JSON body
   * @returns Promise resolving to the Corti API's status, body and content type
   */
  async rawRequest(request: RawRequestPayload): Promise<RawRequestResponse> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      // No timeout: slow Corti API calls must not reject while a mutation may still succeed.
      const response = await this.postMessageHandler.postMessage(
        {
          type: "CORTI_EMBEDDED",
          version: "v1",
          action: "rawRequest",
          payload: request,
        },
        null,
      );

      if (response.success && response.payload) {
        return response.payload as RawRequestResponse;
      }
      throw new Error(response.error);
    } catch (error) {
      const formattedError = formatError(error, "Failed to send raw request");
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Show the device-link QR code in the embedded UI
   * @param payload Device-link token response to render as a QR code
   * @returns Promise resolving to the rendered QR code state
   */
  async showDeviceLinkQR(
    payload: DeviceLinkTokenResponse,
  ): Promise<ShowDeviceLinkQRResponse> {
    if (!this.postMessageHandler) {
      throw new Error("Component not ready");
    }

    try {
      const response = await this.postMessageHandler.postMessage(
        {
          type: "CORTI_EMBEDDED",
          version: "v1",
          action: "showDeviceLinkQR",
          payload,
        },
        null,
      );

      if (response.success && response.payload) {
        return response.payload as ShowDeviceLinkQRResponse;
      }
      throw new Error(response.error);
    } catch (error) {
      const formattedError = formatError(
        error,
        "Failed to show device link QR",
      );
      throw new Error(JSON.stringify(formattedError));
    }
  }

  /**
   * Check the current status of the iframe and PostMessageHandler
   * Useful for debugging
   * @deprecated Use getStatus() instead
   */
  getDebugStatus() {
    const iframe = this.getIframe();
    return {
      ready: iframe?.contentDocument?.readyState === "complete",
      iframeExists: !!iframe,
      iframeSrc: iframe?.src,
      iframeContentWindow: !!iframe?.contentWindow,
      iframeContentDocument: !!iframe?.contentDocument,
      iframeReadyState: iframe?.contentDocument?.readyState,
      postMessageHandlerExists: !!this.postMessageHandler,
      postMessageHandlerReady: this.postMessageHandler?.ready || false,
      baseURL: this.baseURL,
    };
  }

  render() {
    // Use the pre-validated normalizedBaseURL so render() never throws.
    // normalizedBaseURL is set in connectedCallback (before first render) and
    // kept up to date by updated() on each baseURL change.
    if (!this.normalizedBaseURL) {
      return html``;
    }

    return html`
      <iframe
        src=${buildEmbeddedUrl(this.normalizedBaseURL)}
        title="Corti Embedded UI"
        sandbox=${IFRAME_SANDBOX_POLICY}
        allow=${this.getIframeAllowPolicy(this.normalizedBaseURL)}
        @load=${(event: Event) => this.handleIframeLoad(event)}
        style=${this.visibility === "hidden"
          ? "display: none;"
          : "display: block;"}
      ></iframe>
    `;
  }
}
