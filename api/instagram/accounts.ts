import type { Request, Response } from 'express';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://cltxvvjbukzjktsdrknc.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_lypigBq62VpJTg2OzGjahQ_SGho2dlD';

async function fetchLiveMetaProfile(accessToken?: string) {
  if (!accessToken || accessToken.startsWith('custom_') || accessToken.startsWith('saved_')) {
    return null;
  }

  // 1. Instagram Graph API (full fields)
  try {
    const res = await fetch(
      `https://graph.instagram.com/v21.0/me?fields=id,username,name,profile_picture_url,followers_count,media_count&access_token=${encodeURIComponent(accessToken)}`
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.profile_picture_url || data?.username) return data;
    }
  } catch {
    // try minimal fields next
  }

  // 2. Instagram Graph API (minimal fields including profile_picture_url)
  try {
    const res = await fetch(
      `https://graph.instagram.com/v21.0/me?fields=id,username,profile_picture_url,media_count&access_token=${encodeURIComponent(accessToken)}`
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.profile_picture_url || data?.username) return data;
    }
  } catch {
    // try facebook graph next
  }

  // 3. Facebook Graph API (Page -> Instagram Business Account)
  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/me?fields=id,name,accounts{instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}}&access_token=${encodeURIComponent(accessToken)}`
    );
    if (res.ok) {
      const data = await res.json();
      const pages = data?.accounts?.data || [];
      for (const p of pages) {
        if (p?.instagram_business_account) {
          return p.instagram_business_account;
        }
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export default async function handler(req: Request, res: Response) {
  try {
    const supaRes = await fetch(`${SUPABASE_URL}/rest/v1/bexly_automations?select=*&order=updated_at.desc&limit=5`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    });

    if (supaRes.ok) {
      const rows = await supaRes.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const accounts = await Promise.all(
          rows.map(async (r: any) => {
            const liveProfile = await fetchLiveMetaProfile(r.access_token);
            const username = liveProfile?.username || r.username;
            const realPic =
              liveProfile?.profile_picture_url ||
              r.profile_picture_url ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=833ab4&color=fff&size=150`;

            return {
              id: String(r.id || r.instagram_user_id),
              instagramUserId: String(r.instagram_user_id || r.id),
              instagramBusinessId: String(r.instagram_user_id || r.id),
              username,
              name: liveProfile?.name || username,
              profilePictureUrl: realPic,
              profile_picture_url: realPic,
              followersCount: liveProfile?.followers_count ?? 0,
              mediaCount: liveProfile?.media_count ?? 0,
              connectionStatus: 'connected',
              connectedAt: r.updated_at || new Date().toISOString(),
              accessToken: r.access_token,
            };
          })
        );

        return res.status(200).json({
          success: true,
          accounts,
        });
      }
    }
  } catch (err) {
    console.warn('[Accounts API] Erro ao consultar Supabase:', err);
  }

  return res.status(200).json({
    success: true,
    accounts: [],
  });
}
