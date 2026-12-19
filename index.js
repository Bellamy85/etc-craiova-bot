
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
    TextInputStyle,
    MessageFlags
} = require('discord.js');

require('dotenv').config();

// ==========================================
// CONFIGURARE ETC CRAIOVA
// ==========================================

const CLIENT_ID = '1583784648276967497';
const GUILD_ID = '1583092125204218040';

const CANAL_MENIU = '1583367526870679554';
const CANAL_BUN_VENIT = '1583092127728935043';

// Canal vizibil clienților
const CANAL_PROGRAMARI = '1583097443740942336';

// Canal privat pentru conducere și staff
const CANAL_PROGRAMARI_STAFF = '1583835709905567824';

// Rol Vice Președinte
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
        .setDescription('Publică meniurile ETC Craiova')
        .toJSON()
];

// ==========================================
// RĂSPUNS PRIVAT
// ==========================================

async function raspunsPrivat(interaction, mesaj) {
    if (interaction.replied || interaction.deferred) {
        return interaction.followUp({
            content: mesaj,
            flags: MessageFlags.Ephemeral
        });
    }

    return interaction.reply({
        content: mesaj,
        flags: MessageFlags.Ephemeral
    });
}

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
// MENIU PENTRU CLIENȚI
// ==========================================

function creeazaMeniuPrincipal() {
    const embed = new EmbedBuilder()
        .setColor(0xD4AF37)
        .setTitle('👑 ETC CRAIOVA – CENTRU DE ASISTENȚĂ')
        .setDescription(
            'Bine ai venit la **ETC Craiova**!\n\n' +
            'Alege serviciul dorit, iar echipa noastră te va îndruma.\n\n' +
            '📅 **Programări** – solicită o programare.\n' +
            '🛟 **Asistență** – cere ajutorul echipei.\n' +
            '🎫 **Deschide tichet** – contactează staff-ul.\n' +
            'ℹ️ **Informații** – află detalii despre serviciile noastre.'
        )
        .setFooter({
            text: 'ETC Craiova • Centru oficial de asistență'
        });

    const butoane = new ActionRowBuilder().addComponents(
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

    return { embed, butoane };
}

// ==========================================
// PANOU PROGRAMĂRI PENTRU CLIENȚI
// ==========================================

function creeazaPanouProgramari() {
    const embed = new EmbedBuilder()
        .setColor(0xD4AF37)
        .setTitle('📅 PROGRAMĂRI – ETC CRAIOVA')
        .setDescription(
            'Bine ai venit la sistemul de programări ETC Craiova!\n\n' +
            'Apasă butonul de mai jos pentru a trimite o solicitare.\n\n' +
            '1. Completezi formularul.\n' +
            '2. Solicitarea ajunge la conducere.\n' +
            '3. Proprietarul sau Vice Președintele verifică solicitarea.\n' +
            '4. Primești în privat rezultatul aprobării sau respingerii.\n\n' +
            '🔒 Datele tale personale nu vor fi publicate în acest canal.'
        )
        .setFooter({
            text: 'ETC Craiova • Sistem de programări'
        });

    const butoane = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('etc_programari')
            .setLabel('Solicită o programare')
            .setEmoji('📅')
            .setStyle(ButtonStyle.Success)
    );

    return { embed, butoane };
}

// ==========================================
// PUBLICARE MENIURI
// ==========================================

async function publicaMeniuri(interaction) {
    if (!interaction.guild || interaction.guild.id !== GUILD_ID) {
        return raspunsPrivat(
            interaction,
            'Această comandă nu este disponibilă pe acest server.'
        );
    }

    await interaction.deferReply({
        flags: MessageFlags.Ephemeral
    });

    try {
        const canalMeniu = await client.channels.fetch(CANAL_MENIU);
        const canalProgramari = await client.channels.fetch(
            CANAL_PROGRAMARI
        );

        if (!canalMeniu || !canalMeniu.isTextBased()) {
            throw new Error('Canalul de asistență nu a fost găsit.');
        }

        if (!canalProgramari || !canalProgramari.isTextBased()) {
            throw new Error('Canalul de programări nu a fost găsit.');
        }

        const meniu = creeazaMeniuPrincipal();
        const panou = creeazaPanouProgramari();

        await canalMeniu.send({
            embeds: [meniu.embed],
            components: [meniu.butoane]
        });

        await canalProgramari.send({
            embeds: [panou.embed],
            components: [panou.butoane]
        });

        return interaction.editReply({
            content:
                '✅ Meniurile ETC Craiova au fost publicate!\n\n' +
                '📅 Panoul clienților: Programări\n' +
                '🛟 Meniul general: Asistență'
        });

    } catch (error) {
        console.error('[EROARE PUBLICARE MENIURI]', error);

        return interaction.editReply({
            content:
                '❌ Nu am putut publica ambele meniuri. ' +
                'Verifică permisiunile botului în cele două canale.'
        });
    }
}

