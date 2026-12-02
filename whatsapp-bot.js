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

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://wkstcguwscgapnvrhbmr.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indrc3RjZ3V3c2NnYXBudnJoYm1yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMTYzMjcsImV4cCI6MjExMTY5MjMyN30.xP0hTAETJZwcI8oXCmvitvIUPg3VNeVSAg05TbLE_cc';
const AUTH_ROW_ID = 'system-wa-auth';

let sock = null;
let qrCodeDataUrl = null;
let connectionStatus = 'DISCONNECTED';
let connectedPhone = null;
let lastError = null;
let isStarting = false;
let reconnectTimer = null;
let saveCloudTimer = null;

async function restoreAuthFromSupabase() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/eclat_companies?id=eq.${AUTH_ROW_ID}&select=data`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
    });
    if (!res.ok) return false;
    const rows = await res.json();
    const files = rows && rows[0] && rows[0].data && rows[0].data.files;
    if (!files || typeof files !== 'object' || Object.keys(files).length === 0) return false;

    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    let count = 0;
    for (const [filename, content] of Object.entries(files)) {
      if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) continue;
      fs.writeFileSync(path.join(AUTH_FOLDER, filename), String(content), 'utf8');
      count++;
    }
    console.log(`☁️ Sessão WhatsApp restaurada do Supabase (${count} arquivos)!`);
    return count > 0;
  } catch (err) {
    console.warn('Aviso ao restaurar sessão do Supabase:', err.message);
    return false;
  }
}

async function saveAuthToSupabase() {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) return;
    const entries = fs.readdirSync(AUTH_FOLDER);
    const files = {};
    for (const name of entries) {
      const fullPath = path.join(AUTH_FOLDER, name);
      if (fs.statSync(fullPath).isFile()) {
        files[name] = fs.readFileSync(fullPath, 'utf8');
      }
    }
    if (Object.keys(files).length === 0) return;

    await fetch(`${SUPABASE_URL}/rest/v1/eclat_companies?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        id: AUTH_ROW_ID,
        slug: AUTH_ROW_ID,
        data: { _type: 'wa_auth_backup', files },
        updated_at: new Date().toISOString()
      })
    });
  } catch (err) {
    console.warn('Aviso ao salvar sessão no Supabase:', err.message);
  }
}

function scheduleCloudAuthSave() {
  if (saveCloudTimer) clearTimeout(saveCloudTimer);
  saveCloudTimer = setTimeout(() => {
    saveAuthToSupabase();
  }, 3000);
}

async function clearAuthEverywhere() {
  try {
    fs.rmSync(AUTH_FOLDER, { recursive: true, force: true });
    fs.mkdirSync(AUTH_FOLDER, { recursive: true });
  } catch (e) {}
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/eclat_companies?id=eq.${AUTH_ROW_ID}`, {
      method: 'DELETE',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
    });
  } catch (e) {}
}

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

    const localFiles = fs.existsSync(AUTH_FOLDER) ? fs.readdirSync(AUTH_FOLDER) : [];
    if (!localFiles.includes('creds.json')) {
      await restoreAuthFromSupabase();
    }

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

    sock.ev.on('creds.update', async () => {
      await saveCreds();
      scheduleCloudAuthSave();
    });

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
          await clearAuthEverywhere();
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
        saveAuthToSupabase();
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
