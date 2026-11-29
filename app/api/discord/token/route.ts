import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { code } = (await req.json()) as { code?: string };
    if (!code) {
      return NextResponse.json({ error: 'Missing OAuth2 authorization code' }, { status: 400 });
    }

    const clientId = process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID;
    const clientSecret = process.env.DISCORD_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      return NextResponse.json(
        { error: 'Discord OAuth2 credentials are not configured on the server' },
        { status: 500 }
      );
    }

    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
      }),
    });

    if (!tokenRes.ok) {
      const text = await tokenRes.text();
      return NextResponse.json(
        { error: 'Discord token exchange failed', details: text },
        { status: tokenRes.status }
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token: string };

    // Fetch authenticated user profile
    const userRes = await fetch('https://discord.com/api/users/@me', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    const user = userRes.ok
      ? ((await userRes.json()) as {
          id: string;
          username: string;
          global_name?: string | null;
          avatar?: string | null;
        })
      : null;

    const avatarUrl =
      user && user.avatar
        ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
        : user
          ? `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(user.id) % BigInt(5))}.png`
          : null;

    return NextResponse.json({
      access_token: tokenData.access_token,
      user: user
        ? {
            id: user.id,
            username: user.global_name || user.username,
            avatarUrl,
          }
        : null,
    });
  } catch (err) {
    console.error('[api/discord/token] error:', err);
    return NextResponse.json({ error: 'Internal OAuth2 error' }, { status: 500 });
  }
}
