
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
    MessageFlags,
    ChannelType,
    PermissionFlagsBits
} = require('discord.js');

require('dotenv').config();

// ==========================================
// CONFIGURARE ETC CRAIOVA
// ==========================================

const CLIENT_ID = '1583784648276967497';
const GUILD_ID = '1583092125204218040';

const CANAL_MENIU = '1583367526870679554';
const CANAL_BUN_VENIT = '1583092127728935043';
const CANAL_PROGRAMARI = '1583097443740942336';
const CANAL_PROGRAMARI_STAFF = '1583835709905567824';

const ROLE_VICE_PRESEDINTE = '1583355483958288488';

// ==========================================
// TOKEN
// ==========================================

if (!process.env.DISCORD_TOKEN) {
    console.error('EROARE: DISCORD_TOKEN nu este configurat!');
    process.exit(1);
}

// ==========================================
// CLIENT
// ==========================================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages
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
    const optiuni = {
        content: mesaj,
        flags: MessageFlags.Ephemeral
    };

    if (interaction.replied || interaction.deferred) {
        return interaction.followUp(optiuni);
    }

    return interaction.reply(optiuni);
}

// ==========================================
// PERMISIUNI CONDUCERE
// ==========================================

async function arePermisiune(interaction) {
    if (!interaction.guild) return false;

    if (interaction.user.id === interaction.guild.ownerId) {
        return true;
    }

    try {
        const membru = await interaction.guild.members.fetch(
            interaction.user.id
        );

        return membru.roles.cache.has(ROLE_VICE_PRESEDINTE);
    } catch (error) {
        console.error('[EROARE ROL]', error);
        return false;
    }
}

// ==========================================
// MENIU PRINCIPAL
// ==========================================

