import { ChatMessage } from "@twurple/chat";
import type { BaseApiClient, HelixChannel, HelixUser } from "@twurple/api";
import { TwitchClass, userId } from "../../../core";
import { EventSubChannelRaidEvent } from "@twurple/eventsub-base";

export async function handleShoutoutCommand(message: ChatMessage) {
  const { apiClient, chatClient } = await TwitchClass.getTwitchListeners();

  const target = message.text.split(" ")[1]?.replace("@", "");
  if (!target) {
    console.log("No target found");
    return;
  }

  apiClient.asUser(userId, async (ctx: BaseApiClient) => {
    const initiator =
      message.userInfo.isMod ||
      message.userInfo.isBroadcaster ||
      message.userInfo.isVip;

    if (!initiator) return;

    const user = await ctx.users.getUserByName(target).catch((error) => {
      console.log(error);
      return null;
    });
    if (!user) {
      return ctx.chat.sendChatMessage(
        userId,
        `@${target} can't be found x.x`
      );
    }

    const stream = await apiClient.channels.getChannelInfoById(user.id);
    if (!stream) {
      return ctx.chat.sendChatMessage(
        userId,
        `@${user.displayName} can't be found x.x`
      );
    }

    shoutout(stream, user, ctx);
  });
}

export async function handleRaidShoutout(
  raidInfo: EventSubChannelRaidEvent
) {
  const { apiClient } = await TwitchClass.getTwitchListeners();

  apiClient.asUser(userId, async (ctx: BaseApiClient) => {
    const target = raidInfo.raidingBroadcasterName;
    const user = await ctx.users.getUserByName(target);
    if (!user) {
      return ctx.chat.sendChatMessage(
        userId,
        `@${target} can't be found x.x`
      );
    }

    const stream = await apiClient.channels.getChannelInfoById(user.id);
    if (!stream) {
      return ctx.chat.sendChatMessage(
        userId,
        `@${user.displayName} can't be found x.x`
      );
    }

    shoutout(stream, user, ctx);
  });
}

export async function shoutout(
  stream: HelixChannel,
  user: HelixUser,
  ctx: BaseApiClient
) {
  try {
    const streamGame = stream.gameName;
    try {
      if (userId.toString() !== user.id) {
        await ctx.chat.shoutoutUser(userId, user.id);
      }
    } catch (error) {
      if ((error as { _statusCode: number })._statusCode === 429) {
        console.log("Shoutout rate limit exceeded");
      } else {
        console.debug({ type: "Error in shoutout command", data: error });
      }
    }

    return ctx.chat.sendChatMessage(
      userId,
      `Go check out @${user.displayName} at https://www.twitch.tv/${user.name} and show them some love! ${
        stream.gameId.length > 0 ? `They were last playing ${streamGame}` : ""
      }`
    );
  } catch (error) {
    console.error("Error in shoutout command:", error);
  }
}
