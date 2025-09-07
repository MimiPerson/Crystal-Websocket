/**
 * Event Handlers for Twitch Integration
 * 
 * This module contains all the event handlers for various Twitch events including
 * chat messages, subscriptions, redemptions, raids, and more. Each handler
 * processes the event data and triggers appropriate actions.
 */

import {
  ChatAnnouncementInfo,
  ChatCommunitySubInfo,
  ChatMessage,
  ChatSubExtendInfo,
  ChatSubGiftInfo,
  ChatSubInfo,
  ClearChat,
  UserNotice,
} from "@twurple/chat";
import {
  EventSubChannelCheerEvent,
  EventSubChannelRaidEvent,
  EventSubChannelRedemptionAddEvent,
  EventSubChannelUnbanEvent
} from "@twurple/eventsub-base";
import { handleRedemptions } from "../redemptions/HandleRedemptions";
import { relayMessage } from "../../integrations/websocket/websocket";
import { rawDataSymbol } from "@twurple/common";
import { FunctionHandler } from "../chat/handlers/FunctionHandler";
import { parseTwitchMessage } from "../../utils/strings/stringFunctions";
import { handleBits, handleSubs } from "../vip/handlers/VIPHandlers";
import { updateVips } from "../vip/updateVIPs";
import { handleRaidShoutout } from "../chat/commands/Shoutout";
import { resetUsers, saveUser } from "../chat/handlers/saveUsers";
import { subathonHandleBits, subathonHandleSubs } from "../subathon/subathonHandler";
import { saveJSON } from "../../utils/data/saveJSON";
import { startTimers } from "../timers/Timers";
import { TwitchClass } from "../../core";

/**
 * Object containing all event handlers for Twitch events
 * Each property corresponds to a specific Twitch event type
 */
