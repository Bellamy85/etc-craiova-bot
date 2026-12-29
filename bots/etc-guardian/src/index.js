"use strict";

// ETC Guardian rulează ca proces separat și nu încarcă .env-ul comun.
// Autentificarea este permisă exclusiv prin GUARDIAN_DISCORD_TOKEN.

const {
    Client,
    Events,
    GatewayIntentBits,
    REST,
    Routes,
    SlashCommandBuilder,
    ChannelType,
    PermissionsBitField,
    EmbedBuilder,
    AttachmentBuilder,
    MessageFlags,
    AuditLogEvent
} = require("discord.js");
const fs = require("node:fs/promises");
const path = require("node:path");
const { createEngineClient } = require("../../../lib/etc-engine-client");

const TOKEN = String(process.env.GUARDIAN_DISCORD_TOKEN || "").trim().replace(/^["']|["']$/g, "");
const CLIENT_ID = process.env.GUARDIAN_DISCORD_CLIENT_ID || "1584738011826880645";
const GUILD_ID = process.env.GUARDIAN_DISCORD_GUILD_ID || "1583092125204218040";
const NOTIFICATION_CHANNEL_ID = process.env.GUARDIAN_NOTIFICATION_CHANNEL_ID || "1586052663097696337";
const OWNER_ID = process.env.GUARDIAN_DISCORD_OWNER_ID || "1433505168712012017";
const JOIN_BURST_WINDOW_MS = 30000;
const JOIN_BURST_THRESHOLD = Math.max(3, Number(process.env.GUARDIAN_JOIN_BURST_THRESHOLD || 5));
const recentHumanJoins = [];
const SCAN_INTERVAL_HOURS = Math.max(1, Number(process.env.GUARDIAN_SCAN_INTERVAL_HOURS || 3));
const FLAGS = PermissionsBitField.Flags;
const DATA_DIR = path.join(__dirname, "..", "data");
const STATE_FILE = path.join(DATA_DIR, "guardian-state.json");

for (const [name, value] of Object.entries({
    GUARDIAN_DISCORD_TOKEN: TOKEN,
    GUARDIAN_DISCORD_CLIENT_ID: CLIENT_ID,
    GUARDIAN_DISCORD_GUILD_ID: GUILD_ID
})) {
    if (!value) {
        console.error("[GUARDIAN] Configurare incompleta: lipseste " + name + ".");
        process.exit(78);
    }
}
if (/^Bot\s+/i.test(TOKEN)) {
    console.error("[GUARDIAN] GUARDIAN_DISCORD_TOKEN trebuie sa fie tokenul Bot brut, fara prefixul 'Bot '.");
    process.exit(78);
}
if (!Number.isFinite(SCAN_INTERVAL_HOURS) || SCAN_INTERVAL_HOURS < 1) {
    throw new Error("GUARDIAN_SCAN_INTERVAL_HOURS trebuie sa fie cel putin 1.");
}

// Roluri ETC care nu pot fi modificate de Guardian. Protejarea din cod
// completeaza ierarhia Discord; nu o inlocuieste.
// Xenon este exceptat numai de la alerta de eliminare; celelalte alerte de securitate rămân active.
const EXCLUDED_BOT_REMOVAL_ALERT_IDS = new Set([
    "416358583220043796" // Xenon
]);

const PROTECTED_ROLE_IDS = new Set([
    "1583136575179460638", // Fondator
    "1583355483958288488", // Vicepresedinte
    "1584754069921079338", // ETC Guardian
    "1583790789052338218", // ETC Craiova
    "1585281467884507300"  // ETC Architect
]);
const HIGH_RISK_PERMISSIONS = [
    "Administrator", "ManageGuild", "ManageRoles", "ManageChannels",
    "ManageWebhooks", "ManageGuildExpressions", "ManageEmojisAndStickers",
    "ManageMessages", "ManageThreads", "ManageEvents", "ManageNicknames",
    "MentionEveryone", "CreateInstantInvite", "ViewAuditLog", "BanMembers",
    "KickMembers", "ModerateMembers"
];

const command = new SlashCommandBuilder()
    .setName("guardian")
    .setDescription("Securitate si monitorizare ETC Craiova")
    .addSubcommand(s => s.setName("status").setDescription("Verifica starea si accesul Guardian"))
    .addSubcommand(s => s.setName("inspectie").setDescription("Inspecteaza securitatea serverului, fara modificari"))
    .addSubcommand(s => s.setName("audit").setDescription("Afiseaza cele mai recente intrari din audit log"))
    .addSubcommand(s => s.setName("acces").setDescription("Verifica accesul Guardian la canale si jurnal"))
    .addSubcommand(s => s.setName("boti").setDescription("Inventariaza botii instalati pe server, inclusiv offline"))
    .addSubcommand(s => s.setName("ajutor").setDescription("Afiseaza regulile si comenzile Guardian"));

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildModeration
    ]
});

