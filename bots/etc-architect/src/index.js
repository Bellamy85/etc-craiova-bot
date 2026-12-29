require("dotenv").config();
const { randomUUID } = require("node:crypto");

const {
    Client, Events, GatewayIntentBits, REST, Routes,
    SlashCommandBuilder, ChannelType, PermissionsBitField, Partials
} = require("discord.js");

const required = ["DISCORD_TOKEN", "DISCORD_CLIENT_ID", "DISCORD_GUILD_ID", "DISCORD_OWNER_ID"];
for (const key of required) {
    if (!process.env[key]) throw new Error("Lipseste variabila obligatorie: " + key);
}

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const GUILD_ID = process.env.DISCORD_GUILD_ID;
const OWNER_ID = process.env.DISCORD_OWNER_ID;
const ETC_BUS_CHANNEL_ID = process.env.ETC_BUS_CHANNEL_ID || "1584285738353295452";
const BUILDER_BOT_ID = process.env.BUILDER_BOT_ID || "";
const MAX_BYTES = Number(process.env.MAX_CONFIG_BYTES || 262144);
const APPROVAL_MS = Number(process.env.APPROVAL_TTL_MINUTES || 20) * 60000;
const FLAGS = PermissionsBitField.Flags;

const CHANNEL_TYPES = {
    text: ChannelType.GuildText,
    voice: ChannelType.GuildVoice,
    announcement: ChannelType.GuildAnnouncement,
    forum: ChannelType.GuildForum,
    stage: ChannelType.GuildStageVoice
};

const command = new SlashCommandBuilder()
    .setName("architect")
    .setDescription("Administrare controlata Evermore Tattoo Craiova")
    .addSubcommand(s => s.setName("status").setDescription("Verifica starea botului"))
    .addSubcommand(s => s.setName("importa").setDescription("Incarca planul JSON")
        .addAttachmentOption(o => o.setName("fisier").setDescription("Fisier JSON").setRequired(true)))
    .addSubcommand(s => s.setName("previzualizeaza").setDescription("Arata planul fara modificari"))
    .addSubcommand(s => s.setName("aplica").setDescription("Executa planul aprobat")
        .addStringOption(o => o.setName("confirmare").setDescription("Scrie exact APROBA CONFIGURAREA").setRequired(true)))
    .addSubcommand(s => s.setName("audit").setDescription("Verifica existenta elementelor din plan"))
    .addSubcommand(s => s.setName("builder").setDescription("Trimite o cerinta tehnica catre ETC Builder")
        .addStringOption(o => o.setName("cerinta").setDescription("Ce trebuie analizat sau pregatit de Builder").setRequired(true).setMaxLength(1000)))
    .addSubcommand(s => s.setName("construieste").setDescription("Genereaza si aplica un build sigur cu AI")
        .addStringOption(o => o.setName("cerinta").setDescription("Ce trebuie construit pe server").setRequired(true).setMaxLength(1200)))
    .addSubcommand(s => s.setName("inspectie").setDescription("Inspecteaza structura si starea permisiunilor"))
    .addSubcommand(s => s.setName("roluri").setDescription("Afiseaza rolurile serverului"))
    .addSubcommand(s => s.setName("canale").setDescription("Afiseaza categoriile si canalele serverului"))
    .addSubcommand(s => s.setName("permisiuni").setDescription("Verifica permisiunile efective ale Architect"))
    .addSubcommand(s => s.setName("plan").setDescription("Afiseaza planul de configurare curent"))
    .addSubcommand(s => s.setName("raport").setDescription("Afiseaza ultimul raport de executie"))
    .addSubcommand(s => s.setName("istoric").setDescription("Afiseaza ultimul rezultat memorat"))
    .addSubcommand(s => s.setName("ajutor").setDescription("Afiseaza comenzile"));

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Channel]
});
let plan = null;
let lastPlan = null;
let expiresAt = 0;
let lastReport = null;
const pendingBuilderTasks = new Map();

function assertFounder(interaction) {
    if (!interaction.inGuild() || interaction.guildId !== GUILD_ID) {
        throw new Error("Comanda este autorizata numai pe serverul configurat.");
    }
    if (interaction.user.id !== OWNER_ID) {
        throw new Error("Acces refuzat. Numai Fondatorul poate administra ETC Architect.");
    }
}

function permissions(list, label) {
    if (list === undefined) return [];
    if (!Array.isArray(list)) throw new Error(label + " trebuie sa fie o lista.");
    return list.map(name => {
        if (typeof name !== "string" || !Object.prototype.hasOwnProperty.call(FLAGS, name)) {
            throw new Error("Permisiune Discord necunoscuta: " + String(name));
        }
        if (name === "Administrator") {
            throw new Error("Administrator nu poate fi distribuit prin configurarea automata.");
        }
        return name;
    });
}

