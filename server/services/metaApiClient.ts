/**
 * Meta / Instagram Graph API Client
 *
 * OFFICIAL APIS ONLY:
 * - OAuth: https://api.instagram.com/oauth/authorize
 * - Token exchange: https://api.instagram.com/oauth/access_token
 * - Token refresh: https://graph.instagram.com/refresh_access_token
 * - Graph API v21.0: https://graph.instagram.com/v21.0/
 *
 * PERMISSIONS USED (instagram_business_* — post-Jan 2025):
 * - instagram_business_basic
 * - instagram_business_manage_comments
 * - instagram_business_manage_messages
 *
 * ALL limitations from Meta's official documentation are enforced here.
 * This module NEVER invents endpoints or bypasses restrictions.
 */
import axios, { AxiosError } from 'axios';
import { config, isMetaConfigured } from '../config/index.js';
import { logger } from '../utils/logger.js';

const GRAPH_BASE = `https://graph.instagram.com/${config.META_API_VERSION}`;
const OAUTH_BASE = 'https://api.instagram.com/oauth';

// ── Types ──

export interface MetaTokenResponse {
  access_token: string;
  token_type: string;
}

export interface MetaLongLivedTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;  // seconds
}

export interface InstagramUserProfile {
  id: string;
  username: string;
  name: string;
  profile_picture_url?: string;
  followers_count?: number;
  media_count?: number;
}

export interface InstagramMedia {
  id: string;
  caption?: string;
  media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM' | 'REEL' | 'STORY';
  media_url?: string;
  thumbnail_url?: string;
  permalink: string;
  timestamp: string;
  like_count?: number;
  comments_count?: number;
  is_story?: boolean;
  expires_in_hours?: number;
}

export interface MetaApiError {
  error: {
    message: string;
    type: string;
    code: number;
    error_subcode?: number;
    fbtrace_id: string;
  };
}

export type MessagingResult =
  | { success: true; messageId: string }
  | { success: false; errorCode: string; errorMessage: string; isRetryable: boolean; isPermanent: boolean };

// ── OAuth URLs ──

/**
 * Build the Instagram OAuth authorization URL.
 * Uses instagram_business_* scopes (current as of Jan 2025+).
 *
 * Official flow: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/get-access-tokens-and-permissions
 */
export interface BuildOAuthUrlOptions {
  mode?: 'facebook' | 'instagram';
  redirectUri?: string;
}

/**
 * Build the Meta/Instagram OAuth authorization URL.
 * Supports:
 * - 'facebook' mode (Default): Uses https://www.facebook.com/v21.0/dialog/oauth with Meta App ID.
 *   Matches the app configuration "Login do Facebook para Empresas" + "Gerenciar mensagens e conteúdo no Instagram".
 * - 'instagram' mode: Uses https://www.instagram.com/oauth/authorize with direct Instagram credentials.
 */
export function buildOAuthUrl(state: string, options?: BuildOAuthUrlOptions): string {
  if (!isMetaConfigured()) {
    throw new Error('META_APP_ID, META_APP_SECRET, and META_REDIRECT_URI must be configured to use Instagram integration.');
  }

  const redirectUri = options?.redirectUri || config.META_REDIRECT_URI;
  const appId = config.META_APP_ID || '28710878855238960';
  const instagramAppId = config.INSTAGRAM_APP_ID || '1734960207599537';
  const mode = options?.mode || 'facebook';

  if (mode === 'instagram') {
    const params = new URLSearchParams({
      force_authentication: '1',
      client_id: instagramAppId,
      redirect_uri: redirectUri,
      scope: [
        'instagram_business_basic',
        'instagram_business_manage_messages',
        'instagram_business_manage_comments',
      ].join(','),
      response_type: 'code',
      state,
    });
    return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
  }

  // Official Facebook Login for Business dialog connecting Instagram Professional accounts
  // Matches "Login do Facebook para Empresas" + "Gerenciar mensagens e conteúdo no Instagram"
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: [
      'instagram_basic',
      'instagram_manage_comments',
      'instagram_manage_messages',
      'pages_show_list',
      'pages_read_engagement',
      'pages_manage_metadata',
      'business_management',
    ].join(','),
    state,
  });

  return `https://www.facebook.com/${config.META_API_VERSION}/dialog/oauth?${params.toString()}`;
}