const engineClient = createEngineClient({
    agent: "guardian",
    key: process.env.ETC_ENGINE_GUARDIAN_KEY,
    baseUrl: process.env.ETC_ENGINE_URL,
    logger: console
});

const state = { startedAt: new Date().toISOString(), alerts: 0, lastInspectionAt: null, lastFindings: [] };
let inspectionRunning = false;
const recentAlerts = new Map();

function now() { return new Date().toISOString(); }
function dateText(value) {
    return new Date(value).toLocaleString("ro-RO", { timeZone: "Europe/Berlin" });
}
function clip(value, max = 3500) { return String(value || "").slice(0, max); }

async function sendNotice(title, description, color = 0xD4AF37) {
    const body = "🛡️ **ETC GUARDIAN — " + title + "**\n" + clip(description, 3500);
    console.log("[GUARDIAN] " + title + ": " + clip(description, 1800).replace(/\n/g, " | "));
    if (typeof process.send === "function" && process.connected) {
        process.send({
            type: "etc:notification",
            source: "guardian",
            title: "ETC GUARDIAN — " + String(title).slice(0, 160),
            description: clip(description, 3500),
            color: Number.isInteger(color) ? color : 0xD4AF37
        });
        console.log("[CENTRAL HUB] Alerta transmisă către ETC Craiova prin IPC.");
        return true;
    }
    if (!NOTIFICATION_CHANNEL_ID) {
        console.warn("[GUARDIAN] GUARDIAN_NOTIFICATION_CHANNEL_ID nu este configurat; notificarea a ramas in consola.");
        return false;
    }
    try {
        const channel = await client.channels.fetch(NOTIFICATION_CHANNEL_ID);
        if (!channel || channel.type !== ChannelType.GuildText || channel.guildId !== GUILD_ID) {
            throw new Error("Canalul de notificari nu exista, nu este text sau nu apartine serverului configurat.");
        }
        const embed = new EmbedBuilder()
            .setColor(color)
            .setTitle("🛡️ ETC GUARDIAN — " + title)
            .setDescription(clip(description, 3900))
            .setTimestamp()
            .setFooter({ text: "ETC Craiova • Securitate Guardian" });
        await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
        return true;
    } catch (error) {
        console.error("[GUARDIAN] Nu am putut trimite notificarea:", error.message);
        return false;
    }
}

async function saveState() {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const temp = STATE_FILE + ".tmp";
    await fs.writeFile(temp, JSON.stringify(state, null, 2), "utf8");
    await fs.rename(temp, STATE_FILE);
}
async function loadState() {
    try {
        const saved = JSON.parse(await fs.readFile(STATE_FILE, "utf8"));
        Object.assign(state, saved);
    } catch (error) {
        if (error.code !== "ENOENT") console.error("[GUARDIAN] Istoric indisponibil:", error.message);
    }
}

function assertFounder(interaction) {
    if (!interaction.inGuild() || interaction.guildId !== GUILD_ID) {
        throw new Error("Comanda este disponibila numai pe serverul ETC Craiova.");
    }
    if (interaction.user.id !== OWNER_ID) {
        throw new Error("Acces refuzat. Numai Fondatorul configurat poate folosi comenzile Guardian.");
    }
}
async function replyPrivate(interaction, content, files = []) {
    const payload = { content: clip(content, 1900), files, flags: MessageFlags.Ephemeral };
    if (interaction.deferred) return interaction.editReply({ content: payload.content, files });
    if (interaction.replied) return interaction.followUp(payload);
    return interaction.reply(payload);
}

