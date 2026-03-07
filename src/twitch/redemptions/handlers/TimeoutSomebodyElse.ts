import type { EventSubChannelRedemptionAddEvent } from "@twurple/eventsub-base";
import type { BaseApiClient, HelixModerator } from "@twurple/api";
import { TwitchClass, userId } from "../../../core";

export async function timeoutSomebodyElse(
  data: EventSubChannelRedemptionAddEvent
) {
  const { apiClient, chatClient } = await TwitchClass.getTwitchListeners();

  if (!apiClient || !chatClient) {
    console.log(apiClient === undefined, chatClient === undefined);
    return;
  }

  apiClient.asUser(userId, async (ctx: BaseApiClient) => {
    const targetString = data.input.replaceAll("@", "").trim();
    const mods = await ctx.moderation.getModerators(userId);
    if (
      mods.data.find(
        (mod: HelixModerator) =>
          mod.userName.toLowerCase() === targetString.toLowerCase()
      )
    ) {
      await chatClient.say(
        "mimi_py",
        `@${data.userDisplayName} You cannot timeout a moderator!`
      );
      await data.updateStatus("CANCELED");
      return;
    }
    const target = await ctx.users.getUserByName(targetString);
    if (!target) {
      await chatClient.say(
        "mimi_py",
        `@${data.userDisplayName} That user does not exist!`
      );
      await data.updateStatus("CANCELED");
      return;
    }
    await ctx.moderation.banUser(userId, {
      user: target.id,
      reason: "redeem",
      duration: 300,
    });

    await chatClient.say(
      "mimi_py",
      `${data.userDisplayName} Hates @${target.displayName} ;-;`
    );
  });
}