function overwrites(list, label) {
    if (list === undefined) return [];
    if (!Array.isArray(list)) throw new Error(label + " trebuie sa fie o lista.");
    return list.map((item, index) => {
        const target = item && item.target;
        if (!target || !["role", "member"].includes(target.type) || !(target.id || target.name)) {
            throw new Error(label + "[" + index + "] are o tinta invalida.");
        }
        if (target.type === "member" && !target.id) {
            throw new Error(label + "[" + index + "]: pentru membru sau bot este obligatoriu target.id.");
        }
        const allow = permissions(item.allow, label + ".allow");
        const deny = permissions(item.deny, label + ".deny");
        if (allow.some(p => deny.includes(p))) throw new Error("O permisiune nu poate fi simultan allow si deny.");
        return { target, allow, deny };
    });
}

function validate(input) {
    if (!input || Array.isArray(input) || input.version !== 1) {
        throw new Error("JSON invalid. Campul version trebuie sa fie 1.");
    }
    const result = {
        version: 1,
        updateExisting: input.updateExisting === true,
        roles: input.roles || [],
        categories: input.categories || [],
        channels: input.channels || []
    };
    for (const key of ["roles", "categories", "channels"]) {
        if (!Array.isArray(result[key])) throw new Error(key + " trebuie sa fie o lista.");
    }
    if (result.roles.length + result.categories.length + result.channels.length > 150) {
        throw new Error("Maximum 150 elemente intr-un plan.");
    }
    for (const [i, role] of result.roles.entries()) {
        if (!role.name || typeof role.name !== "string" || role.name.length > 100) throw new Error("Nume invalid la roles[" + i + "].");
        permissions(role.permissions, "roles[" + i + "].permissions");
        if (role.color && !/^#[0-9a-fA-F]{6}$/.test(role.color)) throw new Error("Culoare invalida la rolul " + role.name + ".");
    }
    for (const [i, category] of result.categories.entries()) {
        if (!category.name || typeof category.name !== "string") throw new Error("Nume invalid la categories[" + i + "].");
        category.overwrites = overwrites(category.overwrites, "categories[" + i + "].overwrites");
    }
    for (const [i, channel] of result.channels.entries()) {
        if (!channel.name || typeof channel.name !== "string") throw new Error("Nume invalid la channels[" + i + "].");
        channel.type = channel.type || "text";
        if (!CHANNEL_TYPES[channel.type]) throw new Error("Tip invalid pentru canalul " + channel.name + ".");
        channel.overwrites = overwrites(channel.overwrites, "channels[" + i + "].overwrites");
    }
    return result;
}

function colorValue(color) {
    return color ? parseInt(color.slice(1), 16) : undefined;
}

function findRole(guild, target) {
    if (target.id) return guild.roles.cache.get(target.id);
    if (target.name === "@everyone") return guild.roles.everyone;
    return guild.roles.cache.find(role => role.name === target.name);
}

async function applyOverwrites(channel, guild, list, reason) {
    for (const item of list || []) {
        let targetId;
        if (item.target.type === "member") {
            targetId = item.target.id;
        } else {
            const role = findRole(guild, item.target);
            if (!role) throw new Error("Nu gasesc rolul pentru overwrite: " + (item.target.name || item.target.id));
            targetId = role.id;
        }
        const values = {};
        for (const name of item.allow) values[name] = true;
        for (const name of item.deny) values[name] = false;
        await channel.permissionOverwrites.edit(targetId, values, { reason });
    }
}

async function executePlan(guild, data, actorId) {
    await guild.roles.fetch();
    await guild.channels.fetch();
    const reason = "ETC Architect — aprobat de Fondator " + actorId;
    const report = {
        createdRoles: [], updatedRoles: [], keptRoles: [],
        createdCategories: [], updatedCategories: [], keptCategories: [],
        createdChannels: [], updatedChannels: [], keptChannels: [], warnings: []
    };
    const botMember = await guild.members.fetchMe();
    const maxPosition = botMember.roles.highest.position - 1;
    const categoryMap = new Map();

    for (const item of data.roles) {
        let role = guild.roles.cache.find(r => r.name === item.name);
        const options = {
            name: item.name,
            permissions: new PermissionsBitField(permissions(item.permissions, item.name)),
            hoist: item.hoist === true,
            mentionable: item.mentionable === true
        };
        if (item.color) options.color = colorValue(item.color);

        const isNewRole = !role;
        if (isNewRole) {
            role = await guild.roles.create({ ...options, reason });
            report.createdRoles.push(item.name);
        } else if (data.updateExisting) {
            await role.edit(options, reason);
            report.updatedRoles.push(item.name);
        } else {
            report.keptRoles.push(item.name);
        }

        // Nu muta roluri existente daca planul nu autorizeaza explicit actualizarea lor.
        if (Number.isInteger(item.position) && (isNewRole || data.updateExisting)) {
            const safe = Math.max(1, Math.min(item.position, maxPosition));
            if (safe !== item.position) report.warnings.push("Pozitia rolului " + item.name + " a fost limitata sub rolul botului.");
            try { await role.setPosition(safe, { reason }); }
            catch (error) { report.warnings.push("Pozitia rolului " + item.name + " nu a putut fi setata: " + error.message); }
        }
    }

    for (const item of data.categories) {
        let category = guild.channels.cache.find(c => c.type === ChannelType.GuildCategory && c.name === item.name);
        if (!category) {
            category = await guild.channels.create({ name: item.name, type: ChannelType.GuildCategory, reason });
            report.createdCategories.push(item.name);
        } else if (data.updateExisting) {
            report.updatedCategories.push(item.name);
        } else {
            report.keptCategories.push(item.name);
        }
        categoryMap.set(item.name, category);
        if (data.updateExisting || report.createdCategories.includes(item.name)) {
            await applyOverwrites(category, guild, item.overwrites, reason);
        }
    }

    for (const item of data.channels) {
        let channel = guild.channels.cache.find(c => c.name === item.name && c.type === CHANNEL_TYPES[item.type]);
        let parent = null;
        if (item.category) {
            parent = categoryMap.get(item.category) || guild.channels.cache.get(item.category);
            if (!parent || parent.type !== ChannelType.GuildCategory) {
                throw new Error("Categoria nu exista pentru canalul " + item.name + ": " + item.category);
            }
        }

        const options = { name: item.name, type: CHANNEL_TYPES[item.type], parent: parent ? parent.id : undefined, reason };
        if (item.topic !== undefined && item.type === "text") options.topic = item.topic;
        if (item.nsfw !== undefined && item.type === "text") options.nsfw = item.nsfw === true;
        if (Number.isInteger(item.slowmode) && item.type === "text") options.rateLimitPerUser = Math.max(0, Math.min(21600, item.slowmode));

        if (!channel) {
            channel = await guild.channels.create(options);
            report.createdChannels.push(item.name);
        } else if (data.updateExisting) {
            await channel.edit(options);
            report.updatedChannels.push(item.name);
        } else {
            report.keptChannels.push(item.name);
        }
        if (data.updateExisting || report.createdChannels.includes(item.name)) {
            await applyOverwrites(channel, guild, item.overwrites, reason);
        }
    }
    return report;
}

function list(title, values) {
    return values.length
        ? "**" + title + " (" + values.length + "):** " +
          values.map(v => String.fromCharCode(96) + v + String.fromCharCode(96)).join(", ") + "\n"
        : "";
}

function reportText(r) {
    return [
        list("Roluri create", r.createdRoles), list("Roluri actualizate", r.updatedRoles), list("Roluri pastrate", r.keptRoles),
        list("Categorii create", r.createdCategories), list("Categorii actualizate", r.updatedCategories), list("Categorii pastrate", r.keptCategories),
        list("Canale create", r.createdChannels), list("Canale actualizate", r.updatedChannels), list("Canale pastrate", r.keptChannels),
        list("Atentionari", r.warnings)
    ].filter(Boolean).join("\n") || "Nu au fost necesare modificari.";
}

function summary(data) {
    return "**Roluri:** " + data.roles.length +
        "\n**Categorii:** " + data.categories.length +
        "\n**Canale:** " + data.channels.length +
        "\n**Actualizeaza elementele existente:** " + (data.updateExisting ? "DA" : "NU") +
        (data.roles.length ? "\n\n**Roluri:** " + data.roles.map(x => x.name).join(", ") : "") +
        (data.categories.length ? "\n**Categorii:** " + data.categories.map(x => x.name).join(", ") : "") +
        (data.channels.length ? "\n**Canale:** " + data.channels.map(x => x.name).join(", ") : "");
}

async function audit(guild, data) {
    await guild.roles.fetch();
    await guild.channels.fetch();
    return {
        roles: data.roles.filter(x => !guild.roles.cache.some(r => r.name === x.name)).map(x => x.name),
        categories: data.categories.filter(x => !guild.channels.cache.some(c => c.type === ChannelType.GuildCategory && c.name === x.name)).map(x => x.name),
        channels: data.channels.filter(x => !guild.channels.cache.some(c => c.name === x.name && c.type === CHANNEL_TYPES[x.type])).map(x => x.name)
    };
}

const AI_SAFE_PERMISSIONS = new Set([
    "ViewChannel", "SendMessages", "ReadMessageHistory", "EmbedLinks",
    "AttachFiles", "UseApplicationCommands", "Connect", "Speak", "Stream",
    "SendMessagesInThreads", "CreatePublicThreads", "CreatePrivateThreads",
    "UseExternalEmojis", "AddReactions"
]);

function validateGeneratedPlan(input) {
    const data = validate(input);
    if (input.updateExisting === true) {
        throw new Error("Build-ul AI nu poate actualiza automat elemente existente.");
    }
    if (data.roles.length + data.categories.length + data.channels.length > 50) {
        throw new Error("Build-ul AI este prea mare. Limita este 50 de elemente per executie.");
    }
    for (const role of data.roles) {
        for (const permission of role.permissions || []) {
            if (!AI_SAFE_PERMISSIONS.has(permission)) {
                throw new Error("Build AI blocat: permisiune de rol nepermisa: " + permission);
            }
        }
    }
    for (const item of [...data.categories, ...data.channels]) {
        for (const overwrite of item.overwrites || []) {
            if (overwrite.target.type !== "role") {
                throw new Error("Build AI blocat: overwrite-urile pentru membri individuali nu sunt permise.");
            }
            for (const permission of [...overwrite.allow, ...overwrite.deny]) {
                if (!AI_SAFE_PERMISSIONS.has(permission)) {
                    throw new Error("Build AI blocat: overwrite cu permisiune nepermisa: " + permission);
                }
            }
        }
    }
    data.updateExisting = false;
    return data;
}

async function publishArchitectEvent(type, payload) {
    const channel = await client.channels.fetch(ETC_BUS_CHANNEL_ID).catch(() => null);
    if (!channel || !channel.isTextBased() || !channel.isSendable()) {
        console.warn("[ETC BUS] Canalul comun nu este accesibil pentru Architect.");
        return false;
    }
    const event = {
        version: 1,
        id: randomUUID(),
        at: new Date().toISOString(),
        from: "architect",
        to: "etc-craiova",
        type,
        correlationId: null,
        payload
    };
    await channel.send({
        content: "ETC_BUS_V1 " + JSON.stringify(event),
        allowedMentions: { parse: [] }
    });
    return true;
}

async function sendBuilderTaskAndWait(task, requestedBy, timeoutMs = 90000) {
    const channel = await client.channels.fetch(ETC_BUS_CHANNEL_ID).catch(() => null);
    if (!channel || !channel.isTextBased() || !channel.isSendable()) {
        throw new Error("Canalul comun ETC nu este accesibil pentru a trimite cerinta catre Builder.");
    }
    const eventId = randomUUID();
    const event = {
        version: 1,
        id: eventId,
        at: new Date().toISOString(),
        from: "architect",
        to: "builder",
        type: "task",
        correlationId: null,
        payload: { task, requestedBy }
    };
    const resultPromise = new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            pendingBuilderTasks.delete(eventId);
            reject(new Error("ETC Builder nu a raspuns in 90 de secunde. Verifica daca botul este online si are Message Content Intent activ."));
        }, timeoutMs);
        pendingBuilderTasks.set(eventId, {
            timer,
            resolve: payload => {
                clearTimeout(timer);
                pendingBuilderTasks.delete(eventId);
                resolve(payload);
            }
        });
    });
    try {
        await channel.send({
            content: "ETC_BUS_V1 " + JSON.stringify(event),
            allowedMentions: { parse: [] }
        });
    } catch (error) {
        const pending = pendingBuilderTasks.get(eventId);
        if (pending) {
            clearTimeout(pending.timer);
            pendingBuilderTasks.delete(eventId);
        }
        throw new Error("Nu am putut transmite cerinta catre Builder: " + error.message);
    }
    return resultPromise;
}