function getRiskPermissions(role) {
    return HIGH_RISK_PERMISSIONS.filter(name => role.permissions.has(FLAGS[name]));
}
async function inspectGuild(guild) {
    const [roles, channels, me] = await Promise.all([
        guild.roles.fetch(),
        guild.channels.fetch(),
        guild.members.fetchMe()
    ]);
    const findings = [];
    const roleLines = [];

    // Discord poate returna intrari nule in colectii; le ignoram inainte de accesarea proprietatilor.
    const validRoles = [...roles.values()].filter(role =>
        role && typeof role.id === "string" && typeof role.position === "number"
    );
    const validChannels = [...channels.values()].filter(channel =>
        channel && typeof channel.type === "number"
    );

    const sortedRoles = validRoles.sort((a, b) => b.position - a.position);
    for (const role of sortedRoles) {
        if (role.id === guild.id) continue;
        const risk = getRiskPermissions(role);
        const isFounderRole = role.id === "1583136575179460638";
        if (!isFounderRole && role.permissions.has(FLAGS.Administrator)) {
            findings.push("CRITIC: rolul „" + role.name + "” are Administrator (ID " + role.id + ").");
        } else if (!isFounderRole && risk.length) {
            findings.push("RIDICAT: rolul „" + role.name + "” are: " + risk.join(", ") + ".");
        }
        if (PROTECTED_ROLE_IDS.has(role.id)) {
            roleLines.push("• " + role.name + " — rol protejat, pozitie " + role.position + ".");
        }
    }

    const guardianHighestRole = me.roles?.highest ?? null;
    if (!guardianHighestRole) {
        findings.push("CONFIGURARE: nu s-a putut identifica rolul principal al botului Guardian.");
    }
    if (!me.roles?.cache?.has("1584754069921079338")) {
        findings.push("CONFIGURARE: membrul bot ETC Guardian nu are rolul ETC Guardian configurat.");
    }
    const expectedHierarchy = [
        { id: "1583136575179460638", label: "Fondator", relation: "above" },
        { id: "1583355483958288488", label: "Vicepresedinte", relation: "above" },
        { id: "1583790789052338218", label: "ETC Craiova", relation: "above" },
        { id: "1585281467884507300", label: "ETC Architect", relation: "below" }
    ];
    for (const expected of expectedHierarchy) {
        const role = roles.get(expected.id);
        if (!role) {
            findings.push("CONFIGURARE: rolul protejat " + expected.label + " nu a fost gasit (ID " + expected.id + ").");
            continue;
        }
        if (!guardianHighestRole) continue;
        const comparison = role.comparePositionTo(guardianHighestRole);
        const valid = expected.relation === "above" ? comparison > 0 : comparison < 0;
        if (!valid) {
            findings.push("IERARHIE: rolul " + expected.label + " nu se afla in pozitia asteptata fata de ETC Guardian.");
        }
    }

    const botPerms = me.permissions;
    for (const name of ["ViewAuditLog", "ViewChannel", "SendMessages"]) {
        if (!botPerms.has(FLAGS[name])) findings.push("CONFIGURARE: Guardian nu are permisiunea " + name + ".");
    }

    const everyone = roles.get(guild.id);
    if (everyone?.permissions.has(FLAGS.Administrator)) {
        findings.push("CRITIC: @everyone are permisiunea Administrator.");
    }

    const categories = validChannels.filter(channel => channel.type === ChannelType.GuildCategory);
    const textChannels = validChannels.filter(channel => channel.type !== ChannelType.GuildCategory);
    const inaccessible = textChannels.filter(channel => {
        try {
            return !channel.permissionsFor(me)?.has(FLAGS.ViewChannel);
        } catch {
            return true;
        }
    });
    if (inaccessible.length) {
        findings.push("ACCES: Guardian nu poate vedea " + inaccessible.length + " canale; verificarea permisiunilor acestora poate fi incompleta.");
    }

    const highestRoleName = guardianHighestRole?.name ?? "necunoscut";
    const highestRolePosition = guardianHighestRole?.position ?? "necunoscuta";
    const lines = [
        "ETC GUARDIAN — RAPORT DE SECURITATE",
        "Server: " + guild.name + " (" + guild.id + ")",
        "Data: " + dateText(now()),
        "Bot: " + client.user.tag + " | ID " + client.user.id,
        "Rol principal Guardian: " + highestRoleName + " | pozitie " + highestRolePosition,
        "Total: " + validRoles.length + " roluri | " + categories.length + " categorii | " + textChannels.length + " canale",
        "",
        "ROLURI PRIVILEGIATE PROTEJATE:"
    ];
    lines.push(...(roleLines.length ? roleLines : ["• Nu au fost identificate rolurile protejate in cache. Verificati ID-urile configurate."]));
    lines.push("", "CONSTĂTĂRI:");
    lines.push(...(findings.length ? findings.map((f, i) => (i + 1) + ". " + f) : ["Nu au fost detectate probleme de baza in datele accesibile."]));
    lines.push("", "LIMITA: inspectia este numai in citire. Guardian nu modifica roluri, permisiuni, canale, membri sau alti boți. Nu poate garanta protectie absoluta si nu poate detecta compromiterea conturilor/tokenurilor din Discord.");
    return {
        at: now(),
        counts: { roles: validRoles.length, categories: categories.length, channels: textChannels.length },
        findings,
        text: lines.join("\n")
    };
}

