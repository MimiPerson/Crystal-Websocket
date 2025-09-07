/**
 * WebSocket Server for Crystal Websocket Application
 * 
 * This module handles real-time communication between the Twitch bot and various clients
 * including YouTube integration, voice commands, and song management.
 */

import { promises } from "node:fs";
import { WebSocketServer, WebSocket } from "ws";
import { handleSongRequest, Song, SongList } from "../../twitch/redemptions/handlers/SongRequestHandler";
import { Server } from "node:https";
import { voiceHandler } from "../../VoiceHandler/voiceHandler";
import { saveJSON } from "../../utils/data/saveJSON";
import { readJSON } from "../../utils/data/readJSON";
import { log } from '../../core/logger';

// Track when the last title update was sent to prevent spam
let titleSetTime = 0;

let savedSongList: SongList | null = null;

// WebSocket server instance
let ws: WebSocketServer;

// Array to track connected clients with their protocol and ID
let clients: { socket: WebSocket, protocol: string, id: string }[] = [];

// Counter for generating unique client IDs
let index = 0;

// Initialize the WebSocket server with HTTPS
(async () => {
  // Load SSL certificates for secure WebSocket connections
  // const key = await promises.readFile("key.pem");
  // const cert = await promises.readFile("cert.pem");

  // // Create HTTPS server with SSL certificates
  // const httpsServer = new Server({ key, cert });
  // httpsServer.listen(3344);


  // Create WebSocket server attached to the HTTPS server
  ws = new WebSocketServer({ port: 3344 });
  log.info("WebSocket server started", { port: 3344 });

  // Handle new WebSocket connections
  ws.on("connection", async (socket) => {
    // Add new client to tracking array
    clients.push({ socket: socket, protocol: socket.protocol || "unknown", id: index.toString() });
    index++;

    log.websocket("New client connected", `${{
      protocol: socket.protocol || "unknown",
      id: index.toString(),
      totalClients: clients.length
    }}`);

    // Load current song list and send to new client
    if (!savedSongList) {
      try {
        savedSongList = await readJSON("./jsonFiles/songList.json") as SongList;
      } catch (error) {
        log.error("Failed to load song list for new client", { error });
        return;
      }
    }

    // Send current song title if available and not recently sent (prevents spam)
    if (savedSongList.currentSong && savedSongList.currentSong.title && titleSetTime < Date.now() - 10000) {
      log.websocket("Sending current song title to new client", `${{
        clientId: index,
        title: savedSongList.currentSong.title
      }}`);
      socket.send(JSON.stringify({ event: "youtube.titleUpdate", data: savedSongList.currentSong.title }));
    }

    // Send current song list to new client
    socket.send(JSON.stringify({ event: "songs.updateList", data: savedSongList.songList }));

    // Handle client disconnection
    socket.onclose = () => {
      socket.removeAllListeners();
      clients = clients.filter((client) => client.socket.readyState !== WebSocket.CLOSED);
      log.websocket("Client disconnected", { clientId: index, remainingClients: clients.length });
    };

    log.info("Client connected", { protocol: socket.protocol || "unknown", clientId: index });

    // Handle incoming messages from clients
    socket.on("message", async (message) => {
      const data = JSON.parse(message.toString());

      log.websocket("Message received", { event: data.event, clientId: index });

      // Route messages based on event type
      switch (data.event) {
        case "voice.transcript":
          log.voice("Processing voice transcript", { clientId: index });
          if (!data.data) {
            log.voice("Voice transcript failed: No data", { clientId: index });
            return;
          }
          log.voice("Voice transcript data", { data: data.data, clientId: index });
          // Handle voice transcription data
          voiceHandler(data.data);
          log.voice("Voice transcript processing completed", { clientId: index });
          break;

        case "writeFile":
          // Handle file write requests from clients
          await saveJSON("./jsonFiles/" + data.data.path, data.data.data, "Websocket.ts line 83");
          log.file("File write request processed", { path: data.data.path, clientId: index });
          break;

        case "youtube.TimeEvent":
          // Relay YouTube time events to all connected clients
          relayMessage("youtube.timeEvent", data.data);
          log.websocket("YouTube time event relayed", { clientId: index });
          break;

        case "youtube.TitleUpdate":
          // Update current song title and relay to all clients
          titleSetTime = Date.now();
          savedSongList = await readJSON("./jsonFiles/songList.json");
          if (savedSongList) {
            savedSongList.currentSong = data.data;
            await saveJSON("./jsonFiles/songList.json", savedSongList, "Websocket.ts line 91");
            relayMessage("youtube.titleUpdate", data.data);
          }
          break;

        case "skipSong":
          // Relay song skip requests to voice handler
          log.websocket("Song skip request relayed", { clientId: index });
          relayMessage("Voice.SkipSong", data.data);

          break;

        case "Voice.Volume":
          // Handle voice volume changes
          log.voice("Volume change request", { data: data.data, clientId: index });
          // Relay volume control requests to voice handler
          relayMessage("Voice.Volume", data.data);
          break;

        case "songs.requestSong":
          // Handle song request from client
          log.websocket("Song request received", { data: data.data, clientId: index });
          // Handle song requests from clients
          handleSongRequest(data.data.input, data.data.user, data.data.uid);
          break;

        case "songs.updateList":
          // Update song list and relay to all clients
          log.websocket("Song list update request", { clientId: index });
          const songList: Song[] = data.data || [];

          try {
            savedSongList = await readJSON("./jsonFiles/songList.json") as SongList;
            savedSongList.songList = songList;
            await saveJSON("./jsonFiles/songList.json", savedSongList, "Websocket.ts line 125");
            relayMessage("songs.updateList", savedSongList.songList);
            log.websocket("Song list updated and relayed", { clientId: index });
          } catch (error) {
            log.error("Failed to update song list", { clientId: index, error });
          }
          break;

        case "songs.getList":
          // Send current song list to requesting client
          log.websocket("Song list request", { clientId: index });
          try {
            savedSongList = await readJSON("./jsonFiles/songList.json") as SongList;
            if (savedSongList) {
              socket.send(JSON.stringify({ event: "songs.getList", data: savedSongList }));
              log.websocket("Song list sent to client", { clientId: index });
            }
          } catch (error) {
            log.error("Failed to load song list for client", { clientId: index, error });
          }
          break;

        case "handshake":
          // Handle connection handshake (no action needed)
          break;

        default:
          log.warn("Unknown event received", { event: data.event, data, clientId: index });
          break;
      }
    });
  });
})();

/**
 * Broadcasts a message to all connected WebSocket clients
 * @param event - The event type to broadcast
 * @param data - The data payload to send
 */
export function relayMessage(event: string, data: any) {
  ws.clients.forEach((client) => {
    client.send(JSON.stringify({ event: event, data: data }));
  });
}