async function interactionHandler(interaction) {
    if (!interaction.isChatInputCommand() || interaction.commandName !== "architect") return;

    try {
        assertFounder(interaction);
        const sub = interaction.options.getSubcommand();
        const guild = await client.guilds.fetch(GUILD_ID);

        if (sub === "construieste") {
            await interaction.deferReply({ ephemeral: true });
            const task = interaction.options.getString("cerinta", true).trim();
            const builderResult = await sendBuilderTaskAndWait(task, interaction.user.id);
            if (builderResult.status !== "analysis_ready" || !builderResult.analysis) {
                throw new Error("ETC Builder nu a furnizat o analiza AI utilizabila: " + (builderResult.message || builderResult.status || "raspuns invalid") + ". Configureaza GROQ_API_KEY in serviciul Builder si verifica intentul Message Content.");
            }
            const generated = await generatePlanWithAI(task, builderResult.analysis);
            const safePlan = validateGeneratedPlan(generated);
            const result = await executePlan(guild, safePlan, interaction.user.id);
            lastPlan = safePlan;
            lastReport = result;
            const report = reportText(result);
            await publishArchitectEvent("build_report", {
                task: task.slice(0, 180),
                summary: report.slice(0, 1100),
                createdRoles: result.createdRoles.length,
                createdCategories: result.createdCategories.length,
                createdChannels: result.createdChannels.length,
                warnings: result.warnings.length
            });
            await interaction.editReply("**Build AI executat de Architect.**\n" + summary(safePlan).slice(0, 450) + "\n\n" + report.slice(0, 1100) + "\n\nBuild-ul AI creeaza doar elemente noi si foloseste permisiuni din lista sigura; elementele existente nu sunt modificate.");
            return;
        }

        if (sub === "inspectie") {
            await guild.roles.fetch();
            await guild.channels.fetch();
            const me = await guild.members.fetchMe();
            const categories = guild.channels.cache.filter(channel => channel.type === ChannelType.GuildCategory).size;
            const textChannels = guild.channels.cache.filter(channel => channel.type === ChannelType.GuildText).size;
            const voiceChannels = guild.channels.cache.filter(channel => channel.type === ChannelType.GuildVoice).size;
            await interaction.reply({
                content: [
                    "**ETC Architect — inspectie server**",
                    "Server: " + guild.name,
                    "Roluri: " + guild.roles.cache.size,
                    "Categorii: " + categories,
                    "Canale text: " + textChannels,
                    "Canale vocale: " + voiceChannels,
                    "ManageRoles: " + (me.permissions.has(FLAGS.ManageRoles) ? "DA" : "NU"),
                    "ManageChannels: " + (me.permissions.has(FLAGS.ManageChannels) ? "DA" : "NU"),
                    "ViewAuditLog: " + (me.permissions.has(FLAGS.ViewAuditLog) ? "DA" : "NU"),
                    "Administrator: " + (me.permissions.has(FLAGS.Administrator) ? "DA — nu este recomandat" : "NU"),
                    "Inspectie numai in citire; nu s-au modificat elemente."
                ].join("\n"),
                ephemeral: true
            });
            return;
        }

        if (sub === "roluri") {
            await guild.roles.fetch();
            const roles = [...guild.roles.cache.values()]
                .sort((a, b) => b.position - a.position)
                .slice(0, 30)
                .map(role => "• " + role.name + " — ID: " + role.id + " — pozitie: " + role.position);
            await interaction.reply({
                content: "**Roluri ETC** (" + guild.roles.cache.size + " total)\n" + roles.join("\n"),
                ephemeral: true
            });
            return;
        }

        if (sub === "canale") {
            await guild.channels.fetch();
            const channels = [...guild.channels.cache.values()]
                .filter(channel => channel.type !== ChannelType.GuildCategory)
                .sort((a, b) => (a.parent?.position || 0) - (b.parent?.position || 0))
                .slice(0, 35)
                .map(channel => "• " + (channel.parent ? channel.parent.name + " / " : "") + "#" + channel.name + " — " + channel.id);
            await interaction.reply({
                content: "**Canale ETC** (" + guild.channels.cache.size + " elemente totale)\n" + channels.join("\n"),
                ephemeral: true
            });
            return;
        }

        if (sub === "permisiuni") {
            const me = await guild.members.fetchMe();
            const checks = ["ViewChannel", "SendMessages", "ReadMessageHistory", "EmbedLinks", "AttachFiles", "ManageRoles", "ManageChannels", "ViewAuditLog", "Administrator"];
            await interaction.reply({
                content: "**Permisiuni efective ETC Architect**\n" + checks.map(name =>
                    "• " + name + ": " + (me.permissions.has(FLAGS[name]) ? "DA" : "NU")
                ).join("\n"),
                ephemeral: true
            });
            return;
        }

        if (sub === "plan") {
            if (!plan) throw new Error("Nu exista un plan importat in asteptare.");
            if (Date.now() > expiresAt) throw new Error("Planul importat a expirat. Importa din nou.");
            await interaction.reply({ content: "**Plan curent**\n" + summary(plan), ephemeral: true });
            return;
        }

        if (sub === "raport" || sub === "istoric") {
            if (!lastReport) throw new Error("Nu exista inca un raport de executie in memoria procesului.");
            await interaction.reply({
                content: "**Ultimul raport Architect**\n" + reportText(lastReport).slice(0, 1700),
                ephemeral: true
            });
            return;
        }

        if (sub === "builder") {
            const task = interaction.options.getString("cerinta", true).trim();
            const channel = await client.channels.fetch(ETC_BUS_CHANNEL_ID).catch(() => null);
            if (!channel || !channel.isTextBased() || !channel.isSendable()) {
                throw new Error("Canalul comun ETC nu este accesibil pentru Architect: " + ETC_BUS_CHANNEL_ID);
            }
            const event = {
                version: 1,
                id: randomUUID(),
                at: new Date().toISOString(),
                from: "architect",
                to: "builder",
                type: "task",
                correlationId: null,
                payload: { task, requestedBy: interaction.user.id }
            };
            await channel.send({
                content: "ETC_BUS_V1 " + JSON.stringify(event),
                allowedMentions: { parse: [] }
            });
            await interaction.reply({
                content: "Cerinta a fost transmisa catre ETC Builder in canalul comun. Builder va analiza si va publica raspunsul acolo; Architect ramane responsabil de orice executie Discord.",
                ephemeral: true
            });
            return;
        }

        if (sub === "status") {
            await interaction.reply({
                content: "ETC Architect ONLINE. Server: " + guild.name + ". Acces: numai Fondator. Build AI aditiv la comanda Fondatorului; planurile JSON manuale necesita confirmare.",
                ephemeral: true
            });
            return;
        }

        if (sub === "ajutor") {
            await interaction.reply({
                content: [
                    "**ETC Architect**",
                    "/architect importa — incarca JSON.",
                    "/architect previzualizeaza — verifica planul.",
                    "/architect aplica — executa dupa confirmare.",
                    "/architect audit — verifica elementele.",
                    "/architect builder cerinta: — trimite o cerinta catre ETC Builder.",
                    "/architect construieste cerinta: — genereaza si aplica un build AI sigur.",
                    "/architect inspectie — inspecteaza structura serverului.",
                    "/architect roluri / canale / permisiuni — rapoarte de administrare.",
                    "/architect plan / raport / istoric — consulta planurile si rezultatele.",
                    "/architect status — verifica botul.",
                    "Builder analizeaza; Architect coordoneaza si executa configurarea Discord.",
                    "Nu sterge roluri/canale/categorii. Administrator este interzis. Acces numai Fondator."
                ].join("\n"),
                ephemeral: true
            });
            return;
        }

        if (sub === "importa") {
            await interaction.deferReply({ ephemeral: true });
            const attachment = interaction.options.getAttachment("fisier", true);
            if (attachment.size > MAX_BYTES) throw new Error("Fisier prea mare. Limita: " + MAX_BYTES + " bytes.");
            const response = await fetch(attachment.url);
            if (!response.ok) throw new Error("Fisierul atasat nu a putut fi descarcat.");
            const raw = await response.text();
            let parsed;
            try { parsed = JSON.parse(raw); }
            catch { throw new Error("Fisierul nu contine JSON valid."); }

            plan = validate(parsed);
            expiresAt = Date.now() + APPROVAL_MS;
            lastReport = null;
            await interaction.editReply("Plan importat si validat.\n" + summary(plan) + "\n\nUrmatorul pas: /architect previzualizeaza.");
            return;
        }

        if (sub === "previzualizeaza") {
            if (!plan) throw new Error("Nu exista plan importat.");
            if (Date.now() > expiresAt) throw new Error("Plan expirat. Importa din nou fisierul.");
            await interaction.reply({
                content: "**PREVIZUALIZARE — nu s-a modificat serverul**\n" + summary(plan) +
                    "\n\nPentru executie: /architect aplica cu APROBA CONFIGURAREA.",
                ephemeral: true
            });
            return;
        }

        if (sub === "aplica") {
            if (interaction.options.getString("confirmare", true) !== "APROBA CONFIGURAREA") {
                throw new Error("Confirmare incorecta. Scrie exact APROBA CONFIGURAREA.");
            }
            if (!plan) throw new Error("Nu exista plan importat.");
            if (Date.now() > expiresAt) throw new Error("Aprobarea a expirat. Importa din nou si previzualizeaza.");
            await interaction.deferReply({ ephemeral: true });

            const approvedPlan = plan;
            plan = null;
            expiresAt = 0;
            lastPlan = approvedPlan;
            lastReport = await executePlan(guild, approvedPlan, interaction.user.id);

            await interaction.editReply("Executia s-a incheiat.\n\n" + reportText(lastReport) + "\nFoloseste /architect audit pentru verificare.");
            return;
        }

        if (sub === "audit") {
            const auditPlan = plan || lastPlan;
            if (!auditPlan) throw new Error("Importa mai intai planul JSON.");
            await interaction.deferReply({ ephemeral: true });
            const result = await audit(guild, auditPlan);
            const missing = result.roles.length + result.categories.length + result.channels.length;
            await interaction.editReply(missing === 0
                ? "Audit de prezenta: toate rolurile, categoriile si canalele din plan exista."
                : "**Elemente lipsa: " + missing + "**\n" +
                    list("Roluri", result.roles) + list("Categorii", result.categories) + list("Canale", result.channels));
        }
    } catch (error) {
        const message = "ETC Architect: " + (error.message || "Eroare necunoscuta.");
        if (interaction.deferred || interaction.replied) {
            await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
        } else {
            await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
        }
    }
}

