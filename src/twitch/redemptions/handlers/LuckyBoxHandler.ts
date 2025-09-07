import { type EventSubChannelRedemptionAddEvent } from "@twurple/eventsub-base/lib/events/EventSubChannelRedemptionAddEvent";
import { TwitchClass, userId } from "../../../core";
import { promises } from "fs";
import { ApiClient } from "@twurple/api";
import { saveJSON } from "../../../utils/data/saveJSON";
import { readJSON } from "../../../utils/data/readJSON";

interface Rewards {
  chances: { name: string; chance: number; active: boolean }[];
  keys: KeyReward[];
  random: RandomReward[];
}

interface RandomReward {
  name: string;
  dm: string;
}

interface KeyReward {
  name: string;
  dm: string;
  key: string;
  redeemed: boolean;
  redeemedBy: string | null;
}

export async function luckyBoxHandler(data: EventSubChannelRedemptionAddEvent) {
  const { chatClient, apiClient } = await TwitchClass.getTwitchListeners();
  if (!chatClient || !apiClient) return;

  const user = data.userDisplayName;
  const rewards = await readJSON("./jsonFiles/rewards.json") as Rewards;

  const chances = rewards.chances.filter(chance => chance.active);
  const unredeemedKeys = rewards.keys.filter(key => !key.redeemed);
  if (!rewards || !chances || !unredeemedKeys) return;


  const { finalReward, rewardName, finalDM } = determineReward(chances, unredeemedKeys, user, rewards);

  await sendRewardMessages(apiClient, user, rewardName, finalDM, data.rewardId, data.userId, unredeemedKeys, rewards, data);
  await saveJSON("./jsonFiles/rewards.json", rewards, "LuckyBoxHandler.ts line 37");

}

function determineReward(
  chances: { name: string; chance: number; active: boolean }[],
  unredeemedKeys: KeyReward[],
  user: string,
  rewards: Rewards
) {
  const rewardChances = chances.reduce((acc, curr) => acc + curr.chance, 0);
  const pull = Math.floor(Math.random() * rewardChances);

  let currentSum = 0;
  let finalReward: KeyReward | RandomReward | null = null;
  let rewardName = "";
  let finalDM = "";

  for (const chance of chances) {
    currentSum += chance.chance;
    if (pull >= currentSum) continue;

    rewardName = chance.name;

    switch (chance.name) {
      case 'key':
        if (unredeemedKeys.length > 0) {
          finalReward = unredeemedKeys[Math.floor(Math.random() * unredeemedKeys.length)];
          (finalReward as KeyReward).redeemed = true;
          (finalReward as KeyReward).redeemedBy = user;
          unredeemedKeys.splice(unredeemedKeys.indexOf(finalReward as KeyReward), 1);
          finalDM = (finalReward as KeyReward).dm
            .replace("$key$", (finalReward as KeyReward).key)
            .replace("%user%", user);
        }
        if (unredeemedKeys.length === 0) {
          chance.active = false;
        }
        break;

      case 'random':
        finalReward = rewards?.random[Math.floor(Math.random() * rewards.random.length)];
        finalDM = finalReward?.dm || "";
        break;

      case 'nothing':
        finalDM = 'sorry %user% you got nothing this time T.T';
        break;
    }
    break;
  }

  finalDM = finalDM.replace("%user%", user).replace("%key%", (finalReward as KeyReward)?.key || "");
  return { finalReward, rewardName, finalDM };
}

async function sendRewardMessages(
  apiClient: ApiClient,
  user: string,
  rewardName: string,
  finalDM: string,
  rewardId: string,
  userID: string,
  unredeemedKeys: KeyReward[],
  rewards: Rewards,
  redemption: EventSubChannelRedemptionAddEvent
) {
  const chatReplies = {
    key: `@${user}, got a game key! please check your whispers for it <3`,
    random: `@${user}, got something random! please check your whispers for it <3`,
    nothing: `@${user}, Sorry you got nothing this time T.T`
  };
  try {
    await apiClient.asUser(userId, async (ctx) => {
      await ctx.chat.sendChatMessage(userId, chatReplies[rewardName as keyof typeof chatReplies]);

      if (rewardName === 'key') {
        await ctx.channelPoints.updateCustomReward(userId, rewardId, {
          prompt: `Game key: 5% (${unredeemedKeys.length} keys remaining) Random: 25% (${rewards.random.length} rewards remaining) Nothing: 70%`
        });
      }
      if (rewardName === 'random') {
        await redemption.updateStatus("CANCELED");
      }

      if (rewardName !== 'nothing') {
        await ctx.whispers.sendWhisper(userId, userID, finalDM);

      }
    });
  } catch (error) {
    console.log(error)
  }

}
export async function updateRewards() {
  const rewardId = "77dd98c4-a6de-4b85-bd86-b2a72bdba0d3"
  const rewards = await readJSON("./jsonFiles/rewards.json") as Rewards;
  const chances = rewards.chances.filter(chance => chance.active);
  const unredeemedKeys = rewards.keys.filter(key => !key.redeemed);
  const apiClient = (await TwitchClass.getTwitchListeners()).apiClient;

  apiClient.asUser(userId, async (ctx) => {
    await ctx.channelPoints.updateCustomReward(userId, rewardId, {
      prompt: `Game key: ${chances[0] && chances[0].chance || 0}% (${unredeemedKeys.length} keys remaining) Random: ${chances[1] && chances[1].chance || 0}% Nothing: ${chances[2] && chances[2].chance || 0}%`
    });
  });
}