function creeazaMeniuPrincipal() {
    const embed = new EmbedBuilder()
        .setColor(0xD4AF37)
        .setTitle('👑 ETC CRAIOVA – CENTRU DE ASISTENȚĂ')
        .setDescription(
            'Bine ai venit la **ETC Craiova**!\n\n' +
            'Alege serviciul dorit:\n\n' +
            '📅 **Programări** – solicită o programare.\n' +
            '🛟 **Asistență** – primește ajutor.\n' +
            '🎫 **Deschide tichet** – contactează staff-ul în privat.\n' +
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
// PANOU PROGRAMĂRI
// ==========================================

function creeazaPanouProgramari() {
    const embed = new EmbedBuilder()
        .setColor(0xD4AF37)
        .setTitle('📅 PROGRAMĂRI – ETC CRAIOVA')
        .setDescription(
            'Folosește butonul de mai jos pentru o solicitare.\n\n' +
            '1. Completezi formularul.\n' +
            '2. Conducerea verifică solicitarea.\n' +
            '3. Primești rezultatul în mesaj privat.\n\n' +
            '🔒 Datele tale nu sunt publicate în acest canal.'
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
        return raspunsPrivat(interaction, 'Server neautorizat.');
    }

    if (!(await arePermisiune(interaction))) {
        return raspunsPrivat(
            interaction,
            '⛔ Doar proprietarul și Vice Președintele pot publica meniurile.'
        );
    }

    await interaction.deferReply({
        flags: MessageFlags.Ephemeral
    });

    try {
        const canalMeniu = await client.channels.fetch(CANAL_MENIU);
        const canalProgramari = await client.channels.fetch(CANAL_PROGRAMARI);

        if (!canalMeniu?.isTextBased()) {
            throw new Error('Canalul Asistență nu a fost găsit.');
        }

        if (!canalProgramari?.isTextBased()) {
            throw new Error('Canalul Programări nu a fost găsit.');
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
            content: '✅ Meniurile ETC Craiova au fost publicate!'
        });

    } catch (error) {
        console.error('[EROARE MENIURI]', error);

        return interaction.editReply({
            content: '❌ Nu am putut publica meniurile. Verifică permisiunile botului.'
        });
    }
}

// ==========================================
// FORMULAR PROGRAMARE
// ==========================================

async function deschideFormularProgramare(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('etc_modal_programare')
        .setTitle('Programare ETC Craiova');

    const campuri = [
        {
            id: 'programare_nume',
            label: 'Nume și prenume',
            placeholder: 'Introdu numele complet',
            style: TextInputStyle.Short,
            max: 100
        },
        {
            id: 'programare_telefon',
            label: 'Număr de telefon',
            placeholder: 'Introdu numărul de telefon',
            style: TextInputStyle.Short,
            max: 30
        },
        {
            id: 'programare_serviciu',
            label: 'Serviciul dorit',
            placeholder: 'Ce serviciu dorești?',
            style: TextInputStyle.Short,
            max: 150
        },
        {
            id: 'programare_data_ora',
            label: 'Data și ora dorită',
            placeholder: 'Exemplu: 25.12.2026, ora 14:00',
            style: TextInputStyle.Short,
            max: 100
        },
        {
            id: 'programare_detalii',
            label: 'Motivul și detaliile solicitării',
            placeholder: 'Descrie solicitarea ta',
            style: TextInputStyle.Paragraph,
            max: 1000
        }
    ];

    for (const camp of campuri) {
        const input = new TextInputBuilder()
            .setCustomId(camp.id)
            .setLabel(camp.label)
            .setPlaceholder(camp.placeholder)
            .setStyle(camp.style)
            .setRequired(true)
            .setMaxLength(camp.max);

        modal.addComponents(
            new ActionRowBuilder().addComponents(input)
        );
    }

    return interaction.showModal(modal);
}

// ==========================================
// TRIMITERE PROGRAMARE LA STAFF
// ==========================================

async function trimiteProgramare(interaction) {
    if (!interaction.guild || interaction.guild.id !== GUILD_ID) {
        return raspunsPrivat(interaction, 'Server neautorizat.');
    }

    const canal = await interaction.guild.channels.fetch(
        CANAL_PROGRAMARI_STAFF
    );

    if (!canal?.isTextBased()) {
        return raspunsPrivat(
            interaction,
            'Nu am găsit canalul privat pentru programări.'
        );
    }

    const nume = interaction.fields.getTextInputValue('programare_nume');
    const telefon = interaction.fields.getTextInputValue('programare_telefon');
    const serviciu = interaction.fields.getTextInputValue('programare_serviciu');
    const dataOra = interaction.fields.getTextInputValue('programare_data_ora');
    const detalii = interaction.fields.getTextInputValue('programare_detalii');

    const embed = new EmbedBuilder()
        .setColor(0xD4AF37)
        .setTitle('📅 SOLICITARE NOUĂ DE PROGRAMARE')
        .setDescription(
            'O solicitare nouă a fost trimisă către conducerea ETC Craiova.'
        )
        .addFields(
            { name: '👤 Nume și prenume', value: nume },
            { name: '📞 Telefon', value: telefon },
            { name: '🛠️ Serviciul dorit', value: serviciu },
            { name: '📆 Data și ora dorită', value: dataOra },
            { name: '📝 Motiv și detalii', value: detalii },
            {
                name: '👤 Cont Discord',
                value: `${interaction.user.tag} (${interaction.user.id})`
            }
        )
        .setFooter({
            text: `Solicitant ID: ${interaction.user.id} | Status: În așteptare`
        })
        .setTimestamp();

    const mesaj = await canal.send({
        content: '📩 **Solicitare nouă de programare – ETC Craiova**',
        embeds: [embed],
        allowedMentions: { parse: [] }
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

    await mesaj.edit({ components: [butoane] });

    return raspunsPrivat(
        interaction,
        '✅ Solicitarea ta a fost trimisă conducerii ETC Craiova.\n\n' +
        'Vei primi rezultatul în mesaj privat.\n\n' +
        '⚠️ Programarea nu este confirmată până la aprobarea conducerii.'
    );
}

// ==========================================
// APROBARE / RESPINGERE PROGRAMĂRI
// ==========================================

async function gestioneazaDecizie(interaction, aproba) {
    if (!interaction.guild || interaction.guild.id !== GUILD_ID) {
        return raspunsPrivat(interaction, 'Server neautorizat.');
    }

    if (interaction.channelId !== CANAL_PROGRAMARI_STAFF) {
        return raspunsPrivat(
            interaction,
            'Deciziile se pot lua doar în programari-staff.'
        );
    }

    if (!(await arePermisiune(interaction))) {
        return raspunsPrivat(
            interaction,
            '⛔ Nu ai permisiunea să gestionezi programările.'
        );
    }

    const prefix = aproba ? 'etc_aproba_' : 'etc_respinge_';
    const mesajId = interaction.customId.substring(prefix.length);

    const canal = await interaction.guild.channels.fetch(
        CANAL_PROGRAMARI_STAFF
    );

    if (!canal?.isTextBased()) {
        return raspunsPrivat(interaction, 'Canal staff indisponibil.');
    }

    let mesaj;

    try {
        mesaj = await canal.messages.fetch(mesajId);
    } catch {
        return raspunsPrivat(interaction, 'Solicitarea nu a fost găsită.');
    }

    if (!mesaj.embeds.length) {
        return raspunsPrivat(interaction, 'Solicitarea nu conține date valide.');
    }

    const embedVechi = mesaj.embeds[0];
    const footer = embedVechi.footer?.text || '';

    if (!footer.includes('Status: În așteptare')) {
        return raspunsPrivat(interaction, 'Solicitarea a fost deja soluționată.');
    }

    const potrivire = footer.match(/Solicitant ID:\s*(\d+)/);

    if (!potrivire) {
        return raspunsPrivat(interaction, 'Nu am putut identifica solicitantul.');
    }

    const solicitantId = potrivire[1];
    const status = aproba ? 'Aprobată' : 'Respinsă';

    const embedActualizat = EmbedBuilder.from(embedVechi)
        .setColor(aproba ? 0x2ECC71 : 0xE74C3C)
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

    await mesaj.edit({
        embeds: [embedActualizat],
        components: [butoaneDezactivate]
    });

    let notificareTrimisa = true;

    try {
        const utilizator = await client.users.fetch(solicitantId);

        await utilizator.send(
            aproba
                ? '✅ **ETC CRAIOVA – PROGRAMARE APROBATĂ!**\n\n' +
                  'Solicitarea ta a fost aprobată de conducerea ETC Craiova.\n\n' +
                  'Te rugăm să contactezi echipa pentru confirmarea finală.'
                : '❌ **ETC CRAIOVA – PROGRAMARE RESPINSĂ**\n\n' +
                  'Solicitarea ta nu a fost aprobată de conducerea ETC Craiova.\n\n' +
                  'Pentru informații suplimentare, contactează echipa.'
        );
    } catch (error) {
        notificareTrimisa = false;
        console.error('[EROARE DM CLIENT]', error);
    }

    return raspunsPrivat(
        interaction,
        `${aproba ? '✅ Programarea a fost aprobată.' : '❌ Programarea a fost respinsă.'} ` +
        (notificareTrimisa
            ? 'Clientul a fost notificat în privat.'
            : 'Nu am putut trimite mesajul privat clientului.')
    );
}

// ==========================================
// SISTEM DE TICHEte PRIVATE
// ==========================================

async function deschideTichet(interaction) {
    if (!interaction.guild || interaction.guild.id !== GUILD_ID) {
        return raspunsPrivat(interaction, 'Server neautorizat.');
    }

    const guild = interaction.guild;
    const canale = await guild.channels.fetch();

    const existent = canale.find(channel =>
        channel &&
        channel.type === ChannelType.GuildText &&
        channel.topic?.includes(`ETC_TICKET_OWNER=${interaction.user.id}`) &&
        !channel.topic?.includes('ETC_TICKET_CLOSED=true')
    );

    if (existent) {
        return raspunsPrivat(
            interaction,
            `Ai deja un tichet deschis: ${existent}`
        );
    }

    await interaction.deferReply({
        flags: MessageFlags.Ephemeral
    });

    try {
        const numeCanal = `tichet-${interaction.user.username}`
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, '')
            .slice(0, 70);

        const canal = await guild.channels.create({
            name: numeCanal || `tichet-${interaction.user.id}`,
            type: ChannelType.GuildText,
            topic: `ETC_TICKET_OWNER=${interaction.user.id}`,
            permissionOverwrites: [
                {
                    id: guild.roles.everyone.id,
                    deny: [PermissionFlagsBits.ViewChannel]
                },
                {
                    id: interaction.user.id,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.AttachFiles,
                        PermissionFlagsBits.EmbedLinks
                    ]
                },
                {
                    id: guild.ownerId,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.ManageMessages
                    ]
                },
                {
                    id: ROLE_VICE_PRESEDINTE,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.ManageMessages
                    ]
                },
                {
                    id: client.user.id,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.ManageChannels,
                        PermissionFlagsBits.ManageMessages
                    ]
                }
            ]
        });

        const embed = new EmbedBuilder()
            .setColor(0xD4AF37)
            .setTitle('🎫 ETC CRAIOVA – TICHET DE ASISTENȚĂ')
            .setDescription(
                `Salut, ${interaction.user}!\n\n` +
                'Tichetul tău privat a fost creat.\n\n' +
                'Descrie problema sau solicitarea ta, iar un membru al conducerii te va ajuta.\n\n' +
                '🔒 Acest canal este privat.'
            )
            .addFields({
                name: 'Conducere',
                value: 'Proprietar și Vice Președinte'
            })
            .setFooter({
                text: 'ETC Craiova • Asistență oficială'
            })
            .setTimestamp();

        const butonInchidere = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('etc_ticket_close')
                .setLabel('Închide tichetul')
                .setEmoji('🔒')
                .setStyle(ButtonStyle.Danger)
        );

        await canal.send({
            content: `${interaction.user} Bun venit!`,
            embeds: [embed],
            components: [butonInchidere],
            allowedMentions: {
                users: [interaction.user.id]
            }
        });

        return interaction.editReply({
            content: `✅ Tichetul tău a fost creat: ${canal}`
        });

    } catch (error) {
        console.error('[EROARE CREARE TICHET]', error);

        return interaction.editReply({
            content:
                '❌ Nu am putut crea tichetul. Botul are nevoie de permisiunea Manage Channels și de acces la server.'
        });
    }
}