// ==========================================
// MESAJ DE BUN VENIT
// ==========================================

client.on(Events.GuildMemberAdd, async (member) => {
    try {
        const canal = await member.guild.channels.fetch(
            CANAL_BUN_VENIT
        );

        if (!canal || !canal.isTextBased()) return;

        await canal.send({
            content:
                `👑 **ETC Craiova – Bun venit!**\n\n` +
                `Salut, ${member}!\n\n` +
                `Bine ai venit în comunitatea **ETC Craiova**!\n\n` +
                `Suntem aici să te ajutăm cu informații, programări și orice solicitare ai avea.\n\n` +
                `Alege serviciul dorit, iar echipa noastră te va îndruma.\n\n` +
                `**Îți mulțumim că ne-ai ales!** ❤️`,
            allowedMentions: {
                users: [member.id]
            }
        });

    } catch (error) {
        console.error('[EROARE BUN VENIT]', error);
    }
});

// ==========================================
// FORMULAR PROGRAMARE
// ==========================================

async function deschideFormularProgramare(interaction) {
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
// TRIMITERE SOLICITARE LA STAFF
// ==========================================

async function trimiteProgramare(interaction) {
    if (!interaction.guild || interaction.guild.id !== GUILD_ID) {
        return raspunsPrivat(
            interaction,
            'Solicitarea nu poate fi trimisă de pe acest server.'
        );
    }

    const canal = await interaction.guild.channels.fetch(
        CANAL_PROGRAMARI_STAFF
    );

    if (!canal || !canal.isTextBased()) {
        return raspunsPrivat(
            interaction,
            'Nu am găsit canalul privat pentru programări. Contactează echipa.'
        );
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
                name: '👤 Nume și prenume',
                value: nume,
                inline: true
            },
            {
                name: '📞 Telefon',
                value: telefon,
                inline: true
            },
            {
                name: '🛠️ Serviciul dorit',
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
                name: '👤 Cont Discord',
                value: `${interaction.user.tag} (${interaction.user.id})`,
                inline: false
            }
        )
        .setFooter({
            text: `Solicitant ID: ${interaction.user.id} | Status: În așteptare`
        })
        .setTimestamp();

    const mesaj = await canal.send({
        content: '📩 **Solicitare nouă de programare – ETC Craiova**',
        embeds: [embed],
        allowedMentions: {
            parse: []
        }
    });

    const butoane = new ActionRowBuilder().addComponents(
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
        components: [butoane]
    });

    return raspunsPrivat(
        interaction,
        '✅ Solicitarea ta a fost trimisă conducerii ETC Craiova.\n\n' +
        '📩 Vei primi în mesaj privat rezultatul după verificarea solicitării.\n\n' +
        '⚠️ Programarea nu este confirmată până la aprobarea conducerii.'
    );
}

// ==========================================
// APROBARE / RESPINGERE
// ==========================================

