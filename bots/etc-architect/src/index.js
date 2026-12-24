require("dotenv").config();

const {
    Client, Events, GatewayIntentBits, REST, Routes,
    SlashCommandBuilder, ChannelType, PermissionsBitField
} = require("discord.js");

const required = ["DISCORD_TOKEN", "DISCORD_CLIENT_ID", "DISCORD_GUILD_ID", "DISCORD_OWNER_ID"];
for (const key of required) {
    if (!process.env[key]) throw new Error("Lipseste variabila obligatorie: " + key);
}

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const GUILD_ID = process.env.DISCORD_GUILD_ID;
const OWNER_ID = process.env.DISCORD_OWNER_ID;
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
    .addSubcommand(s => s.setName("ajutor").setDescription("Afiseaza comenzile"));

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
let plan = null;
let lastPlan = null;
let expiresAt = 0;
let lastReport = null;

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

    // Verificări fără modificări: evităm pornirea unei configurări care va eșua previzibil.
    const botMember = await guild.members.fetchMe();
    if (data.roles.length && !botMember.permissions.has(FLAGS.ManageRoles)) {
        throw new Error("Preverificare eșuată: botului îi lipsește permisiunea Manage Roles.");
    }
    if ((data.categories.length || data.channels.length) && !botMember.permissions.has(FLAGS.ManageChannels)) {
        throw new Error("Preverificare eșuată: botului îi lipsește permisiunea Manage Channels.");
    }

    const plannedRoleNames = new Set(data.roles.map(item => item.name));
    const plannedCategoryNames = new Set(data.categories.map(item => item.name));

    for (const item of data.roles) {
        const existing = guild.roles.cache.find(role => role.name === item.name);
        if (existing && data.updateExisting && !existing.editable) {
            throw new Error("Preverificare eșuată: rolul \"" + item.name + "\" nu poate fi administrat de bot. Verifică ierarhia rolurilor.");
        }
    }

    for (const item of data.categories) {
        const existing = guild.channels.cache.find(channel => channel.type === ChannelType.GuildCategory && channel.name === item.name);
        if (existing && data.updateExisting && !existing.manageable) {
            throw new Error("Preverificare eșuată: categoria \"" + item.name + "\" nu poate fi administrată de bot.");
        }
        for (const overwrite of item.overwrites || []) {
            if (overwrite.target.type === "role" && !findRole(guild, overwrite.target) &&
                !(overwrite.target.name && plannedRoleNames.has(overwrite.target.name))) {
                throw new Error("Preverificare eșuată: rolul din permisiunile categoriei \"" + item.name + "\" nu există și nu este creat în acest plan.");
            }
        }
    }

    for (const item of data.channels) {
        const existing = guild.channels.cache.find(channel => channel.name === item.name && channel.type === CHANNEL_TYPES[item.type]);
        if (existing && data.updateExisting && !existing.manageable) {
            throw new Error("Preverificare eșuată: canalul \"" + item.name + "\" nu poate fi administrat de bot.");
        }
        if (item.category && !plannedCategoryNames.has(item.category)) {
            const parent = guild.channels.cache.get(item.category);
            if (!parent || parent.type !== ChannelType.GuildCategory) {
                throw new Error("Preverificare eșuată: categoria \"" + item.category + "\" nu există. Folosește numele unei categorii incluse în plan sau ID-ul unei categorii existente.");
            }
        }
        for (const overwrite of item.overwrites || []) {
            if (overwrite.target.type === "role" && !findRole(guild, overwrite.target) &&
                !(overwrite.target.name && plannedRoleNames.has(overwrite.target.name))) {
                throw new Error("Preverificare eșuată: rolul din permisiunile canalului \"" + item.name + "\" nu există și nu este creat în acest plan.");
            }
        }
    }

    const reason = "ETC Architect — aprobat de Fondator " + actorId;
    const report = {
        createdRoles: [], updatedRoles: [], keptRoles: [],
        createdCategories: [], updatedCategories: [], keptCategories: [],
        createdChannels: [], updatedChannels: [], keptChannels: [], warnings: []
    };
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

async function interactionHandler(interaction) {
    if (!interaction.isChatInputCommand() || interaction.commandName !== "architect") return;

    try {
        assertFounder(interaction);
        const sub = interaction.options.getSubcommand();
        const guild = await client.guilds.fetch(GUILD_ID);

        if (sub === "status") {
            await interaction.reply({
                content: "ETC Architect ONLINE. Server: " + guild.name + ". Acces: numai Fondator. Executie doar dupa aprobare.",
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
                    "/architect status — verifica botul.",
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
