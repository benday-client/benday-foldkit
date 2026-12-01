// SPDX-License-Identifier: GPL-3.0-only
/**
 * Emits the static client metadata. `client_id` is the metadata document URL,
 * `client_uri` the HTTPS origin, and the single OAuth redirect is
 * `${origin}/feed`.
 */
// Match the client's feature inventory without granting access to other apps.
export const OAUTH_SCOPE = [
  'atproto',
  'repo:app.bsky.feed.post?action=create&action=delete',
  'repo:app.bsky.feed.like?action=create&action=delete',
  'repo:app.bsky.feed.repost?action=create&action=delete',
  'repo:app.bsky.graph.follow?action=create&action=delete',
  'repo:app.bsky.graph.block?action=create&action=delete',
  'rpc:app.bsky.actor.getPreferences?aud=did:web:api.bsky.app%23bsky_appview',
  'rpc:app.bsky.actor.getProfile?aud=did:web:api.bsky.app%23bsky_appview',
  'rpc:app.bsky.actor.getProfiles?aud=did:web:api.bsky.app%23bsky_appview',
  'rpc:app.bsky.feed.getFeed?aud=did:web:api.bsky.app%23bsky_appview',
  'rpc:app.bsky.feed.getFeedGenerators?aud=did:web:api.bsky.app%23bsky_appview',
  'rpc:app.bsky.feed.getPosts?aud=did:web:api.bsky.app%23bsky_appview',
  'rpc:app.bsky.graph.muteActor?aud=did:web:api.bsky.app%23bsky_appview',
  'rpc:app.bsky.graph.unmuteActor?aud=did:web:api.bsky.app%23bsky_appview',
  'rpc:app.bsky.notification.listNotifications?aud=did:web:api.bsky.app%23bsky_appview',
  'rpc:app.bsky.notification.updateSeen?aud=did:web:api.bsky.app%23bsky_appview',
  // Feedback is method-scoped because each selected generator has its own DID.
  'rpc:app.bsky.feed.sendInteractions?aud=*',
].join(' ')
export const OAUTH_REDIRECT_PATH = '/feed'

export interface OAuthClientMetadata {
  readonly client_id: string
  readonly client_name: string
  readonly client_uri: string
  readonly redirect_uris: readonly string[]
  readonly grant_types: readonly string[]
  readonly response_types: readonly string[]
  readonly scope: string
  readonly token_endpoint_auth_method: 'none'
  readonly application_type: 'web'
  readonly dpop_bound_access_tokens: true
}

export function createOAuthClientMetadata(publicOrigin: string): OAuthClientMetadata {
  const url = new URL(publicOrigin)
  if (
    url.protocol !== 'https:' ||
    url.port !== '' ||
    url.pathname !== '/' ||
    url.search !== '' ||
    url.hash !== '' ||
    url.username !== '' ||
    url.password !== ''
  ) {
    throw new Error(
      'BENDAY_PUBLIC_ORIGIN must be an https origin with no port, path or credentials',
    )
  }

  const origin = url.origin
  return {
    client_id: `${origin}/oauth-client-metadata.json`,
    client_name: 'benday',
    client_uri: origin,
    redirect_uris: [`${origin}${OAUTH_REDIRECT_PATH}`],
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    scope: OAUTH_SCOPE,
    token_endpoint_auth_method: 'none',
    application_type: 'web',
    dpop_bound_access_tokens: true,
  }
}
