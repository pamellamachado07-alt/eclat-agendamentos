const makeWASocket = require('@whiskeysockets/baileys').default;
const { useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');

const AUTH_FOLDER = path.join(__dirname, 'auth_whatsapp');
if (!fs.existsSync(AUTH_FOLDER)) {
  fs.mkdirSync(AUTH_FOLDER, { recursive: true });
}

let sock = null;
let qrCodeDataUrl = null;
let connectionStatus = 'DISCONNECTED'; // 'DISCONNECTED', 'SCAN_QR', 'CONNECTED'
let connectedPhone = null;

async function startWhatsAppBot() {
  try {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
    
    sock = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: 'silent' }),
      browser: ['Éclat Agendamentos', 'Chrome', '1.0.0']
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        connectionStatus = 'SCAN_QR';
        try {
          qrCodeDataUrl = await QRCode.toDataURL(qr);
        } catch (err) {
          console.error('Erro ao gerar QR Code:', err);
        }
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        console.log('WhatsApp desconectado. Reconectar?', shouldReconnect);
        connectionStatus = 'DISCONNECTED';
        qrCodeDataUrl = null;
        connectedPhone = null;

        if (shouldReconnect) {
          setTimeout(startWhatsAppBot, 3000);
        }
      } else if (connection === 'open') {
        connectionStatus = 'CONNECTED';
        qrCodeDataUrl = null;
        connectedPhone = sock.user?.id ? sock.user.id.split(':')[0] : 'Conectado';
        console.log('✨ Robô de WhatsApp Éclat CONECTADO com sucesso!', connectedPhone);
      }
    });

  } catch (err) {
    console.error('Erro ao iniciar bot do WhatsApp:', err);
  }
}

async function sendWhatsAppMessage(rawPhone, text) {
  if (connectionStatus !== 'CONNECTED' || !sock) {
    throw new Error('Robô do WhatsApp não está conectado.');
  }

  let clean = rawPhone.replace(/\D/g, '');
  if (!clean.startsWith('55') && clean.length <= 11) {
    clean = '55' + clean;
  }
  const jid = `${clean}@s.whatsapp.net`;

  return await sock.sendMessage(jid, { text });
}

function getBotStatus() {
  return {
    status: connectionStatus,
    qrCode: qrCodeDataUrl,
    phone: connectedPhone
  };
}

module.exports = {
  startWhatsAppBot,
  sendWhatsAppMessage,
  getBotStatus
};
