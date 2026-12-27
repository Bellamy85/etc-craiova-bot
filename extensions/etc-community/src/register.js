import { REST, Routes } from 'discord.js';
import { commands } from './commands.js';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
const { DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID || !DISCORD_GUILD_ID) throw new Error('Completează variabilele Discord din .env.');
const rest = new REST().setToken(DISCORD_TOKEN);
// Create or update only this command, preserving other commands.
for (const command of commands) {
  await rest.post(Routes.applicationGuildCommands(DISCORD_CLIENT_ID, DISCORD_GUILD_ID), { body: command });
  console.log(`Comanda /${command.name} a fost înregistrată.`);
}