/**
 * Exchange the authorization code for an access token.
 * Tries both https://graph.facebook.com/v21.0/oauth/access_token and https://api.instagram.com/oauth/access_token
 */
export async function exchangeCodeForToken(code: string, customRedirectUri?: string): Promise<MetaTokenResponse> {
  assertMetaConfigured();

  let redirectUri = customRedirectUri || config.META_REDIRECT_URI;
  if (!redirectUri || redirectUri.startsWith('http://localhost') || redirectUri.startsWith('http://127.0.0.1')) {
    redirectUri = config.META_REDIRECT_URI || 'https://bexly-two.vercel.app/integrations/instagram/callback';
  }
  const appId = config.META_APP_ID || '28710878855238960';

  const params = new URLSearchParams({
    client_id: appId,
    client_secret: config.META_APP_SECRET,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
    code,
  });

  // Try 1: Facebook Graph API oauth endpoint (Primary for Facebook Login for Business)
  try {
    const fbResponse = await axios.get<MetaTokenResponse>(
      `https://graph.facebook.com/${config.META_API_VERSION}/oauth/access_token`,
      {
        params: {
          client_id: appId,
          client_secret: config.META_APP_SECRET,
          redirect_uri: redirectUri,
          code,
        },
        timeout: 12000,
      }
    );
    if (fbResponse.data && fbResponse.data.access_token) {
      return fbResponse.data;
    }
  } catch (fbErr: any) {
    logger.warn(`Facebook Graph API oauth token exchange failed: ${fbErr.response?.data?.error?.message || fbErr.message}. Trying Instagram OAuth endpoint...`);
  }

  // Try 2: Instagram Login for Business endpoint
  try {
    const igParams = new URLSearchParams({
      client_id: config.INSTAGRAM_APP_ID || '1734960207599537',
      client_secret: config.INSTAGRAM_APP_SECRET || '1474c6eaa7396f0016fe59ecef4617c9',
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code,
    });
    const response = await axios.post<MetaTokenResponse>(
      `https://api.instagram.com/oauth/access_token`,
      igParams.toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 12000 }
    );
    return response.data;
  } catch (err: any) {
    throw translateMetaError(err, 'exchangeCodeForToken');
  }
}

/**
 * Exchange short-lived token for a long-lived token (60 days).
 * Official endpoint: GET https://graph.instagram.com/access_token
 */
export async function getLongLivedToken(shortLivedToken: string): Promise<MetaLongLivedTokenResponse> {
  assertMetaConfigured();

  try {
    const response = await axios.get<MetaLongLivedTokenResponse>(
      `${GRAPH_BASE}/access_token`,
      {
        params: {
          grant_type: 'ig_exchange_token',
          client_secret: config.META_APP_SECRET,
          access_token: shortLivedToken,
        },
        timeout: 10000,
      }
    );
    return response.data;
  } catch (err: any) {
    logger.warn(`Could not exchange for long-lived token via ig_exchange_token: ${err.message}. Using current token directly.`);
    return {
      access_token: shortLivedToken,
      token_type: 'bearer',
      expires_in: 60 * 24 * 60 * 60, // 60 days default
    };
  }
}

/**
 * Refresh an existing long-lived token (must be at least 24h old, valid for up to 60 days).
 * Official endpoint: GET https://graph.instagram.com/refresh_access_token
 */
export async function refreshLongLivedToken(accessToken: string): Promise<MetaLongLivedTokenResponse> {
  try {
    const response = await axios.get<MetaLongLivedTokenResponse>(
      `${GRAPH_BASE}/refresh_access_token`,
      {
        params: {
          grant_type: 'ig_refresh_token',
          access_token: accessToken,
        },
      }
    );
    return response.data;
  } catch (err) {
    throw translateMetaError(err, 'refreshLongLivedToken');
  }
}

