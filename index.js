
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
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');

require('dotenv').config();

// ==========================================
// CONFIGURARE ETC CRAIOVA
// ==========================================

const CLIENT_ID = '1583784648276967497';
const GUILD_ID = '1583092125204218040';

const CANAL_MENIU = '1583367526870679554';
const CANAL_BUN_VENIT = '1583092127728935043';
const CANAL_PROGRAMARI = '1583835709905567824';

const ROLE_VICE_PRESEDINTE = '1583355483958288488';

// ==========================================
// VERIFICARE TOKEN
// ==========================================

if (!process.env.DISCORD_TOKEN) {
    console.error('EROARE: DISCORD_TOKEN nu este configurat!');
    process.exit(1);
}

// ==========================================
// CLIENT DISCORD
// ==========================================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers
    ]
});

// ==========================================
// COMENZI
// ==========================================

const comenzi = [
    new SlashCommandBuilder()
        .setName('meniu')
        .setDescription('Publică meniul principal ETC Craiova')
        .toJSON()
];

// ==========================================
// VERIFICARE CONDUCERE
// ==========================================

async function arePermisiune(interaction) {
    if (!interaction.guild) return false;

    // Proprietarul serverului are control total.
    if (interaction.user.id === interaction.guild.ownerId) {
        return true;
    }

    // Vice Președintele poate gestiona programările.
    try {
        const membru = await interaction.guild.members.fetch(
            interaction.user.id
        );

        return membru.roles.cache.has(ROLE_VICE_PRESEDINTE);
    } catch (error) {
        console.error('[EROARE VERIFICARE ROL]', error);
        return false;
    }
}

// ==========================================
// PORNIRE BOT
// ==========================================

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
        console.error('[EROARE ÎNREGISTRARE COMENZI]', error);
    }
});

// ==========================================
// MESAJ DE BUN VENIT
// ==========================================