client.on(Events.InteractionCreate, interactionHandler);

// Asistent conversațional: răspunde la fiecare mesaj din canalele pe care le poate vedea.
const conversationCooldown = new Map();
const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

async function generatePlanWithAI(task, builderAnalysis = "") {
    if (!GROQ_API_KEY) throw new Error("Lipseste GROQ_API_KEY. AI Architect nu poate genera planul.");
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": "Bearer " + GROQ_API_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: GROQ_MODEL,
            temperature: 0.1,
            max_tokens: 1800,
            messages: [
                {
                    role: "system",
                    content: "Generezi exclusiv un plan JSON valid pentru ETC Architect. Schema obligatorie: {version:1,updateExisting:false,roles:[],categories:[],channels:[]}. Nu include Markdown sau explicatii in afara JSON. Creeaza doar elemente noi; nu sterge si nu actualiza elemente existente. Maximum 50 de elemente. Permisiuni permise: ViewChannel, SendMessages, ReadMessageHistory, EmbedLinks, AttachFiles, UseApplicationCommands, Connect, Speak, Stream, SendMessagesInThreads, CreatePublicThreads, CreatePrivateThreads, UseExternalEmojis, AddReactions. Overwrite targets numai {type:'role',name:'...'} sau @everyone. Nu acorda Administrator, ManageRoles, ManageChannels, ManageGuild, ManageWebhooks, KickMembers sau BanMembers. Foloseste denumiri si instructiuni in romana."
                },
                { role: "user", content: "Cerinta Fondatorului:\n" + String(task).slice(0, 1200) + "\n\nAnaliza tehnica ETC Builder:\n" + String(builderAnalysis).slice(0, 1300) }
            ]
        })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error?.message || "Groq a raspuns cu HTTP " + response.status);
    const raw = data.choices?.[0]?.message?.content || "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("AI Architect nu a returnat un obiect JSON valid.");
    try { return JSON.parse(match[0]); }
    catch { throw new Error("Planul JSON generat de AI nu poate fi citit."); }
}