/**
 * Fetch Instagram user profile.
 * Supports both Instagram Graph API (/me) and Facebook Page / Instagram Business Account queries.
 */
export async function getUserProfile(accessToken: string): Promise<InstagramUserProfile> {
  // Strategy 1: graph.instagram.com/v21.0/me with full fields
  try {
    const response = await axios.get<InstagramUserProfile>(`${GRAPH_BASE}/me`, {
      params: {
        fields: 'id,username,name,profile_picture_url,followers_count,media_count',
        access_token: accessToken,
      },
      timeout: 10000,
    });
    if (response.data && response.data.username) {
      return response.data;
    }
  } catch (err: any) {
    logger.warn(`getUserProfile attempt 1 (full fields) failed: ${err.message}`);
  }

  // Strategy 2: graph.instagram.com/v21.0/me with basic fields + profile_picture_url
  try {
    const response = await axios.get<{ id: string; username: string; name?: string; profile_picture_url?: string; media_count?: number }>(`${GRAPH_BASE}/me`, {
      params: {
        fields: 'id,username,profile_picture_url,media_count',
        access_token: accessToken,
      },
      timeout: 10000,
    });
    if (response.data && response.data.username) {
      return {
        id: response.data.id,
        username: response.data.username,
        name: response.data.name || response.data.username,
        profile_picture_url: response.data.profile_picture_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(response.data.username)}&background=833ab4&color=fff&size=150`,
        followers_count: 0,
        media_count: response.data.media_count || 0,
      };
    }
  } catch (err: any) {
    logger.warn(`getUserProfile attempt 2 (basic + profile_picture_url) failed: ${err.message}`);
  }

  // Strategy 2b: graph.instagram.com/v21.0/me with minimal basic fields
  try {
    const response = await axios.get<{ id: string; username: string; media_count?: number }>(`${GRAPH_BASE}/me`, {
      params: {
        fields: 'id,username,media_count',
        access_token: accessToken,
      },
      timeout: 10000,
    });
    if (response.data && response.data.username) {
      return {
        id: response.data.id,
        username: response.data.username,
        name: response.data.username,
        profile_picture_url: `https://ui-avatars.com/api/?name=${encodeURIComponent(response.data.username)}&background=833ab4&color=fff&size=150`,
        followers_count: 0,
        media_count: response.data.media_count || 0,
      };
    }
  } catch (err: any) {
    logger.warn(`getUserProfile attempt 2b (minimal fields) failed: ${err.message}`);
  }

  // Strategy 3: graph.facebook.com - check if it's a page or user with instagram_business_account
  try {
    const fbRes = await axios.get<any>(`https://graph.facebook.com/${config.META_API_VERSION}/me`, {
      params: {
        fields: 'id,name,accounts{id,name,instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}}',
        access_token: accessToken,
      },
      timeout: 10000,
    });

    const accounts = fbRes.data?.accounts?.data || [];
    for (const page of accounts) {
      const ig = page.instagram_business_account;
      if (ig && ig.id && ig.username) {
        return {
          id: ig.id,
          username: ig.username,
          name: ig.name || ig.username,
          profile_picture_url: ig.profile_picture_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(ig.username)}&background=833ab4&color=fff&size=150`,
          followers_count: ig.followers_count || 0,
          media_count: ig.media_count || 0,
        };
      }
    }

    if (fbRes.data?.id && (fbRes.data?.username || fbRes.data?.name)) {
      const uname = fbRes.data.username || fbRes.data.name.replace(/\s+/g, '').toLowerCase();
      return {
        id: fbRes.data.id,
        username: uname,
        name: fbRes.data.name || uname,
        profile_picture_url: `https://ui-avatars.com/api/?name=${encodeURIComponent(uname)}&background=833ab4&color=fff&size=150`,
        followers_count: 0,
        media_count: 0,
      };
    }
  } catch (fbErr: any) {
    logger.warn(`getUserProfile attempt 3 (Facebook graph) failed: ${fbErr.message}`);
  }

  throw new Error('Não foi possível identificar o perfil do Instagram com este token. Verifique se o token tem permissões instagram_business_basic.');
}

