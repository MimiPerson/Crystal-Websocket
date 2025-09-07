import axios from "axios";

const TWITCH_API_URL = "https://api.twitch.tv/helix/eventsub/subscriptions";
const ACCESS_TOKEN = process.env.ACCESS_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

export async function subscribeToEvent(sessionId: string, event: string) {
  const headers = {
    Authorization: `Bearer ${ACCESS_TOKEN}`,
    "Client-ID": CLIENT_ID,
    "Content-Type": "application/json",
  };

  const body = {
    type: "channel.chat.message",
    version: "1",
    condition: {
      broadcaster_user_id: "106904180",
      user_id: "106904180",
    },
    transport: {
      method: "websocket",
      session_id: sessionId,
    },
  };

  try {
    const response = await axios.post(TWITCH_API_URL, body, { headers });
    // console.log("Subscription successful:", response.data);
  } catch (error: any) {
    console.error(
      "Subscription failed:",
      error.response?.data || error.message
    );
  }
}
