require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');

const TOKEN = process.env.DISCORD_BOT_TOKEN;
const CLIENT_ID = process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID;
const ACTIVITY_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

if (!TOKEN || !CLIENT_ID) {
  console.error('[Discord Bot] Missing DISCORD_BOT_TOKEN or NEXT_PUBLIC_DISCORD_CLIENT_ID in .env');
  process.exit(1);
}

const commands = [
  {
    name: 'launch',
    type: 4, // PRIMARY_ENTRY_POINT — lets Discord launch the Activity directly with no bot running
    description: 'Launch Bid Wars 3D Auction',
    handler: 2, // DISCORD_LAUNCH_ACTIVITY
    integration_types: [0, 1],
    contexts: [0, 1, 2],
  },
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Launch the Bid Wars 3D Auction Activity in this voice channel!')
    .toJSON(),
];

const rest = new REST({ version: '10' }).setToken(TOKEN);

async function registerCommands() {
  try {
    console.log('[Discord Bot] Registering /play slash command...');
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
    console.log('[Discord Bot] /play command registered.');
  } catch (err) {
    console.error('[Discord Bot] Failed to register commands:', err);
  }
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});

client.once('ready', () => {
  console.log(`[Discord Bot] Logged in as ${client.user.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'play') return;

  try {
    // Launch Discord Embedded Activity directly if supported in this channel
    if (typeof interaction.launchActivity === 'function') {
      await interaction.launchActivity();
      return;
    }
  } catch (err) {
    console.warn('[Discord Bot] launchActivity fallback:', err.message);
  }

  // Fallback rich prompt with Activity / Web link
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Open Bid Wars Salon')
      .setStyle(ButtonStyle.Link)
      .setURL(ACTIVITY_URL)
  );

  await interaction.reply({
    content:
      '🎩 **Bid Wars — Grand Auction Salon**\nJoin a voice channel and launch the **Bid Wars** Activity from the Rocket icon, or open the salon below:',
    components: [row],
  });
});

registerCommands().then(() => {
  client.login(TOKEN);
});