async function runInspection(guild, reason = "manuala") {
    if (inspectionRunning) return null;
    inspectionRunning = true;
    try {
        const report = await inspectGuild(guild);
        state.lastInspectionAt = report.at;
        state.lastFindings = report.findings.slice(0, 100);
        await saveState();
        const summary = "Server: " + guild.name +
            "\nRoluri: " + report.counts.roles +
            " | Categorii: " + report.counts.categories +
            " | Canale: " + report.counts.channels +
            "\nConstatari: " + report.findings.length +
            "\nInspectie: " + reason + " — " + dateText(report.at) +
            "\nNu au fost efectuate modificari.";
        await sendNotice("INSPECTIE " + reason.toUpperCase(), summary + "\n\n" + report.text, report.findings.length ? 0xE67E22 : 0x2ECC71);
        console.log("[GUARDIAN] Inspectia s-a incheiat. Constatari: " + report.findings.length + ".");
        return report;
    } finally {
        inspectionRunning = false;
    }
}

async function alertOnce(key, title, description, color = 0xE74C3C) {
    const stamp = Date.now();
    const previous = recentAlerts.get(key) || 0;
    if (stamp - previous < 10000) return;
    for (const [oldKey, oldStamp] of recentAlerts) {
        if (stamp - oldStamp > 60000) recentAlerts.delete(oldKey);
    }
    recentAlerts.set(key, stamp);
    state.alerts += 1;
    await saveState().catch(() => {});
    await sendNotice(title, description, color);
}

function safeAuditTarget(entry) {
    const target = entry.target;
    if (!target) return "tinta necunoscuta";
    return (target.name || target.tag || target.id || "tinta necunoscuta") + (target.id ? " (ID " + target.id + ")" : "");
}

client.on(Events.GuildMemberAdd, async member => {
    if (member.guild.id !== GUILD_ID) return;
    if (member.user.bot) {
        await alertOnce("bot-add-" + member.id, "BOT NOU ADĂUGAT",
            "A fost adaugat un bot pe server.\nBot: " + member.user.tag + "\nID: " + member.id +
            "\nGuardian nu l-a aprobat, blocat sau eliminat. Fondatorul trebuie sa verifice aplicatia, permisiunile si persoana care l-a invitat.");
        return;
    }
    const stamp = Date.now();
    recentHumanJoins.push(stamp);
    while (recentHumanJoins.length && stamp - recentHumanJoins[0] > JOIN_BURST_WINDOW_MS) recentHumanJoins.shift();
    if (recentHumanJoins.length >= JOIN_BURST_THRESHOLD) {
        await alertOnce("join-burst-" + Math.floor(stamp / JOIN_BURST_WINDOW_MS), "POSIBIL RAID — VAL DE INTRĂRI",
            "Au intrat " + recentHumanJoins.length + " membri umani in aproximativ 30 secunde. Guardian a emis alerta, fara kick/ban automat. Fondatorul trebuie sa verifice conturile si auditul.", 0xE74C3C);
    }
});

client.on(Events.GuildMemberRemove, async member => {
    if (member.guild.id !== GUILD_ID || !member.user?.bot) return;
    if (EXCLUDED_BOT_REMOVAL_ALERT_IDS.has(member.id)) {
        console.log("[GUARDIAN] Alerta de eliminare ignorată pentru botul exceptat Xenon (" + member.id + ").");
        return;
    }
    await alertOnce("bot-remove-" + member.id, "BOT ELIMINAT DE PE SERVER",
        "Un bot a fost eliminat de pe server.\nBot: " + member.user.tag + "\nID: " + member.id +
        "\nVerificati audit log pentru actor si confirmati daca eliminarea a fost autorizata.");
});

