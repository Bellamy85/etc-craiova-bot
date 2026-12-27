import { ChannelType, EmbedBuilder } from 'discord.js';

export const expectedVoiceNames = ['discuții-libere', 'muzică-relaxare', 'lounge', 'AFK', 'cinema-etc'];
const normalize = name => name.normalize('NFC').toLocaleLowerCase('ro-RO');

export function voiceReport(channels) {
  const all = [...channels].filter(Boolean);
  return expectedVoiceNames.map(name => {
    const matches = all.filter(c => normalize(c.name) === normalize(name));
    const voice = matches.filter(c => c.type === ChannelType.GuildVoice);
    return { name, status: voice.length ? 'valid' : matches.length ? 'alt-tip' : 'absent',
      channels: (voice.length ? voice : matches).map(c => ({ id: c.id, parentId: c.parentId ?? null })) };
  });
}

export function formatVoiceReport(report) {
  return report.map(item => {
    const state = { valid: 'Canal vocal', 'alt-tip': 'Există cu alt tip', absent: 'Negăsit' }[item.status];
    const ids = item.channels.map(c => `\`${c.id}\``).join(', ');
    return `**${item.name}** · ${state}${ids ? ` · ${ids}` : ''}`;
  }).join('\n');
}

export async function publishNotice(client, guildId, text) {
  const channelId = process.env.NOTIFICATIONS_CHANNEL_ID;
  if (!channelId || guildId !== process.env.DISCORD_GUILD_ID) return;
  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel?.isTextBased() || channel.guildId !== guildId) throw new Error('Canalul de notificări nu este disponibil pe server.');
    await channel.send({ embeds: [new EmbedBuilder().setDescription(text).setColor(0x5865f2).setTimestamp()], allowedMentions: { parse: [] } });
  } catch (error) {
    console.error('Notificare eșuată:', error.message);
  }
}
