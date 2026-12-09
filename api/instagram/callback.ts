import type { Request, Response } from 'express';

const INSTAGRAM_APP_ID = process.env.INSTAGRAM_APP_ID || '1734960207599537';
const INSTAGRAM_APP_SECRET = process.env.INSTAGRAM_APP_SECRET || '1474c6eaa7396f0016fe59ecef4617c9';
const META_APP_ID = process.env.META_APP_ID || '28710878855238960';
const META_APP_SECRET = process.env.META_APP_SECRET || '7b4fc711eea8e8f88fe96e3f87c74d15';
const META_API_VERSION = process.env.META_API_VERSION || 'v21.0';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://cltxvvjbukzjktsdrknc.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_lypigBq62VpJTg2OzGjahQ_SGho2dlD';

async function syncConnectedAccountToSupabase(params: {
  id: string;
  username: string;
  accessToken: string;
}) {
  try {
    const existingRes = await fetch(
      `${SUPABASE_URL}/rest/v1/bexly_automations?select=id,rules&order=updated_at.desc&limit=1`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      }
    );
    const existingRows = existingRes.ok ? await existingRes.json() : [];
    const existingRow = Array.isArray(existingRows) && existingRows.length > 0 ? existingRows[0] : null;

    if (existingRow?.id) {
      await fetch(`${SUPABASE_URL}/rest/v1/bexly_automations?id=eq.${encodeURIComponent(existingRow.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
        body: JSON.stringify({
          instagram_user_id: params.id,
          username: params.username,
          access_token: params.accessToken,
          updated_at: new Date().toISOString(),
        }),
      });
    } else {
      await fetch(`${SUPABASE_URL}/rest/v1/bexly_automations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
        body: JSON.stringify({
          id: params.id,
          instagram_user_id: params.id,
          username: params.username,
          access_token: params.accessToken,
          rules: [],
          updated_at: new Date().toISOString(),
        }),
      });
    }
  } catch (err) {
    console.warn('[Callback API] Erro ao persistir conta OAuth no Supabase:', err);
  }
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { code, state } = req.body || {};

  if (!code) {
    return res.status(400).json({ error: 'Code is required' });
  }

  let redirectUri = 'https://bexly-two.vercel.app/integrations/instagram/callback';
  if (state) {
    try {
      const decoded = JSON.parse(Buffer.from(state, 'base64').toString('utf8'));
      if (decoded.redirectUri) redirectUri = decoded.redirectUri;
    } catch {
      // ignore
    }
  }

  try {
    let accessToken = '';

    // 1. Try Instagram OAuth endpoint
    const igForm = new URLSearchParams({
      client_id: INSTAGRAM_APP_ID,
      client_secret: INSTAGRAM_APP_SECRET,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code,
    });

    const igTokenRes = await fetch('https://api.instagram.com/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: igForm.toString(),
    });

    if (igTokenRes.ok) {
      const data = await igTokenRes.json();
      accessToken = data.access_token;
    } else {
      // 2. Fallback to Facebook Graph OAuth
      const fbUrl = `https://graph.facebook.com/${META_API_VERSION}/oauth/access_token?` + new URLSearchParams({
        client_id: META_APP_ID,
        client_secret: META_APP_SECRET,
        redirect_uri: redirectUri,
        code,
      }).toString();

      const fbTokenRes = await fetch(fbUrl);
      if (fbTokenRes.ok) {
        const data = await fbTokenRes.json();
        accessToken = data.access_token;
      } else {
        const errJson = await igTokenRes.json().catch(() => ({}));
        return res.status(400).json({
          error: 'token_exchange_failed',
          message: errJson.error_message || 'Falha ao trocar código de autorização por token.',
        });
      }
    }

    // 3. Try to exchange for 60-day long-lived token
    try {
      const longRes = await fetch(`https://graph.instagram.com/access_token?` + new URLSearchParams({
        grant_type: 'ig_exchange_token',
        client_secret: INSTAGRAM_APP_SECRET,
        access_token: accessToken,
      }).toString());
      if (longRes.ok) {
        const longData = await longRes.json();
        if (longData.access_token) {
          accessToken = longData.access_token;
        }
      }
    } catch {
      // keep short token if long-lived exchange fails
    }

    // 4. Fetch User Profile (multi-strategy for Instagram Business Login & Facebook Graph OAuth)
    let profile: {
      id: string;
      username: string;
      name?: string;
      profile_picture_url?: string;
      followers_count?: number;
      media_count?: number;
    } = { id: 'ig_' + Date.now(), username: 'instagram_user', name: 'Instagram User', profile_picture_url: '' };

    const profileEndpoints = [
      `https://graph.instagram.com/${META_API_VERSION}/me?` + new URLSearchParams({
        fields: 'id,username,name,profile_picture_url,followers_count,media_count',
        access_token: accessToken,
      }).toString(),
      `https://graph.instagram.com/${META_API_VERSION}/me?` + new URLSearchParams({
        fields: 'id,username,profile_picture_url,media_count',
        access_token: accessToken,
      }).toString(),
    ];

    for (const url of profileEndpoints) {
      try {
        const profRes = await fetch(url);
        if (profRes.ok) {
          const data = await profRes.json();
          if (data?.username || data?.profile_picture_url) {
            profile = { ...profile, ...data };
            if (profile.profile_picture_url) break;
          }
        }
      } catch {
        // try next endpoint
      }
    }

    // Fallback: Facebook Graph API (Page -> Instagram Business Account)
    if (!profile.profile_picture_url) {
      try {
        const fbProfRes = await fetch(
          `https://graph.facebook.com/${META_API_VERSION}/me?` + new URLSearchParams({
            fields: 'id,name,accounts{instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}}',
            access_token: accessToken,
          }).toString()
        );
        if (fbProfRes.ok) {
          const fbData = await fbProfRes.json();
          const pages = fbData?.accounts?.data || [];
          for (const page of pages) {
            if (page?.instagram_business_account) {
              profile = { ...profile, ...page.instagram_business_account };
              break;
            }
          }
        }
      } catch {
        // keep whatever we got
      }
    }

    const finalUsername = profile.username || 'instagram_user';
    const finalProfilePic =
      profile.profile_picture_url ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(finalUsername)}&background=833ab4&color=fff&size=150`;

    // 5. Persist fresh OAuth token & account to Supabase so future reloads always fetch the official photo
    await syncConnectedAccountToSupabase({
      id: String(profile.id),
      username: finalUsername,
      accessToken,
    });

    const account = {
      id: String(profile.id),
      instagramUserId: String(profile.id),
      instagramBusinessId: String(profile.id),
      username: finalUsername,
      name: profile.name || finalUsername,
      profilePictureUrl: finalProfilePic,
      profile_picture_url: finalProfilePic,
      followersCount: profile.followers_count || 0,
      mediaCount: profile.media_count || 0,
      connectionStatus: 'connected',
      connectedAt: new Date().toISOString(),
      accessToken,
    };

    return res.status(200).json({
      success: true,
      account,
      message: 'Instagram conectado com sucesso via Vercel!',
    });
  } catch (err: any) {
    return res.status(500).json({
      error: 'internal_error',
      message: err.message || 'Erro interno no callback da Vercel.',
    });
  }
}