client.on(Events.GuildRoleCreate, async role => {
    if (role.guild.id !== GUILD_ID) return;
    const perms = getRiskPermissions(role);
    await alertOnce("role-create-" + role.id, "ROL NOU CREAT",
        "Rol: " + role.name + "\nID: " + role.id + "\nPermisiuni sensibile: " + (perms.join(", ") || "niciuna") +
        "\nVerificati daca rolul si permisiunile au fost aprobate de Fondator.", perms.length ? 0xE74C3C : 0xE67E22);
});

client.on(Events.GuildRoleUpdate, async (oldRole, newRole) => {
    if (newRole.guild.id !== GUILD_ID) return;
    const oldPerms = getRiskPermissions(oldRole);
    const newPerms = getRiskPermissions(newRole);
    const gained = newPerms.filter(p => !oldPerms.includes(p));
    const lost = oldPerms.filter(p => !newPerms.includes(p));
    const protectedRole = PROTECTED_ROLE_IDS.has(newRole.id);
    if (gained.length || lost.length || oldRole.name !== newRole.name || oldRole.position !== newRole.position || protectedRole) {
        await alertOnce("role-update-" + newRole.id + "-" + newRole.permissions.bitfield.toString(),
            protectedRole ? "ROL PRIVILEGIAT MODIFICAT" : "ROL MODIFICAT",
            "Rol: " + newRole.name + "\nID: " + newRole.id +
            "\nPermisiuni sensibile adaugate: " + (gained.join(", ") || "niciuna") +
            "\nPermisiuni sensibile eliminate: " + (lost.join(", ") || "niciuna") +
            "\nNume/pozitie schimbate: " + (oldRole.name !== newRole.name || oldRole.position !== newRole.position ? "da" : "nu") +
            "\nGuardian doar alerteaza; nu inverseaza schimbarea.");
    }
});

client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
    if (newMember.guild.id !== GUILD_ID) return;
    const added = newMember.roles.cache.filter(role => !oldMember.roles.cache.has(role.id));
    const removed = oldMember.roles.cache.filter(role => !newMember.roles.cache.has(role.id));
    const sensitiveAdded = added.filter(role =>
        PROTECTED_ROLE_IDS.has(role.id) || getRiskPermissions(role).length > 0
    );
    const sensitiveRemoved = removed.filter(role => PROTECTED_ROLE_IDS.has(role.id));
    if (sensitiveAdded.size || sensitiveRemoved.size) {
        await alertOnce("member-roles-" + newMember.id + "-" + newMember.roles.cache.map(r => r.id).sort().join(","),
            "ROLURI SENSIBILE ATRIBUITE / RETRASE",
            "Membru: " + newMember.user.tag + " (ID " + newMember.id + ")" +
            "\nRoluri sensibile adaugate: " + (sensitiveAdded.map(r => r.name).join(", ") || "niciunul") +
            "\nRoluri protejate retrase: " + (sensitiveRemoved.map(r => r.name).join(", ") || "niciunul") +
            "\nVerificati audit log pentru actor si motiv. Guardian nu modifica rolurile.");
    }
});

client.on(Events.GuildRoleDelete, async role => {
    if (role.guild.id !== GUILD_ID) return;
    await alertOnce("role-delete-" + role.id, PROTECTED_ROLE_IDS.has(role.id) ? "ROL PRIVILEGIAT ȘTERS" : "ROL ȘTERS",
        "Rol: " + role.name + "\nID: " + role.id +
        "\nGuardian nu recreeaza roluri si nu modifica automat ierarhia.");
});