async function reviewBuilderAnalysis(event) {
    if (!GROQ_API_KEY) {
        return { status: "ai_unavailable", review: "Architect nu are GROQ_API_KEY disponibil pentru revizuirea analizei Builder." };
    }
    const analysis = String(event.payload?.analysis || event.payload?.message || "").slice(0, 1300);
    const task = String(event.payload?.task || "").slice(0, 500);
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": "Bearer " + GROQ_API_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: GROQ_MODEL,
            temperature: 0.2,
            max_tokens: 500,
            messages: [
                {
                    role: "system",
                    content: "Esti ETC Architect, coordonatorul tehnic. Revizuieste analiza trimisa de ETC Builder. Identifica daca planul este coerent, ce lipseste, riscurile si urmatorul pas sigur. Nu pretinde ca ai executat actiuni. Raspunde in romana, concis."
                },
                { role: "user", content: "Cerinta initiala: " + task + "\n\nAnaliza Builder:\n" + analysis }
            ]
        })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        return { status: "review_failed", review: data?.error?.message || "Revizuirea AI a esuat cu HTTP " + response.status };
    }
    return {
        status: "review_ready",
        review: String(data.choices?.[0]?.message?.content || "Architect nu a returnat o revizuire.").slice(0, 1100)
    };
}

async function generateArchitectReply(message) {
    if (!GROQ_API_KEY) {
        return "Am primit mesajul. Asistentul AI nu este configurat încă: lipsește variabila GROQ_API_KEY în mediul ETC Architect.";
    }

    const history = [];
    if (message.inGuild() && message.channel.messages?.fetch) {
        const recent = await message.channel.messages.fetch({ limit: 8 }).catch(() => null);
        if (recent) {
            for (const item of [...recent.values()].reverse()) {
                if (item.id === message.id || !item.content || item.author.bot) continue;
                history.push({ role: "user", content: item.content.slice(0, 1200) });
            }
        }
    }

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": "Bearer " + GROQ_API_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: GROQ_MODEL,
            temperature: 0.4,
            max_tokens: 700,
            messages: [
                {
                    role: "system",
                    content: "Ești ETC Architect, asistentul tehnic al comunității Evermore Tattoo Craiova. Răspunde în limba română, clar, util și politicos. Ajută cu întrebări, explicații și organizarea serverului. Nu pretinde că ai executat acțiuni pe Discord dacă nu ai confirmare tehnică. Nu dezvălui tokenuri, chei, date private sau conversații din alte canale. Nu executa modificări administrative doar pe baza unui mesaj: explică pașii și cere aprobarea explicită a Fondatorului. Pentru operațiunile administrative disponibile folosește comenzile /architect. Nu inventa capabilități."
                },
                ...history.slice(-6),
                { role: "user", content: message.content.slice(0, 2000) }
            ]
        })
    });

    if (!response.ok) {
        const detail = await response.text().catch(() => "");
        console.error("[AI] Groq a raspuns cu eroare:", response.status, detail.slice(0, 500));
        return "Am întâmpinat o problemă la serviciul AI. Te rog să încerci din nou puțin mai târziu.";
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim()
        || "Nu am reușit să formulez un răspuns. Încearcă din nou.";
}

