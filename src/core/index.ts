/**
 * Main Entry Point for Crystal Websocket Application
 * 
 * This module initializes the Twitch bot with authentication, API clients,
 * event listeners, and various integrations including WebSocket servers,
 * Arduino handlers, and YouTube integration.
 */

import { ApiClient } from "@twurple/api";
import { RefreshingAuthProvider } from "@twurple/auth";
import { EventSubWsListener } from "@twurple/eventsub-ws";
import { ChatClient } from "@twurple/chat";
// Import and initialize various modules
import "../integrations/websocket/websocket";
import "../integrations/veadotube/websocket";
import "../integrations/heartrate/heartRateRelay";

// import "../utils/sql/SQLHandler";

// import "../integrations/arduino/arduinoHandler";
import "../twitch/subathon/subathonHandler";

import "./logger";


import { eventHandlers } from "../twitch/events/eventHandlers";
import { updateRewards } from "../twitch/redemptions/handlers/LuckyBoxHandler";
import { saveJSON } from "../utils/data/saveJSON";
import { readJSON } from "../utils/data/readJSON";
import { startTimers } from "../twitch/timers/Timers";




// Twitch API credentials from environment variables
const clientId = process.env.clientId as string;
const clientSecret = process.env.clientSecret as string;

// Twitch user ID for the bot (channel owner)
export const userId = 106904180;



// Authentication provider for Twitch API
let authProvider = new RefreshingAuthProvider({ clientId, clientSecret });

// Twitch client instances
let chatClient: ChatClient | undefined;
let apiClient: ApiClient;
let listener: EventSubWsListener;


/**
 * Refreshes Twitch authentication tokens and initializes clients
 * This function loads saved tokens, sets up token refresh callbacks,
 * and initializes the Twitch API and chat clients.
 */
async function refreshTokens() {
  try {
    // Load saved token data from file
    const tokenData = await readJSON("./jsonFiles/tokens.json");

    // Set up token refresh callback to save new tokens automatically
    authProvider.onRefresh(async (_uID: string, newTokenData: any) => {
      try {
        await saveJSON(`./jsonFiles/tokens.json`, newTokenData, "index.ts line 55");
      } catch (err) {
        console.error("Failed to save new token data:", err);
      }
    });

    // Add required scopes for channel points and chat functionality
    await authProvider.addUser(userId, tokenData, [
      "chat",
      "channel:read:redemptions",
      "channel:manage:redemptions",
      "channel:read:subscriptions",
    ]);

    // Refresh the access token for the user
    await authProvider.refreshAccessTokenForUser(userId);

    // Initialize API client and other services after tokens are loaded
    await initializeClients();
  } catch (err) {
    console.error("Failed to initialize auth:", err);
  }
}

/**
 * Initializes the Twitch API client, chat client, and event listeners.
 * Sets up all necessary connections and registers event handlers.
 */
export async function initializeClients() {
  startTimers()
  console.debug("Initializing clients");

  // Create API client for Twitch API calls
  apiClient = new ApiClient({ authProvider });

  // Create EventSub listener for real-time events
  listener = new EventSubWsListener({ apiClient });
  listener.start();


  // Create chat client and connect to the channel
  chatClient = new ChatClient({
    authProvider,
    channels: ["#mimi_py"],
  });

  if (!chatClient) return;
  chatClient.connect();
  console.debug("Chat client connected");



  // Register all event handlers with the appropriate clients
  console.debug("Registering event handlers");
  Object.entries(eventHandlers).forEach(([event, handler]) => {
    // Register EventSub handlers
    if (event.startsWith("on") && event in listener!) {
      console.debug(event, handler);
      (listener as any)[event](userId, handler);
    }
    // Register chat event handlers
    if (event.startsWith("on") && event in chatClient!) {
      console.debug(event, handler);
      (chatClient as any)[event](handler);
    }
  });

  // Initialize VIP and reward systems
  console.debug("Initializing VIP and reward systems");
  updateRewards();
  console.debug("VIP and reward systems initialized");
}

// Start the application by refreshing tokens
refreshTokens().catch(console.error);

// Export client instances for use in other modules
export { chatClient, apiClient };

/**
 * Utility class for accessing Twitch clients
 * Provides a centralized way to get client instances and ensure they're initialized
 */
export class TwitchClass {
  private static isLive: boolean = false;
  /**
   * Gets the Twitch client instances, initializing them if necessary
   * @returns Object containing chatClient, listener, and apiClient
   */
  public static readonly getTwitchListeners = async () => {
    if (!chatClient || !listener || !apiClient) {
      await initializeClients();
    }
    return { chatClient, listener, apiClient };
  };
  public static readonly getIsLive = async () => {
    return this.isLive;
  };
  public static readonly setIsLive = async (live: boolean) => {
    this.isLive = live;
  }
}


