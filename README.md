# Corti Embedded Web Component

A web component and React component library that provides an embedded interface for Corti AI assistant.

## Features

- **Web Component & React**: Available as both a native web component and React component
- **Show/Hide**: Control the visibility of the chat interface
- **Authentication Support**: Built-in authentication message handling
- **TypeScript Support**: Full TypeScript definitions included

## Installation

```bash
npm install @corti/embedded-web
```

## Testing

Install dependencies before running tests:

```bash
npm install
```

Run the full test suite:

```bash
npm test
```

Run tests in watch mode while developing:

```bash
npm run test:watch
```

Run only the embedded component communication integration test:

```bash
npx tsc -p tsconfig.test.json && npx wtr .tmp/test-dist/test/corti-embedded.integration.test.js
```

Run the integration test across Chromium, Firefox, and WebKit:

```bash
npx tsc -p tsconfig.test.json && EMBEDDED_WEB_TEST_BROWSERS=chromium,firefox,webkit npx wtr .tmp/test-dist/test/corti-embedded.integration.test.js
```

Run the integration test against an installed Microsoft Edge channel:

```bash
npx tsc -p tsconfig.test.json && EMBEDDED_WEB_TEST_BROWSERS=chromium EMBEDDED_WEB_CHROMIUM_CHANNEL=msedge npx wtr .tmp/test-dist/test/corti-embedded.integration.test.js
```

The integration test runs in Playwright Chromium by default and can be expanded to Firefox, WebKit, or an installed Edge channel. It validates the public web component API against a real iframe `postMessage` boundary and uses the local test runner setup, so it does not require access to the live embedded Assistant service.

Pull requests also run the integration test against Microsoft Edge on a Windows GitHub Actions runner.

## Usage

### Web Component

```html
<corti-embedded
  id="corti-component"
  baseurl="https://assistant.eu.corti.app" <!-- REQUIRED -->
></corti-embedded>
```

```js
const myComponent = document.getElementById('corti-component');

const userResponse = await myComponent.auth({...});

const interaction = await myComponent.createInteraction({
  "assignedUserId": null,
  "encounter": {
    "identifier": `encounter-${Date.now()}`,
    "status": "planned",
    "type": "first_consultation",
    "period": {
      "startedAt": "2025-11-11T16:14:59.923Z"
    }
  }
});

await myComponent.setInteractionOptions({
  templates: {
    defaultTemplate: {
      behaviour: "fallback",
      template: { source: "standard", id: "soap_note" },
    },
  },
});
await myComponent.addFacts([{"text": "Chest pain", "group": "other"}]);
await myComponent.navigate({ path: "/interactions/123" });
await myComponent.show()
```

#### Generic Event Listener (Web Component)

Use `event` as the canonical event stream for web component integrations. The legacy `embedded-event` stream has been removed.

- Event detail shape is `{ name: string; payload: unknown }`.
- Full event catalog and payload details are documented at:
  - https://docs.corti.ai/assistant/events

```js
myComponent.addEventListener("event", event => {
  const { detail } = event;
  console.log(detail.name, detail.payload);
});
```

### Custom Analytics Attribution

Pass optional attribution as JSON in the `data-analytics` HTML attribute:

```html
<corti-embedded
  baseurl="https://assistant.eu.corti.app"
  data-analytics='{"integration":"ehr","is_console":true}'
></corti-embedded>
```

Alternatively, set the `analytics` JavaScript property before the Assistant initializes:

```js
myComponent.analytics = { integration: "ehr", is_console: true };
```

React integrations accept the same object as a prop:

```tsx
<CortiEmbeddedReact
  baseURL="https://assistant.eu.corti.app"
  analytics={{ integration: "ehr", is_console: true }}
/>
```

The Assistant adds these fields to `x-corti-analytics` on attributed REST,
WebSocket and agent requests. Values are read during initialization; updating
them does not change an already initialized Assistant. Recreate the component
to initialize it with different attribution. Do not include credentials,
personal information or patient data: attribution can appear in request URLs.

The Assistant validates custom attribution using these rules:

- The object must be flat, with string, finite-number or boolean values.
- Keys must contain 1 to 64 characters. String values may contain up to 256 characters.
- Casing and primitive value types are preserved.
- `is_assistant`, `assistant_type`, `web_component` and `web_component_version`
  are reserved, including differently cased spellings. Custom values cannot override them.
- Invalid entries are dropped. Malformed JSON or non-object input is ignored.
- Custom attribution is limited to 2 KiB of compact, ASCII-escaped JSON after
  invalid and reserved entries are removed. If it exceeds the limit, all custom
  attribution is omitted. Built-in attribution is always retained.

Deploy the Assistant support before releasing this component change, then
upgrade consuming applications to the published component version. Omitting
analytics preserves the existing initialization payload.

### React Component

