# ETC WhatsApp — pornire Discord în găzduirea comună

ETC WhatsApp rulează ca proces copil separat în serviciul existent ETC Craiova. Nu este necesar un serviciu FadeHost nou.

## Variabila privată necesară în FadeHost

Adaugă în Environment Variables:

- `ETC_WHATSAPP_DISCORD_TOKEN` — tokenul botului Discord ETC WhatsApp (ID aplicație: `1585491277393301516`).

Opțional, valorile implicite sunt deja configurate în cod:

- `ETC_WHATSAPP_DISCORD_CLIENT_ID=1585491277393301516`
- `ETC_WHATSAPP_DISCORD_GUILD_ID=1583092125204218040`

Nu folosi `DISCORD_TOKEN` al ETC Craiova și nu publica tokenul în GitHub, chat sau loguri. Introdu tokenul numai în câmpul privat FadeHost.

## Pornire

După salvarea variabilei, repornește serviciul existent **ETC Craiova**. Nu crea un al doilea serviciu și nu schimba permisiunile Discord.

La pornire, logurile așteptate sunt:

- `[GAZDUIRE COMUNĂ] Pornesc ETC WhatsApp ca proces Discord separat.`
- `ETC WHATSAPP DISCORD ONLINE: ETC WhatsApp#9532`
- `Server verificat: Evermore Tattoo Craiova (1583092125204218040)`
- `Comenzi înregistrate: DA`

Dacă tokenul lipsește, serviciul principal va continua să ruleze, iar logul va indica lipsa variabilei. Dacă identitatea nu corespunde aplicației ETC WhatsApp, procesul copil se oprește fără să afecteze ETC Craiova, Architect sau Guardian.

## Verificare în Discord

1. Rulează `/whatsapp-status`.
2. Rulează `/whatsapp-ajutor`.
3. Rulează ETC Test `/test-boti`. ETC WhatsApp trebuie să răspundă cu embedul `ETC_HEALTH_V1`.

Aplicația cere intențiile Discord Guilds, Guild Messages și Message Content. Pentru heartbeat, Message Content trebuie să fie activată în Developer Portal pentru aplicația ETC WhatsApp.

## Limită

Această etapă pornește și verifică numai identitatea Discord. Meta WhatsApp rămâne dezactivat; nu se activează Cloud API, webhook sau mesagerie WhatsApp până la configurarea separată după deblocarea contului Meta.