client.on(Events.GuildMemberAdd, async (member) => {
    try {
        const canal = await member.guild.channels.fetch(
            CANAL_BUN_VENIT
        );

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

// ==========================================
// PUBLICARE MENIU
// ==========================================

async function publicaMeniu(interaction) {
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
        .setFooter({
            text: 'ETC Craiova • Centru oficial de asistență'
        });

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

// ==========================================
// FORMULAR PROGRAMARE
// ==========================================

function deschideFormularProgramare(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('etc_modal_programare')
        .setTitle('Programare ETC Craiova');

    const nume = new TextInputBuilder()
        .setCustomId('programare_nume')
        .setLabel('Nume și prenume')
        .setPlaceholder('Introdu numele complet')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100);

    const telefon = new TextInputBuilder()
        .setCustomId('programare_telefon')
        .setLabel('Număr de telefon')
        .setPlaceholder('Introdu numărul de telefon')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(30);

    const serviciu = new TextInputBuilder()
        .setCustomId('programare_serviciu')
        .setLabel('Serviciul dorit')
        .setPlaceholder('Ce serviciu dorești?')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(150);

    const dataOra = new TextInputBuilder()
        .setCustomId('programare_data_ora')
        .setLabel('Data și ora dorită')
        .setPlaceholder('Exemplu: 25.12.2026, ora 14:00')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100);

    const detalii = new TextInputBuilder()
        .setCustomId('programare_detalii')
        .setLabel('Motivul și detaliile solicitării')
        .setPlaceholder('Descrie ce dorești și alte detalii utile')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(1000);

    modal.addComponents(
        new ActionRowBuilder().addComponents(nume),
        new ActionRowBuilder().addComponents(telefon),
        new ActionRowBuilder().addComponents(serviciu),
        new ActionRowBuilder().addComponents(dataOra),
        new ActionRowBuilder().addComponents(detalii)
    );

    return interaction.showModal(modal);
}

// ==========================================
// TRIMITERE SOLICITARE CĂTRE STAFF
// ==========================================

async function trimiteProgramare(interaction) {
    const canal = await interaction.guild.channels.fetch(
        CANAL_PROGRAMARI
    );

    if (!canal || !canal.isTextBased()) {
        return interaction.reply({
            content: 'Nu am găsit canalul pentru programări. Contactează echipa.',
            ephemeral: true
        });
    }

    const nume = interaction.fields.getTextInputValue(
        'programare_nume'
    );

    const telefon = interaction.fields.getTextInputValue(
        'programare_telefon'
    );

    const serviciu = interaction.fields.getTextInputValue(
        'programare_serviciu'
    );

    const dataOra = interaction.fields.getTextInputValue(
        'programare_data_ora'
    );

    const detalii = interaction.fields.getTextInputValue(
        'programare_detalii'
    );

    const embed = new EmbedBuilder()
        .setColor(0xD4AF37)
        .setTitle('📅 SOLICITARE NOUĂ DE PROGRAMARE')
        .setDescription(
            'O solicitare nouă a fost trimisă către conducerea ETC Craiova.'
        )
        .addFields(
            {
                name: '👤 Client',
                value: nume,
                inline: true
            },
            {
                name: '📞 Telefon',
                value: telefon,
                inline: true
            },
            {
                name: '🛠️ Serviciu',
                value: serviciu,
                inline: false
            },
            {
                name: '📆 Data și ora dorită',
                value: dataOra,
                inline: false
            },
            {
                name: '📝 Motiv și detalii',
                value: detalii,
                inline: false
            },
            {
                name: 'Discord',
                value: `${interaction.user.tag} (${interaction.user.id})`,
                inline: false
            }
        )
        .setFooter({
            text: `Solicitant ID: ${interaction.user.id} | Status: În așteptare`
        })
        .setTimestamp();

    const randDecizie = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('etc_aproba_pending')
            .setLabel('Aprobă')
            .setEmoji('✅')
            .setStyle(ButtonStyle.Success),

        new ButtonBuilder()
            .setCustomId('etc_respinge_pending')
            .setLabel('Respinge')
            .setEmoji('❌')
            .setStyle(ButtonStyle.Danger)
    );

    const mesaj = await canal.send({
        content: '📩 **Solicitare nouă de programare – ETC Craiova**',
        embeds: [embed],
        components: [randDecizie]
    });

    // Butoanele folosesc ID-ul mesajului pentru a identifica solicitarea.
    const randFinal = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`etc_aproba_${mesaj.id}`)
            .setLabel('Aprobă')
            .setEmoji('✅')
            .setStyle(ButtonStyle.Success),

        new ButtonBuilder()
            .setCustomId(`etc_respinge_${mesaj.id}`)
            .setLabel('Respinge')
            .setEmoji('❌')
            .setStyle(ButtonStyle.Danger)
    );

    await mesaj.edit({
        components: [randFinal]
    });

    return interaction.reply({
        content:
            '✅ Solicitarea ta a fost trimisă către conducerea ETC Craiova.\n\n' +
            'Programarea nu este confirmată încă. Vei primi un mesaj după verificarea solicitării.',
        ephemeral: true
    });
}

// ==========================================
// APROBARE / RESPINGERE PROGRAMARE
// ==========================================

