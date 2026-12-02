const http = require('http');
const fs = require('fs');
const path = require('path');
const { startWhatsAppBot, sendWhatsAppMessage, getBotStatus } = require('./whatsapp-bot');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const BASE_DIR = __dirname;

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

// Inicia o robô do WhatsApp em segundo plano
startWhatsAppBot();

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    // Endpoint 1: Healthcheck
    if (parsedUrl.pathname === '/api/health') {
      const payload = JSON.stringify({ status: 'ok', app: 'eclat-agendamentos', timestamp: new Date().toISOString() });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(payload);
      return;
    }

    // Endpoint 2: Status do Robô do WhatsApp (QR Code / Conexão)
    if (parsedUrl.pathname === '/api/whatsapp/status') {
      const botStatus = getBotStatus();
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify(botStatus));
      return;
    }

    // Endpoint 3: Disparo 100% Automático de Mensagem via Robô
    if (parsedUrl.pathname === '/api/whatsapp/send' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          const data = JSON.parse(body || '{}');
          const phone = data.phone;
          const message = data.message;

          if (!phone || !message) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: 'Telefone e mensagem são obrigatórios.' }));
            return;
          }

          const result = await sendWhatsAppMessage(phone, message);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ success: true, result }));
        } catch (sendErr) {
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ error: sendErr.message || 'Erro ao enviar mensagem pelo robô.' }));
        }
      });
      return;
    }

    // CORS Preflight
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      res.end();
      return;
    }

    let rawPath = decodeURIComponent(parsedUrl.pathname).replace(/^\/+/, '');
    if (!rawPath || rawPath === '/') {
      rawPath = 'index.html';
    }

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
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const fileBytes = fs.readFileSync(filePath);

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': fileBytes.length,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    res.end(fileBytes);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('500 - Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Servidor Éclat Agendamentos com Robô de WhatsApp ativo na nuvem na porta ${PORT}!`);
});
