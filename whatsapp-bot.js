const baileys = require('@whiskeysockets/baileys');
const makeWASocket = baileys.default || baileys.makeWASocket;
const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = baileys;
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
let connectionStatus = 'DISCONNECTED';
let connectedPhone = null;
let lastError = null;
let isStarting = false;
let reconnectTimer = null;

async function startWhatsAppBot() {
  if (isStarting) return;
  isStarting = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  try {
    connectionStatus = 'CONNECTING';
    lastError = null;

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
    let version;
    try {
      const verInfo = await fetchLatestBaileysVersion();
      version = verInfo.version;
    } catch (e) {
      console.warn('Usando versão padrão do Baileys:', e.message);
    }

    sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: 'silent' }),
      browser: ['Eclat Agendamentos', 'Chrome', '1.0.0'],
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 60000
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        connectionStatus = 'SCAN_QR';
        lastError = null;
        try {
          qrCodeDataUrl = await QRCode.toDataURL(qr);
          console.log('📱 QR Code do WhatsApp gerado e pronto para leitura!');
        } catch (err) {
          console.error('Erro ao gerar QR Code:', err);
          lastError = err.message;
        }
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const reasonMsg = lastDisconnect?.error?.message || `code ${statusCode || 'unknown'}`;
        const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;
        console.log('WhatsApp desconectado:', reasonMsg, '| loggedOut:', isLoggedOut);

        connectionStatus = 'DISCONNECTED';
        qrCodeDataUrl = null;
        connectedPhone = null;
        lastError = reasonMsg;
        isStarting = false;

        if (isLoggedOut) {
          try {
            fs.rmSync(AUTH_FOLDER, { recursive: true, force: true });
            fs.mkdirSync(AUTH_FOLDER, { recursive: true });
          } catch (e) {}
        }

        reconnectTimer = setTimeout(() => {
          startWhatsAppBot();
        }, 4000);
      } else if (connection === 'open') {
        connectionStatus = 'CONNECTED';
        qrCodeDataUrl = null;
        lastError = null;
        isStarting = false;
        connectedPhone = sock.user?.id ? sock.user.id.split(':')[0] : 'Conectado';
        console.log('✨ Robô de WhatsApp Éclat CONECTADO com sucesso!', connectedPhone);
      }
    });

    isStarting = false;
  } catch (err) {
    console.error('Erro ao iniciar bot do WhatsApp:', err);
    connectionStatus = 'DISCONNECTED';
    lastError = err.message;
    isStarting = false;
    reconnectTimer = setTimeout(() => {
      startWhatsAppBot();
    }, 5000);
  }
}

async function sendWhatsAppMessage(rawPhone, text) {
  if (connectionStatus !== 'CONNECTED' || !sock) {
    throw new Error('Robô do WhatsApp não está conectado.');
  }

  let clean = String(rawPhone || '').replace(/\D/g, '');
  if (!clean.startsWith('55') && clean.length <= 11) {
    clean = '55' + clean;
  }
  const jid = `${clean}@s.whatsapp.net`;

  return await sock.sendMessage(jid, { text });
}

function getBotStatus() {
  if (connectionStatus === 'DISCONNECTED' && !isStarting && !reconnectTimer) {
    startWhatsAppBot();
  }
  return {
    status: connectionStatus,
    qrCode: qrCodeDataUrl,
    phone: connectedPhone,
    error: lastError
  };
}

module.exports = {
  startWhatsAppBot,
  sendWhatsAppMessage,
  getBotStatus
};
