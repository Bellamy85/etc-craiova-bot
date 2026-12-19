const {
    Client,
    GatewayIntentBits,
    Events,
    REST,
    Routes,
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

require('dotenv').config();

const CLIENT_ID = '1583784648276967497';
const GUILD_ID = '1583092125204218040';
const CANAL_MENIU = '1583367526870679554';
const CANAL_BUN_VENIT = '1583092127728935043';

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers
    ]
});

const comenzi = [
    new SlashCommandBuilder()
        .setName('meniu')
        .setDescription('Publică meniul principal ETC Craiova')
        .toJSON()
];

client.once(Events.ClientReady, async () => {
    console.log(`ETC Craiova ONLINE: ${client.user.tag}`);

    try {
        const rest = new REST({ version: '10' })
            .setToken(process.env.DISCORD_TOKEN);

        await rest.put(
            Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
            { body: comenzi }
        );

        console.log('Comanda /meniu a fost înregistrată!');
    } catch (error) {
        console.error('Eroare la înregistrarea comenzii:', error);
    }
});

client.on(Events.GuildMemberAdd, async (member) => {
    try {
        const canal = await member.guild.channels.fetch(CANAL_BUN_VENIT);

        if (!canal || !canal.isTextBased()) return;

        await canal.send(
            `👑 **ETC Craiova – Bun venit!**\n\n` +
            `Salut, ${member}! 👋\n\n` +
            `Bine ai venit în comunitatea **ETC Craiova**!\n\n` +
            `Suntem aici să te ajutăm cu informații, programări și orice solicitare ai avea.\n\n` +
            `Alege serviciul dorit, iar echipa noastră te va îndruma.\n\n` +
            `**Îți mulțumim că ne-ai ales!** ❤️`
        );
    } catch (error) {
        console.error('[EROARE BUN VENIT]', error);
    }
});

client.on(Events.InteractionCreate, async (interaction) => {
    try {
        if (interaction.isChatInputCommand()) {
            if (interaction.commandName === 'meniu') {
                const canal = await client.channels.fetch(CANAL_MENIU);

                if (!canal || !canal.isTextBased()) {
                    return interaction.reply({
                        content: 'Nu am putut găsi canalul meniului.',
                        ephemeral: true
                    });
                }

                const embed = new EmbedBuilder()
                    .setColor(0xD4AF37)
                    .setTitle('👑 ETC CRAIOVA – CENTRU DE ASISTENȚĂ')
                    .setDescription(
                        'Bine ai venit la **ETC Craiova**!\n\n' +
                        'Alege serviciul dorit, iar asistentul nostru te va îndruma.\n\n' +
                        '📅 **Programări** – solicită o programare.\n' +
                        '🛟 **Asistență** – cere ajutorul echipei.\n' +
                        '🎫 **Deschide tichet** – contactează staff-ul.\n' +
                        'ℹ️ **Informații** – află detalii despre serviciile noastre.'
                    )
                    .setFooter({ text: 'ETC Craiova • Centru oficial de asistență' });

                const randButoane = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('etc_programari')
                        .setLabel('Programări')
                        .setEmoji('📅')
                        .setStyle(ButtonStyle.Primary),

                    new ButtonBuilder()
                        .setCustomId('etc_asistenta')
                        .setLabel('Asistență')
                        .setEmoji('🛟')
                        .setStyle(ButtonStyle.Success),

                    new ButtonBuilder()
                        .setCustomId('etc_tichet')
                        .setLabel('Deschide tichet')
                        .setEmoji('🎫')
                        .setStyle(ButtonStyle.Danger),

                    new ButtonBuilder()
                        .setCustomId('etc_informatii')
                        .setLabel('Informații')
                        .setEmoji('ℹ️')
                        .setStyle(ButtonStyle.Secondary)
                );

                await canal.send({
                    embeds: [embed],
                    components: [randButoane]
                });

                return interaction.reply({
                    content: '👑 Meniul ETC Craiova a fost publicat!',
                    ephemeral: true
                });
            }
        }

        if (interaction.isButton()) {
            const raspunsuri = {
                etc_programari: '📅 Ai ales Programări. Sistemul de programări va fi configurat în pasul următor.',
                etc_asistenta: '🛟 Ai ales Asistență. Sistemul de asistență va fi configurat în pasul următor.',
                etc_tichet: '🎫 Ai ales Deschide tichet. Sistemul de tichete va fi configurat în pasul următor.',
                etc_informatii: 'ℹ️ Bine ai venit la ETC Craiova! Echipa te va îndruma.'
            };

            const raspuns = raspunsuri[interaction.customId];

            if (raspuns) {
                return interaction.reply({
                    content: raspuns,
                    ephemeral: true
                });
            }
        }
    } catch (error) {
        console.error('[EROARE INTERACȚIUNE]', error);

        if (interaction.isRepliable() && !interaction.replied) {
            await interaction.reply({
                content: 'A apărut o eroare. Te rugăm să încerci din nou.',
                ephemeral: true
            });
        }
    }
});

client.login(process.env.DISCORD_TOKEN);
