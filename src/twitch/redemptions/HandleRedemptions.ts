/**
 * Channel Point Redemption Handler
 * 
 * This module processes channel point redemptions from Twitch and routes them
 * to the appropriate handler functions based on the reward title. It serves as
 * the central dispatcher for all redemption events.
 */

import { switchPNGHandler } from "./handlers/SwitchPNGs";
import { EventSubChannelRedemptionAddEvent } from "@twurple/eventsub-base";

import { firstRedeem } from "../vip/handlers/FirstRedeem";
import { luckyBoxHandler, updateRewards } from "./handlers/LuckyBoxHandler";
import { collectPieceHandler } from "./handlers/CollectPieceHandler";
import { timeoutSomebodyElse } from "./handlers/TimeoutSomebodyElse";

import { handleSongRequest } from "./handlers/SongRequestHandler";

/**
 * Main redemption handler function
 * Routes redemptions to appropriate handlers based on reward title
 * @param data - The redemption event data from Twitch
 */
export async function handleRedemptions(data: EventSubChannelRedemptionAddEvent) {
  // Handle "Collect a piece" redemptions
  if (data.rewardTitle.trimStart().startsWith("Collect a piece")) {
    return collectPieceHandler(data);
  }

  // Handle PNG switching redemptions
  if (data.rewardTitle.trimStart().startsWith("PNG:")) {
    return switchPNGHandler(data);
  }

  // Handle "First!" redemptions (first to redeem gets special treatment)
  if (data.rewardTitle.trimStart().startsWith("First!")) {
    data.updateStatus("CANCELED");
    return firstRedeem(data);
  }

  // Handle "Lucky Box" redemptions (random rewards)
  if (data.rewardTitle.trimStart().startsWith("Lucky Box")) {
    return luckyBoxHandler(data);
  }

  // Handle song request redemptions
  if (data.rewardTitle.trimStart().startsWith("Song Request")) {
    return handleSongRequest(data.input, data.userDisplayName);
  }

  // Handle timeout redemptions (timeout someone else)
  if (data.rewardTitle.trimStart().startsWith("Timeout")) {
    return timeoutSomebodyElse(data);
  }
}
