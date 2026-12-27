import { SlashCommandBuilder } from 'discord.js';

export const commands = [
  new SlashCommandBuilder().setName('eveniment').setDescription('Organizează evenimente')
    .addSubcommand(s => s.setName('creeaza').setDescription('Publică un eveniment')
      .addStringOption(o => o.setName('titlu').setDescription('Titlul evenimentului').setRequired(true).setMaxLength(100))
      .addStringOption(o => o.setName('data').setDescription('Data ISO, ex. 2027-01-15T19:00+02:00').setRequired(true))
      .addStringOption(o => o.setName('descriere').setDescription('Detalii despre eveniment').setMaxLength(1500)))
    .addSubcommand(s => s.setName('lista').setDescription('Arată evenimentele viitoare'))
    .addSubcommand(s => s.setName('detalii').setDescription('Arată starea unui eveniment')
      .addStringOption(o => o.setName('id').setDescription('ID-ul evenimentului').setRequired(true)))
    .addSubcommand(s => s.setName('reprogrameaza').setDescription('Schimbă data propriului eveniment')
      .addStringOption(o => o.setName('id').setDescription('ID-ul evenimentului').setRequired(true))
      .addStringOption(o => o.setName('data').setDescription('Data ISO cu fus orar').setRequired(true)))
    .addSubcommand(s => s.setName('anuleaza').setDescription('Anulează propriul eveniment')
      .addStringOption(o => o.setName('id').setDescription('ID-ul evenimentului').setRequired(true)))
  ,new SlashCommandBuilder().setName('etc').setDescription('Coordonare ETC')
    .addSubcommand(s => s.setName('stare').setDescription('Rezumatul evenimentelor ETC'))
  ,new SlashCommandBuilder().setName('etc-test').setDescription('Verificări funcționale independente')
    .addSubcommand(s => s.setName('voce').setDescription('Verifică numele și tipurile canalelor vocale')
      .addStringOption(o => o.setName('cinema-id').setDescription('ID opțional pentru canalul cinema-etc')))
].map(c => c.toJSON());