// ==========================================
// MESAJ NOU ÎN TICHet
// ==========================================

client.on(Events.MessageCreate, async message => {
    try {
        if (!message.guild || message.guild.id !== GUILD_ID) return;
        if (message.author.bot) return;

        const canal = message.channel;

        if (
            canal.type !== ChannelType.GuildText ||
            !canal.topic?.includes('ETC_TICKET_OWNER=')
        ) {
            return;
        }

        if (canal.topic.includes('ETC_TICKET_CLOSED=true')) return;

        const potrivire = canal.topic.match(/ETC_TICKET_OWNER=(\d+)/);

        if (!potrivire) return;

        const proprietarTichet = potrivire[1];

        // Notificăm conducerea numai când scrie clientul.
        if (message.author.id !== proprietarTichet) return;

        const ownerId = message.guild.ownerId;

        const embed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setTitle('✅ MESAJ PRIMIT – ETC CRAIOVA')
            .setDescription(
                'Mesajul tău a fost primit cu succes!\n\n' +
                'Conducerea ETC Craiova a fost notificată și îți va răspunde direct în acest tichet.'
            )
            .setFooter({
                text: 'ETC Craiova • Confirmare automată'
            })
            .setTimestamp();

        await canal.send({
            content:
                `📩 **NOTIFICARE PENTRU CONDUCERE**\n` +
                `<@${ownerId}> <@&${ROLE_VICE_PRESEDINTE}>\n\n` +
                `Un client a trimis un mesaj nou în tichetul ${canal}.\n` +
                'Vă rugăm să verificați solicitarea și să răspundeți direct aici.',
            embeds: [embed],
            allowedMentions: {
                users: [ownerId],
                roles: [ROLE_VICE_PRESEDINTE]
            }
        });

        console.log(
            `[TICHET] Mesaj nou de la ${message.author.tag} în ${canal.name}`
        );

    } catch (error) {
        console.error('[EROARE MESAJ TICHET]', error);
    }
});