async function gestioneazaDecizie(interaction, aproba) {
    if (!interaction.guild || interaction.guild.id !== GUILD_ID) {
        return interaction.reply({
            content: 'Această acțiune nu este disponibilă aici.',
            ephemeral: true
        });
    }

    const permis = await arePermisiune(interaction);

    if (!permis) {
        return interaction.reply({
            content: '⛔ Nu ai permisiunea să aprobi sau să respingi programări.',
            ephemeral: true
        });
    }

    const prefix = aproba ? 'etc_aproba_' : 'etc_respinge_';
    const mesajId = interaction.customId.substring(prefix.length);

    const canal = await interaction.guild.channels.fetch(
        CANAL_PROGRAMARI
    );

    if (!canal || !canal.isTextBased()) {
        return interaction.reply({
            content: 'Nu am găsit canalul de programări.',
            ephemeral: true
        });
    }

    const mesaj = await canal.messages.fetch(mesajId);

    if (!mesaj || !mesaj.embeds.length) {
        return interaction.reply({
            content: 'Solicitarea nu a fost găsită.',
            ephemeral: true
        });
    }

    const embedVechi = mesaj.embeds[0];
    const footerVechi = embedVechi.footer?.text || '';

    if (!footerVechi.includes('Status: În așteptare')) {
        return interaction.reply({
            content: 'Această solicitare a fost deja soluționată.',
            ephemeral: true
        });
    }

    const potrivire = footerVechi.match(/Solicitant ID:\s*(\d+)/);

    if (!potrivire) {
        return interaction.reply({
            content: 'Nu am putut identifica solicitantul.',
            ephemeral: true
        });
    }

    const solicitantId = potrivire[1];

    const status = aproba ? 'Aprobată' : 'Respinsă';
    const culoare = aproba ? 0x2ECC71 : 0xE74C3C;

    const embedActualizat = EmbedBuilder.from(embedVechi)
        .setColor(culoare)
        .setFooter({
            text: `Solicitant ID: ${solicitantId} | Status: ${status} | Decizie: ${interaction.user.tag}`
        });

    const butoaneDezactivate = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`etc_aproba_${mesaj.id}`)
            .setLabel('Aprobă')
            .setEmoji('✅')
            .setStyle(ButtonStyle.Success)
            .setDisabled(true),

        new ButtonBuilder()
            .setCustomId(`etc_respinge_${mesaj.id}`)
            .setLabel('Respinge')
            .setEmoji('❌')
            .setStyle(ButtonStyle.Danger)
            .setDisabled(true)
    );

    await mesaj.edit({
        embeds: [embedActualizat],
        components: [butoaneDezactivate]
    });

    // Notificare privată către client.
    let notificareTrimisa = true;

    try {
        const utilizator = await client.users.fetch(solicitantId);

        if (aproba) {
            await utilizator.send(
                '✅ **ETC Craiova – Programare aprobată!**\n\n' +
                'Solicitarea ta a fost aprobată de conducerea ETC Craiova.\n' +
                'Te rugăm să contactezi echipa pentru confirmarea detaliilor finale.'
            );
        } else {
            await utilizator.send(
                '❌ **ETC Craiova – Programare respinsă**\n\n' +
                'Solicitarea ta nu a fost aprobată de conducerea ETC Craiova.\n' +
                'Pentru informații suplimentare, te rugăm să contactezi echipa.'
            );
        }
    } catch (error) {
        notificareTrimisa = false;
        console.error('[EROARE NOTIFICARE CLIENT]', error);
    }

    return interaction.reply({
        content: aproba
            ? `✅ Programarea a fost aprobată.${notificareTrimisa ? ' Clientul a fost notificat.' : ' Nu am putut trimite mesajul privat clientului.'}`
            : `❌ Programarea a fost respinsă.${notificareTrimisa ? ' Clientul a fost notificat.' : ' Nu am putut trimite mesajul privat clientului.'}`,
        ephemeral: true
    });
}

// ==========================================
// GESTIONARE INTERACȚIUNI
// ==========================================

client.on(Events.InteractionCreate, async (interaction) => {
    try {
        // COMANDA /MENIU
        if (interaction.isChatInputCommand()) {
            if (interaction.commandName === 'meniu') {
                return await publicaMeniu(interaction);
            }
        }

        // BUTOANE
        if (interaction.isButton()) {
            if (interaction.customId === 'etc_programari') {
                return deschideFormularProgramare(interaction);
            }

            if (interaction.customId === 'etc_asistenta') {
                return interaction.reply({
                    content:
                        '🛟 **ETC Craiova – Asistență**\n\n' +
                        'Pentru ajutor, contactează echipa noastră. Un membru al staff-ului te va îndruma.',
                    ephemeral: true
                });
            }

            if (interaction.customId === 'etc_tichet') {
                return interaction.reply({
                    content:
                        '🎫 Sistemul de tichete va fi configurat separat. Pentru moment, contactează echipa ETC Craiova.',
                    ephemeral: true
                });
            }

            if (interaction.customId === 'etc_informatii') {
                return interaction.reply({
                    content:
                        'ℹ️ **ETC Craiova**\n\n' +
                        'Bine ai venit! Pentru programări, folosește butonul Programări. Pentru ajutor, folosește butonul Asistență.',
                    ephemeral: true
                });
            }

            if (interaction.customId.startsWith('etc_aproba_')) {
                return await gestioneazaDecizie(interaction, true);
            }

            if (interaction.customId.startsWith('etc_respinge_')) {
                return await gestioneazaDecizie(interaction, false);
            }
        }

        // TRIMITERE FORMULAR
        if (
            interaction.isModalSubmit() &&
            interaction.customId === 'etc_modal_programare'
        ) {
            return await trimiteProgramare(interaction);
        }

    } catch (error) {
        console.error('[EROARE INTERACȚIUNE]', error);

        if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
            await interaction.reply({
                content: 'A apărut o eroare. Te rugăm să încerci din nou.',
                ephemeral: true
            }).catch(console.error);
        }
    }
});

// ==========================================
// CONECTARE BOT
// ==========================================

client.login(process.env.DISCORD_TOKEN);