client.on(Events.ChannelCreate, async channel => {
    if (channel.guildId !== GUILD_ID) return;
    await alertOnce("channel-create-" + channel.id, "CANAL NOU CREAT",
        "Canal: #" + (channel.name || "necunoscut") + "\nID: " + channel.id +
        "\nCategorie: " + (channel.parent?.name || "fara categorie") + ".");
});
client.on(Events.ChannelDelete, async channel => {
    if (channel.guildId !== GUILD_ID) return;
    await alertOnce("channel-delete-" + channel.id, "CANAL ȘTERS",
        "Canal: #" + (channel.name || "necunoscut") + "\nID: " + channel.id +
        "\nGuardian nu recreeaza automat canale.");
});
client.on(Events.ChannelUpdate, async (oldChannel, newChannel) => {
    if (newChannel.guildId !== GUILD_ID) return;
    const oldOverwrites = oldChannel.permissionOverwrites?.cache;
    const newOverwrites = newChannel.permissionOverwrites?.cache;
    if (oldOverwrites && newOverwrites && JSON.stringify(oldOverwrites.map(x => x.toJSON())) !== JSON.stringify(newOverwrites.map(x => x.toJSON()))) {
        await alertOnce("channel-overwrite-" + newChannel.id + "-" + Date.now().toString().slice(0, -4),
            "PERMISIUNI CANAL MODIFICATE",
            "Canal: #" + newChannel.name + "\nID: " + newChannel.id +
            "\nRegulile explicite de acces s-au schimbat. Verificati cine are acces si daca schimbarea a fost aprobata.");
    }
});

client.on(Events.GuildAuditLogEntryCreate, async (entry, guild) => {
    if (guild.id !== GUILD_ID) return;
    const sensitiveActions = [
        AuditLogEvent.BotAdd,
        AuditLogEvent.MemberKick,
        AuditLogEvent.MemberBanAdd,
        AuditLogEvent.MemberBanRemove,
        AuditLogEvent.RoleCreate,
        AuditLogEvent.RoleUpdate,
        AuditLogEvent.RoleDelete,
        AuditLogEvent.ChannelCreate,
        AuditLogEvent.ChannelUpdate,
        AuditLogEvent.ChannelDelete,
        AuditLogEvent.MemberRoleUpdate,
        AuditLogEvent.WebhookCreate,
        AuditLogEvent.WebhookUpdate,
        AuditLogEvent.WebhookDelete,
        AuditLogEvent.IntegrationCreate,
        AuditLogEvent.IntegrationUpdate,
        AuditLogEvent.IntegrationDelete,
        AuditLogEvent.InviteCreate,
        AuditLogEvent.InviteDelete
    ];
    if (!sensitiveActions.includes(entry.action)) return;
    const actor = entry.executor ? entry.executor.tag + " (ID " + entry.executor.id + ")" : "necunoscut";
    await alertOnce("audit-" + entry.id, "ACTIVITATE ADMINISTRATIVĂ",
        "Actiune Discord: " + entry.action +
        "\nExecutata de: " + actor +
        "\nTinta: " + safeAuditTarget(entry) +
        "\nMotiv: " + (entry.reason || "nespecificat") +
        "\nVerificati daca actiunea a fost autorizata.");
});

