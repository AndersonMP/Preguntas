// main.js
let socket;
let reconnectAttempts = 0;
const maxReconnectAttempts = 5;
const reconnectDelay = 2000; // 2 segundos

function initSocket(onMessageCallback) {
  // Usar WSS para conexiones seguras, WS para desarrollo local
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(`${protocol}//${location.host}`);
  
  socket.onmessage = onMessageCallback;
  
  socket.onopen = () => {
    console.log('WebSocket conectado');
    reconnectAttempts = 0; // Resetear contador de reconexiones
  };
  
  socket.onclose = (event) => {
    console.log('WebSocket cerrado:', event.code, event.reason);
    if (reconnectAttempts < maxReconnectAttempts) {
      reconnectAttempts++;
      console.log(`Intentando reconectar... (${reconnectAttempts}/${maxReconnectAttempts})`);
      setTimeout(() => {
        initSocket(onMessageCallback);
      }, reconnectDelay * reconnectAttempts);
    } else {
      console.error('Máximo de intentos de reconexión alcanzado');
    }
  };
  
  socket.onerror = (error) => {
    console.error('Error en WebSocket:', error);
  };
}

// Carga de banco de preguntas
async function loadQuestions() {
  const res = await fetch('questions.json', { cache: 'no-store' });
  if (!res.ok) return [];
  return res.json();
}

// Utilidad para enviar eventos seguros
function sendEvent(message) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    console.warn('Socket no listo, reintentando en 200ms');
    setTimeout(() => sendEvent(message), 200);
    return;
  }
  
  try {
    socket.send(JSON.stringify(message));
  } catch (error) {
    console.error('Error enviando mensaje:', error);
    // Si hay error, intentar reconectar
    if (socket.readyState === WebSocket.CLOSED) {
      console.log('Socket cerrado, intentando reconectar...');
      initSocket(() => {}); // Reconectar con callback vacío
    }
  }
}

// DRY: parseo seguro de mensajes JSON
function safeJSON(raw) {
  try {
    if (typeof raw === 'string') return JSON.parse(raw);
    return JSON.parse(String(raw));
  } catch (e) {
    console.error('JSON inválido', e);
    return null;
  }
}

// DRY: envoltorio para onmessage que ya entrega objeto JSON o null
function onSocketJSON(handler) {
  initSocket((msg) => {
    const data = safeJSON(msg.data);
    if (data) handler(data);
  });
}

// Función para reiniciar el juego
function resetGame() {
  sendEvent({ type: 'reset_game' });
}