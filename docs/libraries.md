# libraries

Eight packages under `packages/`, one application under `apps/benday`. All are
ESM-only, unbundled, `private` and packable; nothing is published.

| package | entry points | responsibility |
|---|---|---|
| `@benday-client/richtext` | `.` | graphemes, UTF-8 facet offsets, labelled links, mention completion |
| `@benday-client/bsky-model` | `.`, `./interactions` | Effect Schemas, AT Protocol mappers, pure interaction reconciliation |
| `@benday-client/bsky-client` | `.`, `./session` | viewer-scoped read/write contract and browser session contract |
| `@benday-client/draft-store` | `.` | injected key/value drafts with revision-and-text cleanup |
| `@benday-client/deck` | `.`, `./browser` | key-first selection, axis-aware restore, scroller geometry |
| `@benday-client/dither` | `.` | deterministic Bayer tile and typed SVG filter graph |
| `@benday-client/media` | `.`, `./browser` | playback facts and element-scoped native/HLS lifecycle |
| `@benday-client/effect-query` | `.` | QueryClient/observer to Effect Stream bridge |

## Contract

`exports` maps put `types` before `import`; relative imports carry `.js`.
Every package declares its direct dependencies, and uses `workspace:*` for
sibling packages.

Runtime dependencies:

- `richtext`, `draft-store`, `deck`, `dither`: none
- `media`: `hls.js` plus the Effect peer
- `bsky-model`, `bsky-client`, `effect-query`: peer SDK/query/Effect packages

Pure entries import without `window`, `document`, storage, network or a runtime
start. `deck/browser`, `media/browser` and `bsky-client/session` only touch the
browser when their operations are called.

`bsky-client` currently ships the reviewed type contract for reads, writes and
session ownership. It exports no constructor and performs no I/O until the
identity phase is approved.

### External PDS routing follow-up

When implementing the session and read/write adapters, explicitly select the
Bluesky AppView for authenticated feed reads, notifications (including seen
updates), mutes/unmutes and the OAuth account-profile lookup. These requests
must carry `atproto-proxy: did:web:api.bsky.app#bsky_appview`; independent PDSes
cannot be assumed to provide a default AppView.

Keep account preferences, repository writes and session operations on the PDS,
and keep feed feedback routed to its generator's `#bsky_fg` service. Cover
password and OAuth sessions, including restoration, against a PDS that rejects
AppView methods without an explicit proxy. This is a requirement for the later
implementation, not a claim that the foundation currently supports sign-in.
Until that phase lands, the React client is the only implementation that routes
these calls for an independent PDS.

### Granular OAuth permissions

The foundation metadata already declares [granular permissions](https://atproto.com/specs/permission)
in `apps/benday/vite/oauthMetadata.ts`, rather than `atproto transition:generic`.
This does not wait for the identity phase.

The inventory follows the React client's `src/lib/oauthMetadata.ts`: only
create/delete for posts, likes, reposts, follows and blocks, and each required
RPC method. Audit it again when implementing the session and read/write adapters.
Bind AppView methods to `did:web:api.bsky.app#bsky_appview`. Feed feedback needs
`rpc:app.bsky.feed.sendInteractions?aud=*` because the selected generator can
have any DID; that must not become a wildcard RPC-method grant. Preferences
need read access, not writes. Do not request record updates, other apps'
collections, uploads, chat, identity changes or account management without
an implemented feature and its separately approved scope.

The identity phase must reuse one scope definition for hosted metadata,
loopback metadata and authorization requests. Prove the requested permissions
through the real SDK, including narrowed record actions, RPC audiences and
absence of catch-all grants. Preserve existing session storage; an old broad
token is not narrowed by changing metadata, so document reauthorization rather
than claiming a silent downgrade. The foundation's served-metadata regression
covers the grant now; the SDK sign-in flow remains for the identity phase.


## Standalone use

`pnpm test:packages` builds every package without the app, packs real tarballs,
runs publint strict and ATTW `esm-only`, then installs them into a temporary
NodeNext project with sibling tarball overrides, no workspace links and no
`NODE_PATH`. A second consumer compiles the dependency-free packages with
`skipLibCheck: false`, so their emitted declarations are checked from outside.
