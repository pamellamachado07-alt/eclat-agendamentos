const http = require('http');
const fs = require('fs');
const path = require('path');
const { startWhatsAppBot, sendWhatsAppMessage, getBotStatus } = require('./whatsapp-bot');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const BASE_DIR = __dirname;

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://wkstcguwscgapnvrhbmr.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indrc3RjZ3V3c2NnYXBudnJoYm1yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMTYzMjcsImV4cCI6MjExMTY5MjMyN30.xP0hTAETJZwcI8oXCmvitvIUPg3VNeVSAg05TbLE_cc';
const SITE_PUBLIC_URL = process.env.SITE_PUBLIC_URL || 'https://eclat-agendamentos.vercel.app';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

startWhatsAppBot();

let isRunningReminders = false;

function getBrasiliaTime() {
  const now = new Date();
  const brStr = now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
  return new Date(brStr);
}

function diffDays(dateStr, refDate) {
  if (!dateStr) return 0;
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00`);
  if (isNaN(d.getTime())) return 0;
  return Math.floor((refDate.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
}

async function runAutomaticMaintenanceReminders(forceNow = false) {
  if (isRunningReminders) return { skipped: true, reason: 'already_running' };
  const bot = getBotStatus();
  if (bot.status !== 'CONNECTED') return { skipped: true, reason: 'bot_not_connected' };

  const brNow = getBrasiliaTime();
  const hour = brNow.getHours();
  if (!forceNow && (hour < 9 || hour >= 20)) {
    return { skipped: true, reason: `outside_hours (${hour}h BRT)` };
  }

  isRunningReminders = true;
  let sentCount = 0;
  const details = [];

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/eclat_companies?select=*`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
    });
    if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
    const rows = await res.json();
    const todayStr = brNow.toISOString().split('T')[0];

    for (const row of rows) {
      const comp = row && row.data;
      if (!comp || !comp.active || !comp.id) continue;

      let companyChanged = false;
      const appts = Array.isArray(comp.appointments) ? comp.appointments : [];
      const gallery = Array.isArray(comp.gallery) ? comp.gallery : [];

      const byPhone = new Map();
      const registerProc = (phone, name, serviceName, dateStr) => {
        const clean = String(phone || '').replace(/\D/g, '');
        if (clean.length < 10 || !dateStr) return;
        const prev = byPhone.get(clean);
        if (!prev || dateStr > prev.date) {
          byPhone.set(clean, { phone: clean, name: name || 'Maravilhosa', serviceName: serviceName || 'Manutenção', date: dateStr });
        }
      };

      gallery.forEach(g => registerProc(g.clientPhone, g.clientName, g.serviceName, g.applicationDate));
      appts.forEach(a => {
        if (a.status !== 'CANCELLED' && a.date && a.date <= todayStr) {
          registerProc(a.clientPhone, a.clientName, a.serviceName, a.date);
        }
      });

      for (const [phone, proc] of byPhone.entries()) {
        const daysPassed = diffDays(proc.date, brNow);
        if (daysPassed < 20) continue;

        const hasFuture = appts.some(a =>
          a.status !== 'CANCELLED' &&
          String(a.clientPhone || '').replace(/\D/g, '') === phone &&
          a.date && a.date > proc.date && a.date >= todayStr
        );
        if (hasFuture) continue;

        if (!comp.autoRemindersLog) comp.autoRemindersLog = {};
        const lastSentDate = comp.autoRemindersLog[phone];
        if (lastSentDate && diffDays(lastSentDate, brNow) < 15) continue;

        const compLink = `${SITE_PUBLIC_URL}/?empresa=${encodeURIComponent(comp.slug || comp.id)}`;
        const msg =
          `✨ *${(comp.name || 'Éclat').toUpperCase()}* ✨\n` +
          `*Lembrete de Manutenção & Cuidado*\n\n` +
          `Olá, *${proc.name}*! Tudo bem? 💖\n\n` +
          `Já fazem *${daysPassed} dias* desde o seu procedimento de *${proc.serviceName}*!\n\n` +
          `Esse é o momento ideal para fazer a sua manutenção e continuar impecável.\n\n` +
          `💅 *Escolha seu melhor horário pelo link exclusivo:*\n` +
          `👉 ${compLink}\n\n` +
          `Te esperamos com muito carinho! 🥰🌸`;

        try {
          await sendWhatsAppMessage(phone, msg);
          comp.autoRemindersLog[phone] = todayStr;
          companyChanged = true;
          sentCount++;
          details.push({ company: comp.name, client: proc.name, phone, daysPassed });
        } catch (sendErr) {
          console.warn(`Falha no auto-lembrete para ${phone}:`, sendErr.message);
        }
      }

      if (companyChanged) {
        await fetch(`${SUPABASE_URL}/rest/v1/eclat_companies?id=eq.${encodeURIComponent(comp.id)}`, {
          method: 'PATCH',
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal'
          },
          body: JSON.stringify({ data: comp, updated_at: new Date().toISOString() })
        });
      }
    }

    return { ok: true, sentCount, details, brasiliaHour: hour };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    isRunningReminders = false;
  }
}

setTimeout(() => runAutomaticMaintenanceReminders(false), 45000);
setInterval(() => runAutomaticMaintenanceReminders(false), 30 * 60 * 1000);

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (parsedUrl.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ status: 'ok', app: 'eclat-agendamentos', timestamp: new Date().toISOString() }));
      return;
    }

    if (parsedUrl.pathname === '/api/whatsapp/status') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify(getBotStatus()));
      return;
    }

    if (parsedUrl.pathname === '/api/whatsapp/run-reminders') {
      const force = parsedUrl.searchParams.get('force') === '1';
      const result = await runAutomaticMaintenanceReminders(force);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify(result));
      return;
    }

    if (parsedUrl.pathname === '/api/whatsapp/send' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          const data = JSON.parse(body || '{}');
          if (!data.phone || !data.message) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: 'Telefone e mensagem são obrigatórios.' }));
            return;
          }
          const result = await sendWhatsAppMessage(data.phone, data.message);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ success: true, result }));
        } catch (sendErr) {
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ error: sendErr.message || 'Erro ao enviar mensagem pelo robô.' }));
        }
      });
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
      res.end();
      return;
    }

    let rawPath = decodeURIComponent(parsedUrl.pathname).replace(/^\/+/, '');
    if (!rawPath || rawPath === '/') rawPath = 'index.html';
    const filePath = path.resolve(BASE_DIR, rawPath);
    if (!filePath.startsWith(BASE_DIR + path.sep) && filePath !== path.join(BASE_DIR, 'index.html')) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('403 - Forbidden');
      return;
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 - Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const fileBytes = fs.readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream', 'Content-Length': fileBytes.length, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-cache' });
    res.end(fileBytes);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('500 - Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Servidor Éclat Agendamentos com Robô de WhatsApp + Agendador 09:00 BRT ativo na porta ${PORT}!`);
});
