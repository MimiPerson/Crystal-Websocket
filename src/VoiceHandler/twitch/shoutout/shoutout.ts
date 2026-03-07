import type { BaseApiClient } from "@twurple/api";
import { TwitchClass, userId } from "../../../core";
import { shoutout as handleShoutoutCommand } from "../../../twitch/chat/commands/Shoutout";
import { readJSON } from "../../../utils/data/readJSON";

export async function shoutout(_t: string) {
  const { apiClient } = await TwitchClass.getTwitchListeners();

  const {
    latestChatter,
  }: {
    latestChatter: { user: string; Id: string };
    chatters: { user: string; Id: string }[];
  } = (await readJSON("./jsonFiles/chatters.json")) as {
    latestChatter: { user: string; Id: string };
    chatters: { user: string; Id: string }[];
  };

  await apiClient?.asUser(userId, async (ctx: BaseApiClient) => {
    const user = await ctx.users.getUserByName(latestChatter.user);
    const stream = await ctx.channels.getChannelInfoById(latestChatter.Id);
    if (!stream || !user) {
      console.log("user or stream not found");
      return;
    }

    await handleShoutoutCommand(stream, user, ctx);
  });
}
