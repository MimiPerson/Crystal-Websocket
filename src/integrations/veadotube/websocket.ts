import { WebSocket } from "ws";
import { pngs, updateState } from "../../twitch/redemptions/handlers/SwitchPNGs";
import logger, { log } from "../../core/logger";

// Interfaces to represent the message structure
interface VeadotubeNodeMessage {
  event: string;
  type?: string;
  id?: string;
  payload?: any;
}
const payloadMessage: VeadotubeNodeMessage = {
  event: "payload",
  type: "stateEvents",
  id: "mini",
  payload: {
    event: "list",
  },
};


// Create a WebSocket connection
let ws: WebSocket;
function connectWebSocket(): Promise<void> {
  return new Promise((resolve, reject) => {
    ws = new WebSocket("ws://127.0.0.1:4468?n=TypeScriptClient");

    ws.on("open", () => {
      if (ws.readyState === WebSocket.OPEN) {
        log.veadotube("Connected to Veadotube WebSocket!");

        // Send a request to list available nodes
        ws.send("nodes:" + JSON.stringify(payloadMessage));
        log.veadotube("Sent: nodes:list request");
        resolve();
      }
    });

    ws.on("message", (data) => {
      // Convert the data to a string and remove any null characters
      const message = data
        .toString()
        .replace("nodes:", "")
        .replaceAll(`\x00`, "");

      log.veadotube(message);
      try {
        const parsedMessage = JSON.parse(message);
        if (parsedMessage?.payload?.event == "peek") {
          log.veadotube(`Peeking state: ${parsedMessage.payload.state}`);
          return updateState(parsedMessage.payload.state);
        }
        // Attempt to parse the cleaned message as JSON
      } catch (error) {
        // If parsing fails, log the raw message
        log.veadotube(`Error parsing message: ${error} on message: ${message}`);
      }
    });

    ws.on("close", () => {
      // console.log("❌ WebSocket connection closed, retrying...");
      setTimeout(() => connectWebSocket().catch(reject), 25000);
    });
    ws.on("error", () => {
      log.veadotube("WebSocket connection error");
    });
  });
}

connectWebSocket().catch((error) => {
  log.veadotube(`Failed to establish WebSocket connection: ${error}`);
});



export async function VDSetState(stateName: string) {

  const stateId = pngs.find((png) => png.name == stateName)?.id;
  const changeRequest: VeadotubeNodeMessage = {
    event: "payload",
    type: "stateEvents",
    id: "mini",
    payload: {
      event: "set",
      state: stateId,
    },
  };
  try {
    ws.send("nodes:" + JSON.stringify(changeRequest));

    log.veadotube(`Set state to ${stateName}`);
  } catch (error) {
    log.veadotube(`Error sending state change request: ${error}`);
  }
}

export function VDPeek() {
  const request: VeadotubeNodeMessage = {
    event: "payload",
    type: "stateEvents",
    id: "mini",
    payload: {
      event: "peek",
    },
  };
  ws.send("nodes:" + JSON.stringify(request));
}