// ==========================================
// ÎNCHIDERE TICHET
// ==========================================

async function inchideTichet(interaction) {
    const canal = interaction.channel;

    if (
        !interaction.guild ||
        interaction.guild.id !== GUILD_ID ||
        !canal ||
        canal.type !== ChannelType.GuildText ||
        !canal.topic?.includes('ETC_TICKET_OWNER=')
    ) {
        return raspunsPrivat(
            interaction,
            'Acest buton poate fi folosit doar într-un tichet ETC Craiova.'
        );
    }

    if (canal.topic.includes('ETC_TICKET_CLOSED=true')) {
        return raspunsPrivat(interaction, 'Acest tichet este deja închis.');
    }

    const potrivire = canal.topic.match(/ETC_TICKET_OWNER=(\d+)/);

    if (!potrivire) {
        return raspunsPrivat(interaction, 'Nu am putut identifica proprietarul tichetului.');
    }

    const proprietarTichet = potrivire[1];
    const esteStaff = await arePermisiune(interaction);
    const esteClient = interaction.user.id === proprietarTichet;

    if (!esteStaff && !esteClient) {
        return raspunsPrivat(
            interaction,
            '⛔ Doar clientul, proprietarul serverului sau Vice Președintele pot închide acest tichet.'
        );
    }

    await interaction.deferUpdate();

    try {
        await canal.permissionOverwrites.edit(proprietarTichet, {
            SendMessages: false
        });

        await canal.setName(
            `inchis-${canal.name}`.slice(0, 100)
        );

        await canal.setTopic(
            `ETC_TICKET_OWNER=${proprietarTichet}; ETC_TICKET_CLOSED=true`
        );

        const randuri = interaction.message.components.map(rand =>
            ActionRowBuilder.from(rand).setComponents(
                ...rand.components.map(buton =>
                    ButtonBuilder.from(buton).setDisabled(true)
                )
            )
        );

        await interaction.message.edit({
            components: randuri
        });

        await canal.send(
            `🔒 Tichetul a fost închis de **${interaction.user.tag}**. ` +
            'Conversația rămâne disponibilă pentru consultare.'
        );

    } catch (error) {
        console.error('[EROARE ÎNCHIDERE TICHET]', error);

        return raspunsPrivat(
            interaction,
            'Nu am putut închide tichetul. Verifică permisiunile botului.'
        );
    }
}

