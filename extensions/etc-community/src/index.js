import { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { existsSync } from 'node:fs';
import { EventStore, parseDate, eventStatus } from './events.js';
import { voiceReport, formatVoiceReport, publishNotice } from './community.js';

if (existsSync('.env')) process.loadEnvFile('.env');
if (!process.env.DISCORD_TOKEN) throw new Error('Lipsește DISCORD_TOKEN.');
const store = new EventStore(process.env.EVENT_DATA_PATH || './data/events.json');
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

function render(event) {
  const timestamp = Math.floor(event.startsAt / 1000);
  const embed = new EmbedBuilder().setTitle(event.title)
    .setDescription(event.description || 'Eveniment comunitar')
    .addFields(
      { name: 'Data', value: `<t:${timestamp}:F> · <t:${timestamp}:R>` },
      { name: 'Stare', value: eventStatus(event), inline: true },
      { name: 'Înscriși', value: String(event.attendees.length), inline: true },
      { name: 'Organizator', value: `<@${event.ownerId}>`, inline: true }
    ).setFooter({ text: event.cancelled ? 'Anulat' : `ID: ${event.id}` })
    .setColor(event.cancelled ? 0x777777 : 0x5865f2);
  const disabled = event.cancelled || event.startsAt <= Date.now();
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`event:join:${event.id}`).setLabel('Mă înscriu').setStyle(ButtonStyle.Success).setDisabled(disabled),
    new ButtonBuilder().setCustomId(`event:leave:${event.id}`).setLabel('Mă retrag').setStyle(ButtonStyle.Secondary).setDisabled(disabled)
  );
  return { embeds: [embed], components: [row], allowedMentions: { parse: [] } };
}