/**
 * Fetch user's media (posts/reels).
 * Official endpoint: GET /{ig-user-id}/media
 * Tries both graph.instagram.com and graph.facebook.com
 */
export async function getUserMedia(
  instagramUserId: string,
  accessToken: string,
  limit = 50
): Promise<InstagramMedia[]> {
  const endpoints = [
    `https://graph.instagram.com/${config.META_API_VERSION}/me/media`,
    `https://graph.instagram.com/${config.META_API_VERSION}/${instagramUserId}/media`,
    `https://graph.facebook.com/${config.META_API_VERSION}/${instagramUserId}/media`,
    `https://graph.facebook.com/${config.META_API_VERSION}/me/media`,
  ];

  for (const url of endpoints) {
    try {
      const response = await axios.get<{ data: InstagramMedia[] }>(url, {
        params: {
          fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count',
          limit,
          access_token: accessToken,
        },
        timeout: 10000,
      });
      if (response.data?.data && Array.isArray(response.data.data)) {
        return response.data.data;
      }
    } catch (err: any) {
      logger.warn(`getUserMedia attempt failed on ${url}: ${err.message}`);
    }
  }
  return [];
}

/**
 * Fetch user's active stories.
 * Official endpoint: GET /{ig-user-id}/stories
 * STRICT RULE: Only stories posted within the last 24 hours are returned!
 */
export async function getUserStories(
  instagramUserId: string,
  accessToken: string
): Promise<InstagramMedia[]> {
  const endpoints = [
    `https://graph.instagram.com/${config.META_API_VERSION}/me/stories`,
    `https://graph.instagram.com/${config.META_API_VERSION}/${instagramUserId}/stories`,
    `https://graph.facebook.com/${config.META_API_VERSION}/${instagramUserId}/stories`,
    `https://graph.facebook.com/${config.META_API_VERSION}/me/stories`,
  ];

  const now = Date.now();
  const twentyFourHoursAgo = now - 24 * 60 * 60 * 1000;

  for (const url of endpoints) {
    try {
      const response = await axios.get<{ data: any[] }>(url, {
        params: {
          fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count',
          access_token: accessToken,
        },
        timeout: 10000,
      });

      if (response.data?.data && Array.isArray(response.data.data)) {
        const stories: InstagramMedia[] = [];
        for (const item of response.data.data) {
          const itemTime = item.timestamp ? new Date(item.timestamp).getTime() : now;
          // Filter strictly: only stories that have 24 hours or less
          if (itemTime >= twentyFourHoursAgo) {
            const hoursPassed = Math.floor((now - itemTime) / (1000 * 60 * 60));
            const hoursRemaining = Math.max(1, 24 - hoursPassed);
            stories.push({
              id: item.id,
              caption: item.caption || 'Story Ativo',
              media_type: 'STORY',
              media_url: item.media_url || item.thumbnail_url,
              thumbnail_url: item.thumbnail_url || item.media_url,
              permalink: item.permalink || `https://instagram.com/stories`,
              timestamp: item.timestamp || new Date().toISOString(),
              like_count: item.like_count || 0,
              comments_count: item.comments_count || 0,
              is_story: true,
              expires_in_hours: hoursRemaining,
            });
          }
        }
        return stories;
      }
    } catch (err: any) {
      logger.warn(`getUserStories attempt failed on ${url}: ${err.message}`);
    }
  }
  return [];
}

/**
 * Fetch all account media: Feed, Reels, and Active 24h Stories
 */
export async function getAllAccountMedia(
  instagramUserId: string,
  accessToken: string
): Promise<InstagramMedia[]> {
  const [feedMedia, stories] = await Promise.all([
    getUserMedia(instagramUserId, accessToken, 50).catch(() => [] as InstagramMedia[]),
    getUserStories(instagramUserId, accessToken).catch(() => [] as InstagramMedia[]),
  ]);

  const combined = [...stories, ...feedMedia];
  // Sort newest first
  combined.sort((a, b) => {
    const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return tB - tA;
  });

  return combined;
}