// ==========================================
// ASISTENȚĂ
// ==========================================

async function trimiteAsistenta(interaction) {
    const embed = new EmbedBuilder()
        .setColor(0x3498DB)
        .setTitle('🛟 ETC CRAIOVA – ASISTENȚĂ')
        .setDescription(
            'Bine ai venit la centrul de asistență!\n\n' +
            'Te putem îndruma pentru:\n\n' +
            '📅 **Programări** – folosește secțiunea Programări.\n' +
            '🎫 **Probleme sau solicitări** – deschide un tichet privat.\n' +
            'ℹ️ **Informații** – consultă secțiunea Informații.\n\n' +
            'Dacă ai nevoie de ajutor personalizat, deschide un tichet și conducerea te va contacta.'
        );

    const buton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('etc_tichet')
            .setLabel('Vorbește cu staff-ul')
            .setEmoji('🎫')
            .setStyle(ButtonStyle.Success)
    );

    return interaction.reply({
        embeds: [embed],
        components: [buton],
        flags: MessageFlags.Ephemeral
    });
}

// ==========================================
// INFORMAȚII
// ==========================================

async function trimiteInformatii(interaction) {
    const embed = new EmbedBuilder()
        .setColor(0xD4AF37)
        .setTitle('ℹ️ ETC CRAIOVA – INFORMAȚII')
        .setDescription(
            'Bine ai venit la ETC Craiova!\n\n' +
            '**Cum folosești centrul nostru:**\n\n' +
            '📅 **Programări**\n' +
            'Trimite formularul cu datele solicitate. Conducerea va analiza cererea și îți va trimite rezultatul în privat.\n\n' +
            '🎫 **Tichete**\n' +
            'Deschide un tichet pentru a discuta în privat cu echipa.\n\n' +
            '🛟 **Asistență**\n' +
            'Folosește secțiunea de asistență dacă ai nevoie de îndrumare.\n\n' +
            '🔒 **Confidențialitate**\n' +
            'Solicitările de programare sunt trimise conducerii, iar rezultatul este comunicat clientului în privat.'
        )
        .setFooter({
            text: 'ETC Craiova • Centru oficial de informații'
        });

    return interaction.reply({
        embeds: [embed],
        flags: MessageFlags.Ephemeral
    });
}