client.on('interactionCreate', async interaction => {
  if (!interaction.inGuild()) return;
  try {
    if (interaction.isChatInputCommand() && interaction.commandName === 'etc') {
      const upcoming = store.events.filter(e => e.guildId === interaction.guildId && !e.cancelled && e.startsAt > Date.now());
      await interaction.reply({ content: `ETC · Evenimente viitoare: ${upcoming.length} · Înscrieri: ${upcoming.reduce((n, e) => n + e.attendees.length, 0)}`, ephemeral: true });
      return;
    }
    if (interaction.isChatInputCommand() && interaction.commandName === 'etc-test') {
      await interaction.deferReply({ ephemeral: true });
      const channels = await interaction.guild.channels.fetch();
      const report = formatVoiceReport(voiceReport(channels.values()));
      const cinemaId = interaction.options.getString('cinema-id');
      const cinema = cinemaId ? channels.get(cinemaId) : null;
      const extra = cinemaId ? `\nID cinema: ${cinema ? `#${cinema.name} · tip ${cinema.type}` : 'negăsit pe server'}` : '';
      await interaction.editReply({ content: report + extra, allowedMentions: { parse: [] } });
      await publishNotice(client, interaction.guildId, `ETC Test · Raport canale vocale\n${report}${extra}`);
      return;
    }
    if (interaction.isChatInputCommand() && interaction.commandName === 'eveniment') {
      const sub = interaction.options.getSubcommand();
      if (sub === 'creeaza') {
        const startsAt = parseDate(interaction.options.getString('data', true));
        const event = store.create({
          title: interaction.options.getString('titlu', true),
          description: interaction.options.getString('descriere'),
          startsAt, guildId: interaction.guildId, channelId: interaction.channelId,
          ownerId: interaction.user.id
        });
        const message = await interaction.reply({ ...render(event), fetchReply: true });
        event.messageId = message.id;
        store.save();
        await publishNotice(client, interaction.guildId, `Eveniment creat · ${event.title} · ID ${event.id}`);
      } else if (sub === 'lista') {
        const events = store.events.filter(e => e.guildId === interaction.guildId && !e.cancelled && e.startsAt > Date.now())
          .sort((a, b) => a.startsAt - b.startsAt);
        const lines = events.slice(0, 10).map(e => `**${e.title}** · <t:${Math.floor(e.startsAt / 1000)}:F> · \`${e.id}\``);
        await interaction.reply({ content: lines.join('\n') + (events.length > 10 ? '\nSunt afișate primele 10.' : '') || 'Nu există evenimente viitoare.', ephemeral: true, allowedMentions: { parse: [] } });
      } else if (sub === 'detalii' || sub === 'reprogrameaza') {
        const event = store.find(interaction.options.getString('id', true), interaction.guildId);
        if (!event) throw new Error('Evenimentul nu a fost găsit.');
        if (sub === 'detalii') {
          await interaction.reply({ content: `**${event.title}** · ${eventStatus(event)} · <t:${Math.floor(event.startsAt / 1000)}:F> · Înscriși: ${event.attendees.length}`, ephemeral: true, allowedMentions: { parse: [] } });
        } else {
          if (event.ownerId !== interaction.user.id) throw new Error('Poți reprograma doar propriul eveniment.');
          store.reschedule(event, parseDate(interaction.options.getString('data', true)));
          await interaction.reply({ content: 'Eveniment reprogramat.', ephemeral: true });
          await refresh(event);
          await publishNotice(client, interaction.guildId, `Eveniment reprogramat · ${event.title} · ID ${event.id}`);
        }
      } else if (sub === 'anuleaza') {
        const event = store.find(interaction.options.getString('id', true), interaction.guildId);
        if (!event || event.ownerId !== interaction.user.id) throw new Error('Nu am găsit un eveniment propriu cu acest ID.');
        event.cancelled = true;
        store.save();
        await interaction.reply({ content: 'Eveniment anulat.', ephemeral: true });
        await refresh(event);
        await publishNotice(client, interaction.guildId, `Eveniment anulat · ${event.title} · ID ${event.id}`);
      }
    } else if (interaction.isButton() && interaction.customId.startsWith('event:')) {
      const [, action, id] = interaction.customId.split(':');
      const event = store.find(id, interaction.guildId);
      if (!event || !['join', 'leave'].includes(action)) throw new Error('Evenimentul nu a fost găsit.');
      store.changeAttendance(event, interaction.user.id, action === 'join');
      await interaction.update(render(event));
    }
  } catch (error) {
    console.error('Eroare la procesarea interacțiunii:', error.message);
    const response = { content: error.message || 'A apărut o eroare.', ephemeral: true };
    if (interaction.replied || interaction.deferred) await interaction.followUp(response).catch(() => {});
    else await interaction.reply(response).catch(() => {});
  }
});

async function refresh(event) {
  if (!event.messageId) return;
  try {
    const channel = await client.channels.fetch(event.channelId);
    const message = await channel?.messages.fetch(event.messageId);
    await message?.edit(render(event));
  } catch (error) { console.error('Actualizare mesaj eșuată:', error.message); }
}

let ticking = false;
async function reminders() {
  if (ticking) return;
  ticking = true;
  try {
    for (const event of store.events) {
      const remaining = event.startsAt - Date.now();
      if (event.cancelled || event.reminded || remaining <= 0 || remaining > 15 * 60_000 || !event.messageId) continue;
      try {
        const channel = await client.channels.fetch(event.channelId);
        await channel.send({
          content: `Reamintire: **${event.title}** începe <t:${Math.floor(event.startsAt / 1000)}:R>. ` +
            event.attendees.slice(0, 80).map(id => `<@${id}>`).join(' '),
          allowedMentions: { users: event.attendees.slice(0, 80), parse: [] }
        });
        event.reminded = true;
        store.save();
      } catch (error) { console.error('Reamintire eșuată:', error.message); }
    }
  } finally { ticking = false; }
}
client.once('ready', () => {
  console.log(`Bot pornit ca ${client.user.tag}`);
  setInterval(reminders, 30_000).unref();
  void reminders();
});
await client.login(process.env.DISCORD_TOKEN);