```tsx
import React, { useRef } from "react";
import {
  CortiEmbeddedReact,
  type CortiEmbeddedReactRef,
  type CortiEmbeddedEvent,
  type CortiEmbeddedReadyEvent,
  useCortiEmbeddedApi,
  useCortiEmbeddedStatus,
} from "@corti/embedded-web/react";

function App() {
  const cortiRef = useRef<CortiEmbeddedReactRef>(null);
  const api = useCortiEmbeddedApi(cortiRef);
  const { status } = useCortiEmbeddedStatus(cortiRef);

  const handleReady = (event: CortiEmbeddedReadyEvent) => {
    console.log("Corti component is ready!", event.detail);
  };

  const handleEvent = (event: CortiEmbeddedEvent) => {
    console.log("Event name:", event.detail.name);
    console.log("Event payload:", event.detail.payload);
  };

  const handleAuth = async () => {
    try {
      const user = await api.auth({
        access_token: "your-token",
        token_type: "Bearer",
        // ... rest of the token response
      });
      console.log("Authenticated:", user);

      await api.setInteractionOptions({
        templates: {
          defaultTemplate: {
            behaviour: "fallback",
            template: { source: "standard", id: "soap_note" },
          },
        },
      });
      await api.createInteraction({
        encounter: {
          identifier: `encounter-${Date.now()}`,
          status: "planned",
          type: "first_consultation",
          period: { startedAt: new Date().toISOString() },
        },
      });
    } catch (error) {
      console.error("Auth failed:", error);
    }
  };

  return (
    <div style={{ height: "100vh" }}>
      <button onClick={handleAuth}>Authenticate</button>

      <CortiEmbeddedReact
        ref={cortiRef}
        baseURL="https://assistant.eu.corti.app" // REQUIRED
        visibility="visible"
        onReady={handleReady}
        onEvent={handleEvent}
        onError={event => console.error("Embedded error:", event.detail)}
        style={{ width: "100%", height: "500px" }}
      />

      <pre>{JSON.stringify(status, null, 2)}</pre>
    </div>
  );
}
```

### Show/Hide the Component

```javascript
const component = document.getElementById("corti-component");

// Show the chat interface
component.show();

// Hide the chat interface
component.hide();
```

### API methods (recommended)

- Use these named helpers for common tasks. They provide clearer intent and sensible defaults.

#### auth

Authentication is required before using the embedded app. The payload passed to
`component.auth(...)` should come directly from your identity provider token
response (for example, Keycloak/OIDC token endpoint response).

- API details and payload shape: https://docs.corti.ai/assistant/api-reference#auth
- End-to-end authentication guidance: https://docs.corti.ai/assistant/authentication

Use user-based authentication (OAuth2/OIDC). Client-credentials-only flows are
not supported for the embedded app.

```javascript
const authResponse = await component.auth({
  // Use the full token response from your IdP
  access_token: 'YOUR_JWT',
  token_type: 'Bearer',
  // include other token fields from your provider response (expires_in, refresh_token, etc.)
  ...
});
```

#### configureApp

```javascript
await component.configureApp({
  ui: {
    aiChat: true,
    navigation: false,
  },
  appearance: {
    primaryColor: "#000000",
  },
});
```

#### setInteractionOptions

```javascript
await component.setInteractionOptions({
  mode: {
    fallback: "virtual",
    options: ["in-person", "virtual"],
  },
  spokenLanguage: {
    fallback: "en",
  },
  templates: {
    defaultTemplate: {
      behaviour: "fallback",
      template: { source: "standard", id: "discharge-summary" },
    },
  },
});
```

#### addFacts

```javascript
await component.addFacts([
    { text: 'Patient reports chest pain', group: 'subjective' },
    { text: 'BP 120/80', group: 'vitals' },
  ],
```

#### navigate

```javascript
await component.navigate({ path: "/interactions/123" });
```

#### createInteraction

```javascript
const created = await component.createInteraction({
  assignedUserId: null,
  encounter: {
    identifier: "enc-123",
    status: "in-progress",
    type: "consult",
    period: { startedAt: new Date().toISOString() },
    title: "Visit for cough",
  },
  patient: {
    identifier: "pat-456",
  },
});
```

#### startRecording / stopRecording

```javascript
await component.startRecording();
// ... later
await component.stopRecording();
```

#### getStatus

```javascript
const status = await component.getStatus();
```

Returns:

- `auth`: `{ isAuthenticated, user? }`
- `applicationVersion`: version of the embedded Corti Assistant
- `currentUrl`: current URL inside the iframe
- `hasInteraction`: boolean indicating whether an interaction exists
- `interaction`: details of the open interaction, or `null`
- `isMedicalDevice`: whether the running build is a medical device. When `true`, `medicalDevice` contains `buildDate`, `deviceIdentifier`, and `udi`.

#### getTemplates

```javascript
const { templates } = await component.getTemplates();
```