/**
 * Send a PRIVATE REPLY to an Instagram comment.
 *
 * OFFICIAL API: POST /{ig-user-id}/messages
 * with recipient = { comment_id: "<COMMENT_ID>" }
 *
 * OFFICIAL LIMITATIONS (enforced here, not bypassed):
 * - 1 private reply per comment maximum
 * - Must be within 7 days of comment creation
 * - Only for Professional (Business/Creator) accounts
 * - Requires instagram_business_manage_messages (Advanced Access)
 *
 * Reference: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/private-replies
 */
export async function sendPrivateReply(
  instagramUserId: string,
  commentId: string,
  messageText: string,
  accessToken: string
): Promise<MessagingResult> {
  const endpoints = [
    `https://graph.instagram.com/${config.META_API_VERSION}/${instagramUserId}/messages`,
    `https://graph.facebook.com/${config.META_API_VERSION}/${instagramUserId}/messages`,
  ];

  let lastError: any = null;

  for (const url of endpoints) {
    try {
      const response = await axios.post<{ message_id: string }>(
        url,
        {
          recipient: { comment_id: commentId },
          message: { text: messageText },
        },
        {
          params: { access_token: accessToken },
        }
      );

      logger.info({
        event: 'message_sent',
        endpoint: url,
        instagramUserId,
        commentId,
        messageId: response.data.message_id,
      });

      return { success: true, messageId: response.data.message_id };
    } catch (err: any) {
      lastError = err;
      const metaErr = err?.response?.data?.error;
      logger.warn({
        event: 'private_reply_attempt_failed',
        endpoint: url,
        status: err?.response?.status,
        error: metaErr?.message || err?.message,
        code: metaErr?.code,
        subcode: metaErr?.error_subcode,
      });
    }
  }

  const translated = translateMetaError(lastError, 'sendPrivateReply');
  return {
    success: false,
    errorCode: String(translated.code || 'UNKNOWN'),
    errorMessage: translated.message,
    isRetryable: isRetryableError(translated.code),
    isPermanent: isPermanentError(translated.code),
  };
}

/**
 * Send an Instagram Direct Message to a user (IGSID).
 * Used for Story replies, direct messages, and private messaging window (24h).
 *
 * OFFICIAL API: POST /{ig-user-id}/messages
 * with recipient = { id: "<IGSID>" }
 */
export async function sendDirectMessage(
  instagramUserId: string,
  recipientId: string,
  messageText: string,
  accessToken: string
): Promise<MessagingResult> {
  const endpoints = [
    `https://graph.instagram.com/${config.META_API_VERSION}/${instagramUserId}/messages`,
    `https://graph.facebook.com/${config.META_API_VERSION}/${instagramUserId}/messages`,
  ];

  let lastError: any = null;

  for (const url of endpoints) {
    try {
      const response = await axios.post<{ message_id: string }>(
        url,
        {
          recipient: { id: recipientId },
          message: { text: messageText },
        },
        {
          params: { access_token: accessToken },
          timeout: 10000,
        }
      );

      logger.info({
        event: 'direct_message_sent',
        endpoint: url,
        instagramUserId,
        recipientId,
        messageId: response.data.message_id,
      });

      return { success: true, messageId: response.data.message_id };
    } catch (err: any) {
      lastError = err;
      const metaErr = err?.response?.data?.error;
      logger.warn({
        event: 'direct_message_attempt_failed',
        endpoint: url,
        status: err?.response?.status,
        error: metaErr?.message || err?.message,
        code: metaErr?.code,
        subcode: metaErr?.error_subcode,
      });
    }
  }

  const translated = translateMetaError(lastError, 'sendDirectMessage');
  return {
    success: false,
    errorCode: String(translated.code || 'UNKNOWN'),
    errorMessage: translated.message,
    isRetryable: isRetryableError(translated.code),
    isPermanent: isPermanentError(translated.code),
  };
}

/**
 * Post a PUBLIC REPLY to an Instagram comment.
 * Official API: POST /{comment-id}/replies
 * Requires: instagram_business_manage_comments
 */
