import express from 'express';
import { WebSocketServer } from 'ws';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3000;

// Serve static files (HTML, CSS, JS)
app.use(express.static(__dirname));

// Serve the HTML file
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, 'index.html'));
});

// Start HTTP server
const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

// Create WebSocket server
const wss = new WebSocketServer({ server });

// Store connected clients with their usernames
const clients = new Map();

wss.on('connection', (ws) => {
  console.log('New client connected');
  
  // Handle incoming messages
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      console.log('Received:', message);

      if (message.type === 'join') {
        // Store client with username
        clients.set(ws, message.username);
        
        // Send welcome message to the new client
        ws.send(JSON.stringify({
          type: 'welcome',
          message: `Welcome ${message.username}! You're now connected.`,
          timestamp: new Date().toISOString()
        }));

        // Broadcast user joined to all other clients
        broadcast({
          type: 'system',
          message: `${message.username} joined the chat`,
          timestamp: new Date().toISOString()
        }, ws);

        // Broadcast updated user list and client count
        broadcastUserList();
        broadcastClientCount();
      } else if (message.type === 'message') {
        const username = clients.get(ws);
        // Broadcast message to all clients
        broadcast({
          type: 'message',
          username: username,
          content: message.content,
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  });

  // Handle client disconnect
  ws.on('close', () => {
    const username = clients.get(ws);
    console.log(`Client disconnected: ${username}`);
    clients.delete(ws);
    
    // Broadcast user left to all clients
    if (username) {
      broadcast({
        type: 'system',
        message: `${username} left the chat`,
        timestamp: new Date().toISOString()
      });
    }
    
    broadcastUserList();
    broadcastClientCount();
  });

  // Handle errors
  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

// Broadcast message to all connected clients
function broadcast(data, sender = null) {
  const message = JSON.stringify(data);
  clients.forEach((username, client) => {
    if (client !== sender && client.readyState === 1) {
      client.send(message);
    }
  });
}

// Broadcast client count to all clients
function broadcastClientCount() {
  const data = JSON.stringify({
    type: 'clientCount',
    count: clients.size
  });
  clients.forEach((username, client) => {
    if (client.readyState === 1) {
      client.send(data);
    }
  });
}

// Broadcast user list to all clients
function broadcastUserList() {
  const usernames = Array.from(clients.values());
  const data = JSON.stringify({
    type: 'userList',
    users: usernames
  });
  clients.forEach((username, client) => {
    if (client.readyState === 1) {
      client.send(data);
    }
  });
}

console.log('WebSocket server is ready!');