client.on(Events.MessageCreate, async message => {
    try {
        if (message.webhookId || !message.content?.trim()) return;

        if (message.author.bot) {
            if (!message.inGuild() || message.channelId !== ETC_BUS_CHANNEL_ID) return;
            if (message.author.id === client.user.id) return;
            if (BUILDER_BOT_ID && message.author.id !== BUILDER_BOT_ID) return;
            if (!message.content.startsWith("ETC_BUS_V1 ")) return;
            let event;
            try { event = JSON.parse(message.content.slice("ETC_BUS_V1 ".length)); }
            catch { return; }
            if (!event || event.version !== 1 || event.from !== "builder" || event.to !== "architect") return;
            if (!["task_received", "task_analysis", "task_error"].includes(event.type)) return;
            console.log("[ETC BUS] Raspuns Builder primit:", event.type, event.correlationId || event.id);
            if (event.type === "task_analysis" || event.type === "task_error") {
                const pending = pendingBuilderTasks.get(event.correlationId);
                if (pending) pending.resolve(event.payload || { status: "error", message: "Raspuns Builder gol." });
            }
            if (event.type === "task_analysis") {
                const review = event.payload?.status === "analysis_ready"
                    ? await reviewBuilderAnalysis(event)
                    : {
                        status: event.payload?.status || "analysis_unavailable",
                        review: event.payload?.message || "Builder a raspuns fara o analiza AI completa."
                    };
                await publishArchitectEvent("builder_review", {
                    taskCorrelationId: event.correlationId || event.id,
                    status: review.status,
                    review: review.review
                });
            }
            return;
        }

        const cooldownKey = message.channel.id + ":" + message.author.id;
        const now = Date.now();
        if (now - (conversationCooldown.get(cooldownKey) || 0) < 3000) return;
        conversationCooldown.set(cooldownKey, now);

        const reply = await generateArchitectReply(message);
        const safeReply = reply.length > 1900 ? reply.slice(0, 1890) + "…" : reply;
        await message.reply({ content: safeReply, allowedMentions: { repliedUser: false } });
    } catch (error) {
        console.error("[MESAJ] Nu am putut procesa mesajul:", error);
    }
});

client.once(Events.ClientReady, async ready => {
    try {
        const rest = new REST({ version: "10" }).setToken(TOKEN);
        await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
            body: [command.toJSON()]
        });
        const guild = await ready.guilds.fetch(GUILD_ID);
        console.log("ETC ARCHITECT ONLINE: " + ready.user.tag + " | " + guild.name);
        console.log("Comenzi slash inregistrate. Numai Fondatorul poate aproba executia.");
    } catch (error) {
        console.error("Initializare esuata:", error);
        process.exitCode = 1;
    }
});

client.on(Events.Error, error => console.error("Discord error:", error));

client.login(TOKEN).catch(error => {
    console.error("Autentificare esuata:", error);
    process.exit(1);
});