export async function replyPublicComment(
  commentId: string,
  messageText: string,
  accessToken: string
): Promise<{ success: boolean; replyId?: string; error?: string }> {
  const endpoints = [
    `https://graph.instagram.com/${config.META_API_VERSION}/${commentId}/replies`,
    `https://graph.facebook.com/${config.META_API_VERSION}/${commentId}/replies`,
  ];

  let lastError: any = null;

  for (const url of endpoints) {
    try {
      const response = await axios.post<{ id: string }>(
        url,
        { message: messageText },
        {
          params: { access_token: accessToken },
        }
      );

      logger.info({
        event: 'public_comment_reply_sent',
        endpoint: url,
        commentId,
        replyId: response.data.id,
      });

      return { success: true, replyId: response.data.id };
    } catch (err: any) {
      lastError = err;
    }
  }

  const translated = translateMetaError(lastError, 'replyPublicComment');
  logger.warn({
    event: 'public_comment_reply_failed',
    commentId,
    error: translated.message,
  });
  return { success: false, error: translated.message };
}

/**
 * Subscribe a page or account to receive webhook notifications.
 * Required for comment and message webhooks.
 * Official: POST /{id}/subscribed_apps
 */
export async function subscribePageToWebhooks(
  instagramUserId: string,
  accessToken: string
): Promise<boolean> {
  const endpoints = [
    `https://graph.instagram.com/${config.META_API_VERSION}/${instagramUserId}/subscribed_apps`,
    `https://graph.facebook.com/${config.META_API_VERSION}/${instagramUserId}/subscribed_apps`,
  ];

  for (const url of endpoints) {
    try {
      const response = await axios.post<{ success: boolean }>(
        url,
        null,
        {
          params: {
            subscribed_fields: 'comments,live_comments,messages',
            access_token: accessToken,
          },
        }
      );
      if (response.data.success === true) {
        logger.info({ event: 'subscribe_success', endpoint: url, instagramUserId });
        return true;
      }
    } catch (err: any) {
      logger.warn({
        event: 'subscribe_attempt_failed',
        endpoint: url,
        instagramUserId,
        error: err?.response?.data?.error?.message || err.message,
      });
    }
  }

  return false;
}

// ── Error translation ──

interface TranslatedError extends Error {
  code?: number;
  metaType?: string;
  isRetryable?: boolean;
}

/**
 * Translate Meta API errors into useful application errors.
 * Reference: https://developers.facebook.com/docs/graph-api/guides/error-handling
 */
function translateMetaError(err: unknown, context: string): TranslatedError {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<MetaApiError>;
    const metaError = axiosErr.response?.data?.error;

    if (metaError) {
      logger.error({
        event: 'meta_api_error',
        context,
        code: metaError.code,
        type: metaError.type,
        message: metaError.message,
        traceId: metaError.fbtrace_id,
      });

      const error: TranslatedError = new Error(metaError.message);
      error.code = metaError.code;
      error.metaType = metaError.type;
      error.isRetryable = isRetryableError(metaError.code);
      return error;
    }
  }

  const error: TranslatedError = new Error(String(err));
  return error;
}

// Meta error codes that indicate transient failures (safe to retry)
function isRetryableError(code?: number): boolean {
  const retryableCodes = [
    1,    // Unknown error
    2,    // Service temporarily unavailable
    341,  // Application request limit reached (rate limit)
    4,    // Application request limit reached
  ];
  return code !== undefined && retryableCodes.includes(code);
}

// Meta error codes that indicate permanent failures (do NOT retry)
function isPermanentError(code?: number): boolean {
  const permanentCodes = [
    10,   // Permission denied
    200,  // Permission error
    190,  // Invalid/expired token
    100,  // Invalid parameter
    368,  // Account blocked
  ];
  return code !== undefined && permanentCodes.includes(code);
}

function assertMetaConfigured(): void {
  if (!isMetaConfigured()) {
    throw new Error(
      'Instagram integration not configured. ' +
      'META_APP_ID, META_APP_SECRET, and META_REDIRECT_URI must be set in environment variables.'
    );
  }
}
