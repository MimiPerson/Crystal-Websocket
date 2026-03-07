import { ChatMessage } from "@twurple/chat";
import type { BaseApiClient } from "@twurple/api";
import { TwitchClass, userId } from "../../../core";
import { User } from "../../../types/userData";
import { readJSON } from "../../../utils/data/readJSON";

export async function leaderboard(message: ChatMessage) {
  const { apiClient } = await TwitchClass.getTwitchListeners();

  const userList = (await readJSON("./jsonFiles/userList.json")) as {
    [key: string]: User;
  };

  const sortedUserList = Object.entries(userList).sort(
    (a, b) => b[1].pieces - a[1].pieces
  );

  const top3 = sortedUserList.slice(0, 3);

  apiClient.asUser(userId, async (ctx: BaseApiClient) => {
    await ctx.chat.sendChatMessage(
      userId,
      top3
        .map(
          (user, index) =>
            `${index + 1}. @${user[1].user} - ${user[1].pieces} pieces`
        )
        .join(" | "),
      { replyParentMessageId: message.id }
    );
  });
}