// ==========================================
// BUN VENIT
// ==========================================

client.on(Events.GuildMemberAdd, async member => {
    try {
        const canal = await member.guild.channels.fetch(
            CANAL_BUN_VENIT
        );

        if (!canal?.isTextBased()) return;

        await canal.send({
            content:
                `👑 **ETC Craiova – Bun venit!**\n\n` +
                `Salut, ${member}!\n\n` +
                'Bine ai venit în comunitatea **ETC Craiova**!\n\n' +
                'Suntem aici să te ajutăm cu informații, programări și solicitări.\n\n' +
                '**Îți mulțumim că ne-ai ales!** ❤️',
            allowedMentions: {
                users: [member.id]
            }
        });
    } catch (error) {
        console.error('[EROARE BUN VENIT]', error);
    }
});

// ==========================================
// GESTIONARE INTERACȚIUNI
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
    try {
        if (interaction.isChatInputCommand()) {
            if (interaction.commandName === 'meniu') {
                return await publicaMeniuri(interaction);
            }
        }

        if (interaction.isButton()) {
            switch (interaction.customId) {
                case 'etc_programari':
                    return await deschideFormularProgramare(interaction);

                case 'etc_asistenta':
                    return await trimiteAsistenta(interaction);

                case 'etc_tichet':
                    return await deschideTichet(interaction);

                case 'etc_informatii':
                    return await trimiteInformatii(interaction);

                case 'etc_ticket_close':
                    return await inchideTichet(interaction);
            }

            if (interaction.customId.startsWith('etc_aproba_')) {
                return await gestioneazaDecizie(interaction, true);
            }

            if (interaction.customId.startsWith('etc_respinge_')) {
                return await gestioneazaDecizie(interaction, false);
            }
        }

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
                'A apărut o eroare. Încearcă din nou sau contactează echipa.'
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
        console.log('Programări:', CANAL_PROGRAMARI);
        console.log('Programări staff:', CANAL_PROGRAMARI_STAFF);
        console.log('Rol Vice Președinte:', ROLE_VICE_PRESEDINTE);
        console.log('Sistem tichete private: ACTIV');
        console.log('Confirmări automate tichete: ACTIV');
        console.log('Notificări conducere: ACTIV');
        console.log('Răspunsuri în tichete: ACTIV');

    } catch (error) {
        console.error('[EROARE ÎNREGISTRARE COMENZI]', error);
    }
});

// ==========================================
// CONECTARE
// ==========================================

client.login(process.env.DISCORD_TOKEN);