async function gestioneazaDecizie(interaction, aproba) {
    if (!interaction.guild || interaction.guild.id !== GUILD_ID) {
        return raspunsPrivat(
            interaction,
            'Această acțiune nu este disponibilă aici.'
        );
    }

    // Deciziile se pot lua doar din canalul privat al staff-ului.
    if (interaction.channelId !== CANAL_PROGRAMARI_STAFF) {
        return raspunsPrivat(
            interaction,
            'Deciziile pot fi luate numai în canalul privat programari-staff.'
        );
    }

    const permis = await arePermisiune(interaction);

    if (!permis) {
        return raspunsPrivat(
            interaction,
            '⛔ Nu ai permisiunea să aprobi sau să respingi programări.'
        );
    }

    const prefix = aproba ? 'etc_aproba_' : 'etc_respinge_';
    const mesajId = interaction.customId.substring(prefix.length);

    const canal = await interaction.guild.channels.fetch(
        CANAL_PROGRAMARI_STAFF
    );

    if (!canal || !canal.isTextBased()) {
        return raspunsPrivat(
            interaction,
            'Nu am găsit canalul de programări al staff-ului.'
        );
    }

    let mesaj;

    try {
        mesaj = await canal.messages.fetch(mesajId);
    } catch (error) {
        return raspunsPrivat(
            interaction,
            'Nu am găsit solicitarea respectivă.'
        );
    }

    if (!mesaj || !mesaj.embeds.length) {
        return raspunsPrivat(
            interaction,
            'Solicitarea nu a fost găsită.'
        );
    }

    const embedVechi = mesaj.embeds[0];
    const footerVechi = embedVechi.footer?.text || '';

    if (!footerVechi.includes('Status: În așteptare')) {
        return raspunsPrivat(
            interaction,
            'Această solicitare a fost deja soluționată.'
        );
    }

    const potrivire = footerVechi.match(
        /Solicitant ID:\s*(\d+)/
    );

    if (!potrivire) {
        return raspunsPrivat(
            interaction,
            'Nu am putut identifica solicitantul.'
        );
    }

    const solicitantId = potrivire[1];

    const status = aproba ? 'Aprobată' : 'Respinsă';
    const culoare = aproba ? 0x2ECC71 : 0xE74C3C;

    const embedActualizat = EmbedBuilder.from(embedVechi)
        .setColor(culoare)
        .setFooter({
            text:
                `Solicitant ID: ${solicitantId} | ` +
                `Status: ${status} | ` +
                `Decizie: ${interaction.user.tag}`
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

    // Înregistrăm decizia în canalul staff.
    await mesaj.edit({
        embeds: [embedActualizat],
        components: [butoaneDezactivate]
    });

    // Trimitem rezultatul numai clientului care a făcut solicitarea.
    let notificareTrimisa = true;

    try {
        const utilizator = await client.users.fetch(solicitantId);

        if (aproba) {
            await utilizator.send(
                '✅ **ETC CRAIOVA – PROGRAMARE APROBATĂ!**\n\n' +
                'Solicitarea ta a fost aprobată de conducerea ETC Craiova.\n\n' +
                'Te rugăm să verifici detaliile și să contactezi echipa pentru confirmarea finală.'
            );
        } else {
            await utilizator.send(
                '❌ **ETC CRAIOVA – PROGRAMARE RESPINSĂ**\n\n' +
                'Solicitarea ta nu a fost aprobată de conducerea ETC Craiova.\n\n' +
                'Pentru informații suplimentare, te rugăm să contactezi echipa.'
            );
        }
    } catch (error) {
        notificareTrimisa = false;
        console.error('[EROARE NOTIFICARE CLIENT]', error);
    }

    return raspunsPrivat(
        interaction,
        aproba
            ? `✅ Programarea a fost aprobată.${notificareTrimisa ? ' Clientul a fost notificat în privat.' : ' Nu am putut trimite mesajul privat clientului.'}`
            : `❌ Programarea a fost respinsă.${notificareTrimisa ? ' Clientul a fost notificat în privat.' : ' Nu am putut trimite mesajul privat clientului.'}`
    );
}

// ==========================================
// GESTIONARE INTERACȚIUNI
// ==========================================

client.on(Events.InteractionCreate, async (interaction) => {
    try {
        // COMANDA /MENIU
        if (interaction.isChatInputCommand()) {
            if (interaction.commandName === 'meniu') {
                return await publicaMeniuri(interaction);
            }
        }

        // BUTOANE
        if (interaction.isButton()) {
            if (interaction.customId === 'etc_programari') {
                return await deschideFormularProgramare(interaction);
            }

            if (interaction.customId === 'etc_asistenta') {
                return raspunsPrivat(
                    interaction,
                    '🛟 **ETC Craiova – Asistență**\n\n' +
                    'Pentru ajutor, contactează echipa noastră. Un membru al staff-ului te va îndruma.'
                );
            }

            if (interaction.customId === 'etc_tichet') {
                return raspunsPrivat(
                    interaction,
                    '🎫 **ETC Craiova – Tichete**\n\n' +
                    'Sistemul complet de tichete va fi configurat separat. Pentru moment, contactează echipa ETC Craiova.'
                );
            }

            if (interaction.customId === 'etc_informatii') {
                return raspunsPrivat(
                    interaction,
                    'ℹ️ **ETC Craiova**\n\n' +
                    'Bine ai venit! Pentru programări, folosește butonul Programări. Pentru ajutor, folosește butonul Asistență.'
                );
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

        if (interaction.isRepliable()) {
            await raspunsPrivat(
                interaction,
                'A apărut o eroare. Te rugăm să încerci din nou sau să contactezi echipa.'
            ).catch(console.error);
        }
    }
});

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
        console.log('Canal clienți:', CANAL_PROGRAMARI);
        console.log('Canal staff:', CANAL_PROGRAMARI_STAFF);
        console.log('Rol Vice Președinte:', ROLE_VICE_PRESEDINTE);

    } catch (error) {
        console.error('[EROARE ÎNREGISTRARE COMENZI]', error);
    }
});

// ==========================================
// CONECTARE
// ==========================================

client.login(process.env.DISCORD_TOKEN);
