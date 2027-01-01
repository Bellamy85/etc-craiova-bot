'use strict';

const {
  Client,
  Events,
  GatewayIntentBits,
  EmbedBuilder,
  REST,
  Routes,
  SlashCommandBuilder
} = require('discord.js');

const TOKEN = String(process.env.DISCORD_TOKEN || '').trim().replace(/^["']|["']$/g, '');
const CLIENT_ID = process.env.DISCORD_CLIENT_ID || '1585491277393301516';
const GUILD_ID = process.env.DISCORD_GUILD_ID || '1583092125204218040';
const EXPECTED_CLIENT_ID = '1585491277393301516';
const startedAt = Date.now();
let commandsRegistered = false;

if (!TOKEN) {
  console.error('[ETC WHATSAPP] DISCORD_TOKEN lipsește.');
  process.exit(78);
}
if (/^Bot\s+/i.test(TOKEN)) {
  console.error('[ETC WHATSAPP] Tokenul trebuie introdus fără prefixul Bot.');
  process.exit(78);
}

const commands = [
  new SlashCommandBuilder()
    .setName('whatsapp-status')
    .setDescription('Verifică starea botului ETC WhatsApp pe Discord.')
    .toJSON(),
  new SlashCommandBuilder()
    .setName('whatsapp-ajutor')
    .setDescription('Afișează informațiile despre integrarea ETC WhatsApp.')
    .toJSON()
];

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

function uptimeText() {
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return hours + 'h ' + minutes + 'm ' + rest + 's';
}

client.once(Events.ClientReady, async readyClient => {
  try {
    if (readyClient.user.id !== EXPECTED_CLIENT_ID || CLIENT_ID !== EXPECTED_CLIENT_ID) {
      console.error('[ETC WHATSAPP] Tokenul sau CLIENT_ID nu aparține aplicației ETC WhatsApp. Proces oprit.');
      process.exit(78);
      return;
    }

    const guild = await readyClient.guilds.fetch(GUILD_ID);
    try {
      const rest = new REST({ version: '10' }).setToken(TOKEN);
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
      commandsRegistered = true;
      console.log('[ETC WHATSAPP] Comenzile /whatsapp-status și /whatsapp-ajutor au fost înregistrate.');
    } catch (commandError) {
      console.error('[ETC WHATSAPP] Botul rămâne online, dar înregistrarea comenzilor a eșuat:', commandError.message);
    }

    console.log('==========================================');
    console.log('ETC WHATSAPP DISCORD ONLINE: ' + readyClient.user.tag);
    console.log('ID bot: ' + readyClient.user.id);
    console.log('Server verificat: ' + guild.name + ' (' + guild.id + ')');
    console.log('Comenzi înregistrate: ' + (commandsRegistered ? 'DA' : 'NU'));
    console.log('Mod: numai Discord; Meta WhatsApp rămâne separat și dezactivat.');
    console.log('==========================================');
  } catch (error) {
    console.error('[ETC WHATSAPP] Eroare la verificarea serverului sau înregistrarea comenzilor:', error);
    process.exit(1);
  }
});

client.on(Events.MessageCreate, async message => {
  if (!message.guild || message.guild.id !== GUILD_ID || message.author.id === client.user.id) return;
  if (!message.content.includes('ETC_HEALTH_CHECK_V1')) return;
  if (!message.mentions.users.has(client.user.id)) return;

  const embed = new EmbedBuilder()
    .setColor(0xD4AF37)
    .setTitle('ETC_HEALTH_V1')
    .addFields(
      { name: 'Discord', value: client.isReady() ? 'online' : 'offline', inline: true },
      { name: 'Comenzi', value: commandsRegistered ? 'înregistrate' : 'neînregistrate', inline: true },
      { name: 'Uptime', value: uptimeText(), inline: true }
    )
    .setFooter({ text: 'ETC WhatsApp • verificare heartbeat' })
    .setTimestamp();

  await message.reply({
    embeds: [embed],
    allowedMentions: { repliedUser: false, parse: [] }
  }).catch(error => {
    console.error('[ETC WHATSAPP] Nu am putut răspunde la heartbeat:', error.message);
  });
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand() || interaction.guildId !== GUILD_ID) return;

  if (interaction.commandName === 'whatsapp-status') {
    return interaction.reply({
      content: [
        '🤖 **ETC WhatsApp — Discord**',
        '• Conexiune Discord: ' + (client.isReady() ? 'online' : 'offline'),
        '• Server: Evermore Tattoo Craiova',
        '• Uptime: ' + uptimeText(),
        '• Meta WhatsApp: neconectat încă; integrarea se activează separat după deblocarea contului Meta.'
      ].join('\n'),
      ephemeral: true
    });
  }

  if (interaction.commandName === 'whatsapp-ajutor') {
    return interaction.reply({
      content: [
        '📲 **ETC WhatsApp — Ajutor**',
        'Acest bot confirmă funcționarea identității ETC WhatsApp pe Discord.',
        'Integrarea Meta WhatsApp Business nu este activată în această etapă.',
        'Folosește /whatsapp-status pentru starea procesului.'
      ].join('\n'),
      ephemeral: true
    });
  }
});

client.on(Events.Error, error => {
  console.error('[ETC WHATSAPP] Discord client error:', error);
});

process.once('SIGINT', () => {
  console.log('[ETC WHATSAPP] Oprire controlată (SIGINT).');
  client.destroy();
});
process.once('SIGTERM', () => {
  console.log('[ETC WHATSAPP] Oprire controlată (SIGTERM).');
  client.destroy();
});

client.login(TOKEN).catch(error => {
  console.error('[ETC WHATSAPP] Autentificare Discord eșuată:', error.message);
  process.exit(78);
});
