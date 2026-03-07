import { type EventSubChannelRedemptionAddEvent } from "@twurple/eventsub-base/lib/events/EventSubChannelRedemptionAddEvent";
import type { BaseApiClient } from "@twurple/api";

import { TwitchClass } from "../../../core";
import { updateVips } from "../updateVIPs";
import { User } from "../../../types/userData";
import { saveJSON } from "../../../utils/data/saveJSON";
import { readJSON } from "../../../utils/data/readJSON";
import { DailyData } from "../../../types/dailyData";



export async function firstRedeem(data: EventSubChannelRedemptionAddEvent) {
  const { chatClient, apiClient } = await TwitchClass.getTwitchListeners();
  if (!chatClient || !apiClient)
    return console.log("Twitch clients not initialized");
  let userList: { [key: string]: User } = {};
  try {
    const fileContent = await readJSON("./jsonFiles/userList.json");
    if (fileContent) {
      userList = fileContent as { [key: string]: User };
    }
  } catch (error) {
    // If file doesn't exist or is invalid, continue with empty userList
    console.log("Creating new userList file");
  }

  const user = data.userDisplayName;
  const channel = data.broadcasterName;
  const userID = data.userId;
  const broadcasterID = data.broadcasterId;
  const userData = await data.getUser();

  const [isFollowed, isModerator] = await apiClient.asUser(
    broadcasterID,
    async (ctx: BaseApiClient) => {
      let isModerator = await ctx.moderation.checkUserMod(
        broadcasterID,
        userID
      );
      isModerator = broadcasterID === userID ? true : isModerator;
      const broadcaster = await ctx.users.getUserById(broadcasterID);
      const isFollowed = (await broadcaster?.isFollowedBy(userID)) ?? false;
      return [isFollowed, isModerator];
    }
  );
  // Initialize user if they don't exist
  if (!userList[userID]) {
    userList[userID] = {
      UID: userID,
      user: user,
      broadcasterType: userData.broadcasterType,
      creationDate: userData.creationDate,
      description: userData.description,
      firstStreak: 0,
      firstHighScore: 0,
      firstVip: false,
      isFollowed: isFollowed,
      isModerator: isModerator,
      pieces: 0
    };
  }

  userList[userID].user = user;
  // Find previous streak holder
  let previousStreak: User = new User();
  Object.values(userList).forEach(async (user: User) => {
    if (user.firstVip) {
      userList[user.UID].firstVip = false;
    }

    if (user.firstStreak > 0 && user.UID !== userID) {
      previousStreak = Object.assign({}, user);
      user.firstStreak = 0;
    }
  });

  userList[userID].firstStreak += 1;

  userList[userID].firstVip = true;

  // Handle streak logic
  if (previousStreak.UID != "") {
    chatClient.action(
      channel,
      `wow you just ended @${previousStreak.user}'s First streak of (${previousStreak.firstStreak
      }) T.T Good job @${user} ! >:3 (${userList[userID].firstStreak}) ${isModerator ? "" : "Enjoy the VIP <3"
      }`
    );
  }
  // Update high score
  else if (userList[userID].firstStreak > userList[userID].firstHighScore) {
    userList[userID].firstHighScore = userList[userID].firstStreak;
    chatClient.action(
      channel,
      `woah @${user} you just reached a new high score of (${userList[userID].firstStreak
      }) first streaks >:3 ${isModerator ? "" : "Enjoy the VIP <3"}`
    );
  } else {
    chatClient.action(
      channel,
      `Hi @${user}, ${isModerator ? "♥~" : "you are VIP this time~ ♥ "} :3 (${userList[userID].firstStreak
      } streak) `
    );
  }
  await readJSON("./jsonFiles/dailyData.json").then(async (data) => {
    const dailyData = data as DailyData;
    if (!dailyData) return;

    dailyData.vipList.first = { user_id: userID, name: user };
    await saveJSON("./jsonFiles/dailyData.json", dailyData, "FirstRedeem.ts line 109");
  });

  await saveJSON("./jsonFiles/userList.json", userList, "FirstRedeem.ts line 112");
  updateVips();
}