client.on(Events.GuildUpdate, async (oldGuild, newGuild) => {
    if (newGuild.id !== GUILD_ID) return;
    if (oldGuild.name !== newGuild.name || oldGuild.icon !== newGuild.icon || oldGuild.verificationLevel !== newGuild.verificationLevel ||
        oldGuild.explicitContentFilter !== newGuild.explicitContentFilter || oldGuild.mfaLevel !== newGuild.mfaLevel) {
        await alertOnce("guild-update-" + newGuild.id + "-" + Date.now().toString().slice(0, -4),
            "SETĂRI SERVER MODIFICATE",
            "Au fost schimbate setari generale ale serverului (nume, icon, verificare, filtrare continut sau MFA). Verificati jurnalul de audit Discord.");
    }
});

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand() || interaction.commandName !== "guardian") return;
    try {
        assertFounder(interaction);
        const sub = interaction.options.getSubcommand();
        if (sub === "ajutor") {
            return replyPrivate(interaction,
                "ETC GUARDIAN — Securitate si monitorizare\n\n" +
                "/guardian status — starea botului si permisiunile.\n" +
                "/guardian inspectie — audit de securitate numai in citire.\n" +
                "/guardian audit — ultimele intrari din audit log.\n" +
                "/guardian acces — verifica accesul la canale si notificari.\n" +
                "/guardian boti — inventariaza botii serverului, inclusiv offline.\n\n" +
                "Guardian monitorizeaza activitati sensibile, detecteaza valuri de intrari si trimite alerte. Nu executa kick/ban automat si nu modifica roluri sau permisiuni. Numai Fondatorul poate folosi comenzile.");
        }
        if (sub === "status") {
            const me = await interaction.guild.members.fetchMe();
            const p = me.permissions;
            const lines = [
                "ETC GUARDIAN — STATUS",
                "Online: da",
                "Server: " + interaction.guild.name,
                "Bot: " + client.user.tag + " (" + client.user.id + ")",
                "Rol principal: " + me.roles.highest.name + " | pozitie " + me.roles.highest.position,
                "ViewAuditLog: " + p.has(FLAGS.ViewAuditLog),
                "ViewChannel: " + p.has(FLAGS.ViewChannel),
                "SendMessages: " + p.has(FLAGS.SendMessages),
                "Fondator autorizat: " + OWNER_ID,
                "Canal notificari: " + (NOTIFICATION_CHANNEL_ID || "NECONFIGURAT"),
                "GuildMembers intent: activ",
                "Alerte inregistrate: " + state.alerts,
                "Ultima inspectie: " + (state.lastInspectionAt ? dateText(state.lastInspectionAt) : "inca nu a rulat"),
                "Mod operare: monitorizare + audit numai in citire."
            ];
            return replyPrivate(interaction, lines.join("\n"));
        }
        if (sub === "acces") {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const [channels, me] = await Promise.all([interaction.guild.channels.fetch(), interaction.guild.members.fetchMe()]);
            const rows = [...channels.values()].filter(channel => channel && channel.type !== ChannelType.GuildCategory);
            const inaccessible = [], noHistory = [];
            for (const channel of rows) {
                const permissions = channel.permissionsFor(me);
                if (!permissions?.has(FLAGS.ViewChannel)) inaccessible.push("#" + channel.name + " (" + channel.id + ")");
                else if (channel.isTextBased() && !permissions.has(FLAGS.ReadMessageHistory)) noHistory.push("#" + channel.name + " (" + channel.id + ")");
            }
            const notice = await interaction.guild.channels.fetch(NOTIFICATION_CHANNEL_ID).catch(() => null);
            const noticePerms = notice?.permissionsFor(me);
            const report = [
                "ETC GUARDIAN — VERIFICARE ACCES", "Canale analizate: " + rows.length,
                "Canale inaccesibile: " + inaccessible.length, "Canale fara ReadMessageHistory: " + noHistory.length,
                "Canal notificari: " + (notice ? notice.name : "LIPSA"),
                "Poate trimite notificari: " + Boolean(noticePerms?.has(FLAGS.SendMessages)),
                "Poate citi jurnalul de audit: " + me.permissions.has(FLAGS.ViewAuditLog), "",
                "INACCESIBILE:", ...(inaccessible.length ? inaccessible : ["niciunul"]), "",
                "FARA ISTORIC:", ...(noHistory.length ? noHistory : ["niciunul"]), "",
                "Guardian nu cere acces global suplimentar automat. Permisiunile lipsa trebuie acordate tintit de Fondator."
            ].join("\n");
            return replyPrivate(interaction, report);
        }
        if (sub === "boti") {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const members = await interaction.guild.members.fetch();
            const bots = [...members.values()].filter(member => member.user.bot).sort((a,b) => a.user.username.localeCompare(b.user.username));
            const lines = ["ETC GUARDIAN — INVENTAR BOTI", "Total membri incarcati: " + members.size, "Boti identificati: " + bots.length, ""];
            for (const bot of bots.slice(0, 150)) {
                const roles = bot.roles.cache.filter(role => role.id !== GUILD_ID).map(role => role.name);
                lines.push(bot.user.tag + " | ID " + bot.id + " | roluri: " + (roles.join(", ") || "fara roluri"));
            }
            if (bots.length > 150) lines.push("\nLista limitata la 150 intrari; totalul este complet.");
            return replyPrivate(interaction, lines.join("\n"));
        }
        if (sub === "inspectie") {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const report = await runInspection(interaction.guild, "manuala");
            if (!report) return interaction.editReply("O inspectie este deja in curs. Incearca din nou in cateva momente.");
            if (report.text.length < 1800) return interaction.editReply(report.text);
            const file = new AttachmentBuilder(Buffer.from(report.text, "utf8"), { name: "etc-guardian-inspectie.txt" });
            return interaction.editReply({ content: "Inspectia s-a incheiat. Raportul complet este atasat.", files: [file] });
        }
        if (sub === "audit") {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const guardianMember = await interaction.guild.members.fetchMe();
            if (!guardianMember.permissions.has(FLAGS.ViewAuditLog)) {
                return interaction.editReply("Lipseste permisiunea View Audit Log. Cere Fondatorului sa o acorde rolului Guardian; comanda nu poate citi jurnalul.");
            }
            const logs = await interaction.guild.fetchAuditLogs({ limit: 20 });
            const lines = ["ETC GUARDIAN — ULTIMELE 20 INTRARI AUDIT", ""];
            for (const entry of logs.entries.values()) {
                lines.push(dateText(entry.createdAt) + " | " + entry.action + " | " +
                    (entry.executor?.tag || "necunoscut") + " | " + safeAuditTarget(entry) +
                    " | motiv: " + (entry.reason || "-"));
            }
            const report = lines.join("\n");
            if (report.length < 1800) return interaction.editReply(report);
            const file = new AttachmentBuilder(Buffer.from(report, "utf8"), { name: "etc-guardian-audit.txt" });
            return interaction.editReply({ content: "Jurnalul de audit este atasat.", files: [file] });
        }
    } catch (error) {
        console.error("[GUARDIAN] Eroare comanda:", error);
        return replyPrivate(interaction, "ETC Guardian: " + (error.message || "eroare necunoscuta.")).catch(() => {});
    }
});

