require('dotenv').config();

const { Client: DiscordClient, GatewayIntentBits, AttachmentBuilder } = require('discord.js');
const { Client: WAClient, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

// ================= CONFIGURACIÓN =================
const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const DISCORD_CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;
// Aún no tenemos el de WhatsApp, déjalo así por ahora:
const WHATSAPP_GROUP_ID = process.env.WHATSAPP_GROUP_ID;

if (!DISCORD_TOKEN || !DISCORD_CHANNEL_ID || !WHATSAPP_GROUP_ID) {
    throw new Error('Faltan variables de entorno: DISCORD_TOKEN, DISCORD_CHANNEL_ID, WHATSAPP_GROUP_ID');
}
// =================================================

// 1. Inicializar Discord
const discordClient = new DiscordClient({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// 2. Inicializar WhatsApp
const waClient = new WAClient({
    authStrategy: new LocalAuth(),
    puppeteer: { args: ['--no-sandbox'] }
});

// --- EVENTOS DE WHATSAPP ---
waClient.on('qr', (qr) => {
    console.log('📱 ESCANEA ESTE QR CON TU WHATSAPP:');
    qrcode.generate(qr, { small: true });
});

waClient.on('clientReady', () => {
    console.log('✅ ¡WhatsApp conectado exitosamente!');
});

// Usamos message_create para leer TAMBIÉN los mensajes que tú envías desde tu celular
waClient.on('message_create', async (msg) => {
    // 1. Verificar si el mensaje es del grupo correcto (ya sea enviado o recibido)
    const esDelGrupo = msg.from === WHATSAPP_GROUP_ID || msg.to === WHATSAPP_GROUP_ID;
    if (!esDelGrupo) return;

    // 2. EVITAR BUCLE INFINITO: Si el mensaje lo envió tu bot desde Discord, ignorarlo.
    // Solo ignoramos si ES nuestro mensaje Y además tiene el prefijo de Discord.
    if (msg.fromMe && msg.body.startsWith('〔DC〕')) return;

    const channel = await discordClient.channels.fetch(DISCORD_CHANNEL_ID);
    if (!channel) return;

    // Obtener el nombre de quién lo envió
    let nombre = "Desconocido";
    try {
        if (msg.fromMe) {
            nombre = "Patricio [whatsapp]";
        } else {
            const contact = await msg.getContact();
            nombre = contact.pushname || contact.number || "Desconocido";
        }
    } catch (e) {
        nombre = msg.author || msg.from || "Desconocido";
    }
    
    // Si el mensaje viene vacío (por ejemplo, es solo un sticker sin texto)
    const textoMensaje = msg.body || "*[Archivo/Sticker enviado]*";

    // 3. PROCESAR ARCHIVOS (Imágenes, stickers, audios, documentos)
    let archivosAdjuntos = [];
    if (msg.hasMedia) {
        try {
            const media = await msg.downloadMedia();
            if (media) {
                // Convertimos el archivo de WhatsApp a formato Discord
                const buffer = Buffer.from(media.data, 'base64');
                const extension = media.mimetype ? media.mimetype.split('/')[1].split(';')[0] : 'bin';
                const nombreArchivo = media.filename || `archivo.${extension}`;
                archivosAdjuntos.push(new AttachmentBuilder(buffer, { name: nombreArchivo }));
            }
        } catch (error) {
            console.error("❌ Error descargando archivo de WhatsApp:", error);
        }
    }

    // 4. Enviar a Discord (Texto + Archivos si los hay)
    channel.send({
        content: `**[${nombre}]**: ${textoMensaje}`,
        files: archivosAdjuntos
    }).catch(console.error);
});

// --- EVENTOS DE DISCORD ---
discordClient.on('ready', () => {
    console.log(`✅ ¡Bot de Discord conectado como ${discordClient.user.tag}!`);
});

discordClient.on('messageCreate', async (msg) => {
    if (msg.author.bot) return; // Evitar que el bot se responda a sí mismo
    if (msg.channelId !== DISCORD_CHANNEL_ID) return; // Solo escuchar en el canal correcto

    const nombreUsuario = msg.author.username;
    const textoMensaje = msg.content ? `〔DC〕*${nombreUsuario}*: ${msg.content}` : `〔DC〕*${nombreUsuario}* envió un archivo`;

    // 1. PROCESAR ARCHIVOS DE DISCORD A WHATSAPP
    let archivosMedia = [];
    if (msg.attachments.size > 0) {
        for (const [id, attachment] of msg.attachments) {
            try {
                // Descargar el archivo desde Discord
                const response = await fetch(attachment.url);
                const arrayBuffer = await response.arrayBuffer();
                const buffer = Buffer.from(arrayBuffer);
                const base64 = buffer.toString('base64');
                
                // Convertirlo al formato de WhatsApp
                archivosMedia.push(new MessageMedia(attachment.contentType, base64, attachment.name));
            } catch (error) {
                console.error("❌ Error descargando archivo de Discord:", error);
            }
        }
    }

    // 2. Enviar a WhatsApp
    try {
        if (archivosMedia.length > 0) {
            // Si hay archivos, enviamos el primer archivo con el texto como "comentario/caption"
            for (let i = 0; i < archivosMedia.length; i++) {
                let opciones = i === 0 ? { caption: textoMensaje } : {};
                
                // Si es un sticker webp o gif, WhatsApp permite enviarlo como sticker real
                if (archivosMedia[i].mimetype.includes('webp')) {
                    opciones.sendMediaAsSticker = true;
                }
                
                await waClient.sendMessage(WHATSAPP_GROUP_ID, archivosMedia[i], opciones);
            }
        } else {
            // Si es solo texto
            await waClient.sendMessage(WHATSAPP_GROUP_ID, textoMensaje);
        }
    } catch (error) {
        console.error("❌ Error enviando mensaje a WhatsApp:", error);
    }
});

// Arrancar los motores
discordClient.login(DISCORD_TOKEN);
waClient.initialize();