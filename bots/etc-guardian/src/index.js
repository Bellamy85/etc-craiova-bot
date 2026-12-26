const TOKEN_RAW =
    process.env.GUARDIAN_DISCORD_TOKEN ||
    process.env.DISCORD_TOKEN;

const TOKEN = String(TOKEN_RAW || "")
    .trim()
    .replace(/^["']|["']$/g, "");

const CLIENT_ID =
    process.env.GUARDIAN_DISCORD_CLIENT_ID ||
    process.env.DISCORD_CLIENT_ID ||
    "1584738011826880645";

const GUILD_ID =
    process.env.GUARDIAN_DISCORD_GUILD_ID ||
    process.env.DISCORD_GUILD_ID ||
    "1583092125204218040";

const OWNER_ID =
    process.env.GUARDIAN_DISCORD_OWNER_ID ||
    process.env.DISCORD_OWNER_ID ||
    "1433505168712012017";

const NOTIFICATION_CHANNEL_ID =
    process.env.GUARDIAN_NOTIFICATION_CHANNEL_ID ||
    "1586106458725027991";

const SCAN_INTERVAL_HOURS = Number(
    process.env.GUARDIAN_SCAN_INTERVAL_HOURS || 3
);

const FLAGS = PermissionsBitField.Flags;
const DATA_DIR = path.join(__dirname, "..", "data");
const STATE_FILE = path.join(DATA_DIR, "guardian-state.json");

if (!TOKEN) {
    throw new Error(
        "Lipseste GUARDIAN_DISCORD_TOKEN. Configureaza tokenul propriu ETC Guardian."
    );
}

if (!CLIENT_ID || !GUILD_ID || !OWNER_ID) {
    throw new Error("Configuratia Discord ETC Guardian este incompleta.");
}

if (!Number.isFinite(SCAN_INTERVAL_HOURS) || SCAN_INTERVAL_HOURS < 1) {
    throw new Error("GUARDIAN_SCAN_INTERVAL_HOURS trebuie sa fie cel putin 1.");
}

console.log("[GUARDIAN] Configuratie autentificare verificata.");
console.log("[GUARDIAN] Token Guardian disponibil: DA");
console.log("[GUARDIAN] Lungime token: " + TOKEN.length);
console.log("[GUARDIAN] Aplicatie: " + CLIENT_ID);
console.log("[GUARDIAN] Server: " + GUILD_ID);