client.once(Events.ClientReady, async ready => {
    try {
        const rest = new REST({ version: "10" }).setToken(TOKEN);
        await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: [command.toJSON()] });
        const guild = await ready.guilds.fetch(GUILD_ID);
        engineClient.start(async task => {
            if (task.task_type !== "health_check") {
                throw new Error("Tip de sarcină Guardian necunoscut: " + task.task_type);
            }
            const member = await guild.members.fetchMe();
            return {
                agent: "guardian",
                online: client.isReady(),
                botId: ready.user.id,
                guildId: guild.id,
                guildName: guild.name,
                role: member.roles.highest.name,
                rolePosition: member.roles.highest.position,
                alertsObserved: state.alerts,
                lastInspectionAt: state.lastInspectionAt
            };
        });
        const me = await guild.members.fetchMe();
        console.log("ETC GUARDIAN ONLINE: " + ready.user.tag + " | " + guild.name);
        console.log("[GUARDIAN] Aplicatie: " + CLIENT_ID + " | Server: " + GUILD_ID);
        console.log("[GUARDIAN] Monitorizare pornita; nicio modificare automata a serverului.");
        await sendNotice("ONLINE", "Bot: " + ready.user.tag + "\nServer: " + guild.name +
            "\nRol principal: " + me.roles.highest.name + " | pozitie " + me.roles.highest.position +
            "\\nComenzi: /guardian status, /guardian inspectie, /guardian audit, /guardian acces, /guardian boti, /guardian ajutor" +
            "\nMod: monitorizare si audit numai in citire.");
        await runInspection(guild, "initiala");
        setInterval(() => runInspection(guild, "periodica").catch(error =>
            console.error("[GUARDIAN] Inspectie periodica esuata:", error.message)
        ), SCAN_INTERVAL_HOURS * 60 * 60 * 1000);
    } catch (error) {
        console.error("[GUARDIAN] Initializare esuata:", error);
        process.exitCode = 1;
    }
});

client.on(Events.Error, error => console.error("[GUARDIAN] Eroare Discord:", error));
process.on("unhandledRejection", error => console.error("[GUARDIAN] Promise respinsa:", error));
process.on("uncaughtException", error => console.error("[GUARDIAN] Exceptie critica:", error));

let shuttingDown = false;
function shutdown() {
    engineClient.stop();
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("[GUARDIAN] Oprire controlata.");
    client.destroy();
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

loadState().then(() => client.login(TOKEN)).catch(error => {
    if (error?.code === "TokenInvalid" || /token invalid/i.test(String(error?.message || ""))) {
        console.error("[GUARDIAN] Discord a respins GUARDIAN_DISCORD_TOKEN (TokenInvalid). Verifica tokenul Bot al aplicatiei ETC Guardian in FadeHost.");
        process.exit(78);
    }
    console.error("[GUARDIAN] Autentificare esuata:", error);
    process.exit(1);
});
