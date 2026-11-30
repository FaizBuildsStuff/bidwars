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
 * Initializes the Discord Embedded App SDK.
 * Uses the READY event (no OAuth popup) to get user identity — this avoids
 * the "Failed to Launch Activity" error that happens when authorize() is called
 * inside a restricted Discord Activity context.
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

  // Not inside a Discord Activity iframe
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

    // ── Step 1: Wait for Discord iframe to be ready (no popup, no OAuth) ──
    await Promise.race([
      sdkInstance.ready(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Discord SDK ready() timed out after 15s')), 15_000)
      ),
    ]);

    // ── Step 2: Authorize with identify scope to get an access_token ──
    // We catch failures gracefully — if authorization fails (e.g. popup blocked),
    // we still return a usable context from the query params / instanceId.
    let username = 'Discord Bidder';
    let userId = `discord-${(sdkInstance.instanceId ?? Date.now().toString(36)).slice(0, 10)}`;
    let avatarUrl: string | null = null;

    try {
      const { code } = await Promise.race([
        sdkInstance.commands.authorize({
          client_id: clientId,
          response_type: 'code',
          state: '',
          scope: ['identify'],
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Discord authorize timed out')), 8_000)
        ),
      ]);

      const tokenRes = await fetch('/api/discord/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });

      if (tokenRes.ok) {
        const tokenData = (await tokenRes.json()) as {
          access_token: string;
          user?: { id: string; username: string; avatarUrl: string | null } | null;
        };

        const auth = await sdkInstance.commands.authenticate({
          access_token: tokenData.access_token,
        });

        const authUser = auth.user;
        username =
          tokenData.user?.username ||
          authUser?.global_name ||
          authUser?.username ||
          'Discord Bidder';
        userId =
          tokenData.user?.id ||
          authUser?.id ||
          `discord-${sdkInstance.instanceId?.slice(0, 10) ?? Date.now().toString(36)}`;
        avatarUrl =
          tokenData.user?.avatarUrl ||
          (authUser?.avatar
            ? `https://cdn.discordapp.com/avatars/${authUser.id}/${authUser.avatar}.png?size=128`
            : null);
      }
    } catch (authErr) {
      // Authorization failed (popup blocked, timeout, etc.) — use fallback identity.
      // The activity still launches — we just won't have the real username.
      console.warn('[DiscordSDK] Auth failed, using fallback identity:', authErr);
    }

    // ── Step 3: Fetch VC participants (optional) ──
    let participants: DiscordParticipant[] = [];
    try {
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

    return {
      isEmbedded: true,
      authenticated: username !== 'Discord Bidder',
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
