'use client';

import { DiscordSDK } from '@discord/embedded-app-sdk';

export interface DiscordParticipant {
  id: string;
  username: string;
  avatarUrl: string | null;
}

export interface DiscordContextInfo {
  isEmbedded: boolean;
  authenticated: boolean;
  username: string;
  userId: string;
  avatarUrl: string | null;
  instanceId: string | null;
  channelId: string | null;
  participants: DiscordParticipant[];
}

let sdkInstance: DiscordSDK | null = null;

/**
 * Initializes the Discord Embedded App SDK with OAuth2 authentication
 * when running inside a Discord Activity iframe.
 * Falls back cleanly to standalone mode outside Discord.
 */
export async function initDiscordActivity(): Promise<DiscordContextInfo> {
  if (typeof window === 'undefined') {
    return {
      isEmbedded: false,
      authenticated: false,
      username: 'Challenger',
      userId: 'local-human',
      avatarUrl: null,
      instanceId: null,
      channelId: null,
      participants: [],
    };
  }

  const params = new URLSearchParams(window.location.search);
  const frameId = params.get('frame_id');
  const queryInstanceId = params.get('instance_id');
  const queryChannelId = params.get('channel_id');
  const clientId = process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID;

  if (!frameId || !clientId) {
    return {
      isEmbedded: Boolean(frameId),
      authenticated: false,
      username: frameId ? 'Discord Bidder' : 'Challenger',
      userId: frameId ? `discord-${Date.now().toString(36)}` : 'local-human',
      avatarUrl: null,
      instanceId: queryInstanceId,
      channelId: queryChannelId,
      participants: [],
    };
  }

  try {
    if (!sdkInstance) {
      sdkInstance = new DiscordSDK(clientId);
    }
    await sdkInstance.ready();

    // OAuth2 Authorization + Server-side Token Exchange
    // Use ['identify'] only (all we need for username & avatar) + 10s timeout so it never hangs
    const { code } = await Promise.race([
      sdkInstance.commands.authorize({
        client_id: clientId,
        response_type: 'code',
        state: '',
        scope: ['identify'],
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Discord authorize timed out')), 10_000)
      ),
    ]);

    // Note: Discord Activities proxy routes relative paths through /.proxy/ automatically
    const tokenRes = await fetch('/api/discord/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });

    if (!tokenRes.ok) {
      throw new Error(`Token exchange failed (${tokenRes.status})`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      user?: { id: string; username: string; avatarUrl: string | null } | null;
    };

    const auth = await sdkInstance.commands.authenticate({
      access_token: tokenData.access_token,
    });

    // Fetch current Discord Activity voice-channel participants
    let participants: DiscordParticipant[] = [];
    try {
      // getInstanceParticipants may not exist in all SDK versions — cast to any
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sdkCommands = sdkInstance.commands as any;
      if (typeof sdkCommands.getInstanceParticipants === 'function') {
        const partRes = await sdkCommands.getInstanceParticipants();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        participants = ((partRes as any).participants || []).map((p: any) => ({
          id: p.id,
          username: p.global_name || p.username,
          avatarUrl: p.avatar
            ? `https://cdn.discordapp.com/avatars/${p.id}/${p.avatar}.png?size=128`
            : null,
        }));
      }
    } catch {
      participants = [];
    }

    const authUser = auth.user;
    const username =
      tokenData.user?.username || authUser?.global_name || authUser?.username || 'Discord Bidder';
    const userId = tokenData.user?.id || authUser?.id || `discord-${sdkInstance.instanceId.slice(0, 8)}`;
    const avatarUrl =
      tokenData.user?.avatarUrl ||
      (authUser?.avatar
        ? `https://cdn.discordapp.com/avatars/${authUser.id}/${authUser.avatar}.png?size=128`
        : null);

    return {
      isEmbedded: true,
      authenticated: true,
      username,
      userId,
      avatarUrl,
      instanceId: sdkInstance.instanceId || queryInstanceId,
      channelId: sdkInstance.channelId || queryChannelId,
      participants,
    };
  } catch (err) {
    console.warn('[DiscordSDK] Falling back to standalone mode:', err);
    return {
      isEmbedded: Boolean(frameId),
      authenticated: false,
      username: 'Discord Bidder',
      userId: `discord-${Date.now().toString(36)}`,
      avatarUrl: null,
      instanceId: sdkInstance?.instanceId ?? queryInstanceId ?? null,
      channelId: sdkInstance?.channelId ?? queryChannelId ?? null,
      participants: [],
    };
  }
}

export function getDiscordSDK(): DiscordSDK | null {
  return sdkInstance;
}
