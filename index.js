// server.js
const WebSocket = require('ws');
const express = require('express');
const path = require('path');
const app = express();
const server = require('http').createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

let clients = [];

wss.on('connection', (ws) => {
  clients.push(ws);
  
  // Configurar heartbeat para mantener la conexión activa
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (msg) => {
    // Broadcast to all clients
    clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        const text = typeof msg === 'string' ? msg : msg.toString();
        client.send(text);
      }
    });
  });

  ws.on('close', () => {
    clients = clients.filter(c => c !== ws);
  });
  
  ws.on('error', (error) => {
    console.log('Error en WebSocket:', error);
    clients = clients.filter(c => c !== ws);
  });
});

// Heartbeat cada 15 segundos para mantener conexiones activas en Railway
const interval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      console.log('Cerrando conexión inactiva');
      return ws.terminate();
    }
    
    ws.isAlive = false;
    ws.ping();
  });
}, 15000);

wss.on('close', () => {
  clearInterval(interval);
});

app.use(express.static(path.join(__dirname, '.', 'public')));

// Health check endpoint para Railway
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    websocketConnections: wss.clients.size
  });
});

// Health check simple para mantener la app activa
app.get('/ping', (req, res) => {
  res.status(200).send('pong');
});

server.listen(PORT, HOST, () => {
  console.log(`Servidor en ${HOST}:${PORT}`);
  console.log(`Control: http://localhost:${PORT}/control.html`);
  console.log(`Presentador: http://localhost:${PORT}/presenter.html`);
  console.log(`WebSocket: ws://localhost:${PORT}`);
  console.log(`Health Check: http://localhost:${PORT}/health.html`);
});