Each template has `id`, `name`, `language`, and `isCustom`, plus optional `description`, `templateType`, `outputLanguages`, and `sections`.

#### rawRequest

Calls a [Corti API](https://docs.corti.ai/api-reference) endpoint as the signed-in user. The Assistant adds the access token and `Tenant-Name` header, so your application never handles a Corti API token. It must be enabled for your tenant.

```javascript
const response = await component.rawRequest({
  method: "GET",
  path: "/documents/sections/",
  query: { lang: ["de", "en"], published: true },
});

if (response.status === 200) {
  console.log(response.body); // list of template sections
}
```

- `method`: `GET`, `POST`, `PUT`, `PATCH` or `DELETE`.
- `path`: relative to the Corti API base URL, as in the API reference. Absolute URLs are rejected.
- `query` (optional): an array value repeats the parameter, so `lang: ["de", "en"]` sends `lang=de&lang=en`.
- `body` (optional): sent as JSON.

Returns `{ status, body, contentType? }`. `body` is parsed JSON for JSON responses, text for text responses, and a base64 string for anything else. Corti API errors such as `404` resolve with their `status` and error body, so check `status` before using `body`. The promise rejects only when the request does not reach the Corti API, for example with `FORBIDDEN` when `rawRequest` is not enabled for your tenant or `INVALID_PAYLOAD` for an absolute URL.

## Architecture

The component uses a `PostMessageHandler` utility class that:

- Manages message listeners and cleanup
- Tracks pending requests with unique IDs
- Handles response correlation
- Ensures proper cleanup on component destruction

## React Component Features

The React component (`CortiEmbeddedReact`) is available as an additional export and provides:

- **Hook-based API access**: `useCortiEmbeddedApi(ref)` exposes instance-bound methods (`auth`, `navigate`, `createInteraction`, `showDeviceLinkQR`, `rawRequest`, etc.)
- **Generic event stream**: `onEvent` receives the wrapper's `event` `CustomEvent`, with `event.detail` shaped as `{ name, payload }`
- **Status hook**: `useCortiEmbeddedStatus(ref)` keeps latest status/reactive state
- **Multi-instance safety**: API methods are scoped to the ref you pass
- **React Props**: Standard React props like `className`, `style`, etc.

### React Component Import

```tsx
import {
  CortiEmbeddedReact,
  CortiEmbedded, // Web component also available
  type CortiEmbeddedReactRef,
  useCortiEmbeddedApi,
  useCortiEmbeddedStatus,
} from "@corti/embedded-web/react";
```

### Event Listener Setup

- Use `onEvent` as the catch-all listener for the wrapper's generic `event` stream.
- `onEvent` receives the raw `event` `CustomEvent`, and `event.detail` has the following shape: `{ name: string; payload: unknown }`.
- That generic stream includes `embedded.ready` and other forwarded embedded events listed in our documentation.
- `onReady` is a convenience listener for the raw `embedded.ready` `CustomEvent`.
- `error.triggered` is not forwarded through `onEvent`. It goes to `onError` instead.
- Full event catalog and payload details are documented at:
  - https://docs.corti.ai/assistant/events
- `onEvent`, `onReady`, and `onError` pass through the raw `CustomEvent`.

```tsx
<CortiEmbeddedReact
  baseURL="https://assistant.eu.corti.app"
  onEvent={event => {
    console.log(event.detail.name, event.detail.payload);
  }}
  onReady={event => console.log("Ready", event.detail)}
  onError={event => console.error(event.detail)}
/>
```

### API Methods (React)

Use the API hook with the same component ref:

```tsx
import React, { useRef } from 'react';
import {
  CortiEmbeddedReact,
  type CortiEmbeddedReactRef,
  useCortiEmbeddedApi,
} from '@corti/embedded-web/react';

function Example() {
  const ref = useRef<CortiEmbeddedReactRef>(null);
  const api = useCortiEmbeddedApi(ref);

  const run = async () => {
    await api.auth({ access_token: '...', token_type: 'Bearer' });
    const created = await api.createInteraction({ encounter: { ... } });
    await api.navigate({ path: `/session/${created.id}` });
  };

  return (
    <>
      <button onClick={() => void run()}>Run</button>
      <CortiEmbeddedReact ref={ref} baseURL="https://assistant.eu.corti.app" />
    </>
  );
}
```

For detailed React usage examples, see [docs/react-usage.md](./docs/react-usage.md).

For configuration migration details, see [docs/migration-guide.md](./docs/migration-guide.md) and [docs/deprecation-timeline.md](./docs/deprecation-timeline.md).

## Package Structure

- **Default export**: Web component only (`dist/web-bundle.js`, readable non-minified bundle)
- **React export**: Web component + React component (`@corti/embedded-web/react`)
- **No dependencies**: Web component bundle has zero external dependencies
- **Peer dependencies**: React components require React as peer dependency only
