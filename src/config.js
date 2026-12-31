const snowflake = /^\d{17,20}$/;
export const helperModes = { facebook: 'facebed', threads: 'fzthreads', instagram: 'oginstagram', tiktok: 'fxtiktok', twitter: 'fxembed', bluesky: 'fxembed', reddit: 'vxreddit' };
export function readConfig(env) {
  const testGuildId = (env.TEST_GUILD_ID ?? env.DISCORD_GUILD_ID) || null;
  if (testGuildId && !snowflake.test(testGuildId)) throw new Error('Invalid optional test server ID.');
  const channels = (env.TEST_CHANNEL_IDS ?? env.DISCORD_CHANNEL_IDS ?? '').split(',').map(s => s.trim()).filter(Boolean);
  if (channels.some(id => !snowflake.test(id)) || (channels.length && !testGuildId)) throw new Error('Test channels require valid IDs and a test server.');
  const repostEnabled = env.REPOST_AS_AUTHOR === 'yes';
  const modes = {youtube: 'card'};
  for (const platform of ['snapchat', 'pinterest', 'threads', 'instagram', 'tiktok', 'facebook', 'amazon', 'twitter', 'bluesky', 'reddit', 'upscrolled', ]) {
    const sharingApproved = env.PROVIDER_SHARING_APPROVED === 'yes' || (platform === 'instagram' && env.INSTAGRAM_SHARING_APPROVED === 'yes');
    const defaultMode = platform === 'amazon' ? 'native'
      : sharingApproved && helperModes[platform] ? helperModes[platform] : 'card';
    const mode = env[`${platform.toUpperCase()}_MODE`] ?? defaultMode;
    if (!['card', 'native', 'off', helperModes[platform]].filter(Boolean).includes(mode)) throw new Error(`Invalid ${platform} mode.`);
    if (mode === helperModes[platform] && !sharingApproved) throw new Error('Provider sharing must be approved before selecting proxy modes.');
    modes[platform] = mode;
  }
  return { backupProvidersApproved: env.BACKUP_PROVIDER_SHARING_APPROVED === 'yes', testGuildId, channelIds: new Set(channels), modes, repostEnabled,
    previewsDisabled: env.PREVIEWS_DISABLED === 'yes' || env.REQUIRE_VERIFIED_SAFE_CONTENT === 'yes' };
}