export const eventHandlers = {
  /**
   * Handles unfollow events (currently unused)
   * @param _followers - Array of follower data
   */
  onUnfollow: async (
    _followers: { user: string; userId: string; createdAt: string }[]
  ) => { },

  /**
   * Handles stream start events
   * Resets daily data and updates VIP status when stream goes live
   */
  onStreamOnline: async () => {
    await TwitchClass.setIsLive(true)
    startTimers()
    //reset users
    resetUsers();
    // Reset daily tracking data for new stream
    const resetData = {
      data: {
        date: new Date(Date.now()),
        subscribers: [],
        gifters: [],
        cheers: [],
      },
      vipList: {
        first: { name: "null", user_id: "0" },
        sub: { name: "null", user_id: "0" },
        gift: { name: "null", user_id: "0", count: 0 },
        bits: { name: "null", user_id: "0", count: 0 },
      },
    };

    // Save reset data to file
    await saveJSON("./jsonFiles/dailyData.json", resetData, "eventHandlers.ts line 75");

    // Update VIP status
    updateVips();
  },

  /**
   * Handles incoming raid events
   * Triggers shoutout for the raiding channel
   * @param raidInfo - Information about the raid
   */
  onChannelRaidTo: (
    raidInfo: EventSubChannelRaidEvent
  ) => {
    handleRaidShoutout(raidInfo);
  },

  /**
   * Handles new subscription events
   * @param _channel - Channel name
   * @param _user - Username of subscriber
   * @param subInfo - Subscription information
   * @param _msg - Raw message data
   */
  onSub: (
    _channel: string,
    _user: string,
    subInfo: ChatSubInfo,
    _msg: UserNotice
  ) => subHandler("onSub", _channel, _user, subInfo, _msg),

  /**
   * Handles subscription extension events
   * @param channel - Channel name
   * @param user - Username of subscriber
   * @param subInfo - Subscription extension information
   * @param msg - Raw message data
   */
  onSubExtend: (
    channel: string,
    user: string,
    subInfo: ChatSubExtendInfo,
    msg: UserNotice
  ) => subHandler("onSubExtend", channel, user, subInfo, msg),

  /**
   * Handles gifted subscription events
   * @param channel - Channel name
   * @param user - Username of gift recipient
   * @param subInfo - Gift subscription information
   * @param msg - Raw message data
   */
  onSubGift: (
    channel: string,
    user: string,
    subInfo: ChatSubGiftInfo,
    msg: UserNotice
  ) => subHandler("onSubGift", channel, user, subInfo, msg),

  /**
   * Handles resubscription events
   * @param channel - Channel name
   * @param user - Username of resubscriber
   * @param subInfo - Resubscription information
   * @param msg - Raw message data
   */
  onResub: (
    channel: string,
    user: string,
    subInfo: ChatSubInfo,
    msg: UserNotice
  ) => subHandler("onResub", channel, user, subInfo, msg),

  /**
   * Handles community subscription events
   * @param channel - Channel name
   * @param user - Username of community subscriber
   * @param subInfo - Community subscription information
   * @param msg - Raw message data
   */
  onCommunitySub: (
    channel: string,
    user: string,
    subInfo: ChatCommunitySubInfo,
    msg: UserNotice
  ) => subHandler("onCommunitySub", channel, user, subInfo, msg),

  /**
   * Handles chat messages
   * Processes commands, saves user data, and relays messages to WebSocket clients
   * @param channel - Channel name
   * @param user - Username of message sender
   * @param message - Message content
   * @param msg - Raw chat message data
   */
  onMessage: async (
    channel: string,
    user: string,
    message: string,
    msg: ChatMessage
  ) => {
    // Save user data for tracking
    saveUser(user, msg);

    // Process commands if message starts with "!"
    if (message.startsWith("!")) {
      FunctionHandler(msg);
    }

    // Relay chat message to WebSocket clients
    relayMessage("Twitch.Chat", {
      type: "chat",
      channel: channel,
      user: user,
      message: message,
      msg: parseTwitchMessage(msg.rawLine || ""),
    });
  },

  /**
   * Handles action messages (e.g., /me messages)
   * @param channel - Channel name
   * @param user - Username of action sender
   * @param message - Action message content
   * @param msg - Raw message data
   */
  onAction: async (
    channel: string,
    user: string,
    message: string,
    msg: ChatMessage
  ) => { },

  /**
   * Handles announcements in chat
   * @param channel - Channel name
   * @param user - Username of announcer
   * @param announcementInfo - Announcement information
   * @param notice - Raw notice data
   */
  onAnnouncement: async (
    channel: string,
    user: string,
    announcementInfo: ChatAnnouncementInfo,
    notice: UserNotice
  ) => { },

  /**
   * Handles user ban events
   * @param channel - Channel name
   * @param user - Username of banned user
   */
  onBan: async (channel: string, user: string) => { },

  /**
   * Handles user unban events
   * @param data - Unban event data
   */
  onUnban: async (data: EventSubChannelUnbanEvent) => { },

  /**
   * Handles channel point redemption events
   * Processes redemptions and relays them to WebSocket clients
   * @param data - Redemption event data
   */
  onChannelRedemptionAdd: async (data: EventSubChannelRedemptionAddEvent) => {
    // Process the redemption
    handleRedemptions(data);

    // Relay redemption data to WebSocket clients
    relayMessage("Twitch.Rewards", {
      rewardData: data[rawDataSymbol],
      type: "Redemption",
    });
  },

  /**
   * Handles user timeout events
   * @param channel - Channel name
   * @param user - Username of timed out user
   * @param duration - Timeout duration in seconds
   * @param msg - Raw timeout message data
   */
  onTimeout: async (
    channel: string,
    user: string,
    duration: number,
    msg: ClearChat
  ) => { },

  /**
   * Handles channel cheer (bits) events
   * Delegates to handleBits function for processing
   */
  onChannelCheer: (event: EventSubChannelCheerEvent) => {
    subathonHandleBits(event);
    handleBits(event);
  },
};

/**
 * Unified subscription event handler
 * Processes all types of subscription events and relays them to WebSocket clients
 * @param eventType - Type of subscription event
 * @param channel - Channel name
 * @param user - Username of subscriber
 * @param subInfo - Subscription information
 * @param msg - Raw message data
 */
async function subHandler(
  eventType: string,
  channel: string,
  user: string,
  subInfo:
    | ChatSubInfo
    | ChatSubGiftInfo
    | ChatSubExtendInfo
    | ChatCommunitySubInfo,
  msg: UserNotice
) {
  // Process subscription with VIP handlers
  handleSubs(eventType, channel, user, subInfo, msg);
  subathonHandleSubs(eventType, channel, user, subInfo, msg);

  // Relay subscription event to WebSocket clients
  relayMessage("Twitch.Sub", {
    type: eventType,
    channel: channel,
    user: user,
    subInfo: subInfo,
    msg: parseTwitchMessage(msg.rawLine || ""),
  });
}
