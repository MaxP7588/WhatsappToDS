# WhatsappToDS

Puente entre un grupo de WhatsApp y un canal de Discord.

## Requisitos

- Node.js 18+ (recomendado)
- Un bot de Discord con permisos en el canal
- WhatsApp en el celular para escanear el QR

## Configuracion rapida

1) Instala dependencias:

```
npm install
```

2) Crea tu archivo de entorno local:

- Copia `.env.example` como `.env`.
- Rellena los valores:

```
DISCORD_TOKEN=tu_token_de_discord
DISCORD_CHANNEL_ID=id_del_canal_de_discord
WHATSAPP_GROUP_ID=id_del_grupo_whatsapp@g.us
```

3) Ejecuta el bot:

```
node index.js
```

## Discord: activar modo desarrollador y crear el bot

1) Activa el modo desarrollador en Discord:

- Ve a Ajustes de usuario > Avanzado > Modo desarrollador.

2) Crea el bot:

- Ve a https://discord.com/developers/applications
- New Application > Bot > Add Bot
- Copia el token del bot (DISCORD_TOKEN)

3) Permisos que necesita el bot (en el canal):

- Ver canales (View Channels)
- Leer historial de mensajes (Read Message History)
- Enviar mensajes (Send Messages)
- Adjuntar archivos (Attach Files)

4) Agrega el bot al servidor:

- En la app de Discord Developer Portal, ve a OAuth2 > URL Generator
- Marca scopes: bot
- Marca permisos: los anteriores
- Abre la URL generada e invita el bot al servidor

5) Asegura que el bot tenga acceso al canal:

- En Discord, entra al canal y revisa sus permisos.
- Copia el ID del canal (DISCORD_CHANNEL_ID):
  - Click derecho al canal > Copiar ID (requiere modo desarrollador).

## WhatsApp: escanear QR y obtener el ID del grupo

1) Inicia el bot con `node index.js`.

2) En consola aparecera un QR. En tu celular:

- WhatsApp > Dispositivos vinculados > Vincular un dispositivo
- Escanea el QR.

3) Obtener el ID del grupo de WhatsApp:

Opcion A (rapida, recomendada):

- En el codigo, agrega temporalmente este bloque despues de `waClient.on('clientReady', ...)`:

```
waClient.on('clientReady', async () => {
    console.log('WhatsApp listo. Buscando grupos...');
    const chats = await waClient.getChats();
    const grupos = chats.filter(c => c.isGroup);
    grupos.forEach(g => console.log(g.name, g.id._serialized));
});
```

- Ejecuta el bot, busca el nombre de tu grupo y copia el id terminado en `@g.us`.
- Pon ese valor en `WHATSAPP_GROUP_ID`.
- Elimina el bloque temporal cuando ya tengas el id.

Opcion B (si ya conoces el id):

- El id del grupo siempre termina en `@g.us`.

## Consejos

- Si se filtra el token de Discord, revocalo y genera uno nuevo.
- No subas tu archivo `.env` al repositorio.

## Soporte rapido

- Si no llegan mensajes a Discord, revisa permisos del bot y el `DISCORD_CHANNEL_ID`.
- Si WhatsApp no conecta, vuelve a escanear el QR.
