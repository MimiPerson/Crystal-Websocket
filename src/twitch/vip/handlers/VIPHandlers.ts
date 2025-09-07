import {
  ChatCommunitySubInfo,
  ChatSubExtendInfo,
  ChatSubGiftInfo,
  ChatSubInfo,
  UserNotice,
} from "@twurple/chat";
import { EventSubChannelCheerEvent } from "@twurple/eventsub-base";
import { promises as fs } from "fs";
import { updateVips } from "../updateVIPs";
import { DailyData } from "../../../types/dailyData";
import { saveJSON } from "../../../utils/data/saveJSON";
import { readJSON } from "../../../utils/data/readJSON";

const VIP_LIST_PATH = "./jsonFiles/dailyData.json";
const DEBUG_FILE_PATH = "./debug.txt";




export async function handleSubs(
  eventType: string,
  channel: string,
  user: string,
  subInfo:
    | ChatSubInfo
    | ChatSubExtendInfo
    | ChatSubGiftInfo
    | ChatCommunitySubInfo,
  msg: UserNotice
): Promise<void> {
  try {
    const dailyData = await readJSON(VIP_LIST_PATH) as DailyData;

    if (eventType === "onSubGift") {
      const giftInfo = subInfo as ChatSubGiftInfo;
      await console.debug(eventType, user, giftInfo.gifterGiftCount);
    }

    if (eventType === "onCommunitySub") {
      const communityInfo = subInfo as ChatCommunitySubInfo;
      await console.debug(eventType, user, communityInfo.count);

      const totalGifted =
        (communityInfo.gifterGiftCount || 0) + communityInfo.count;
      if (totalGifted > (dailyData.vipList.gift.count || 0)) {
        dailyData.vipList.gift = {
          name: user,
          user_id: msg.userInfo.userId,
          count: totalGifted,
        };
        await saveJSON(VIP_LIST_PATH, dailyData, "VIPHandlers.ts line 51");
        await updateVips();
      }
    }

    if (dailyData.vipList.sub.name === "null") {
      dailyData.vipList.sub = {
        name: user,
        user_id: msg.userInfo.userId,
      };

      await saveJSON(VIP_LIST_PATH, dailyData, "VIPHandlers.ts line 62");
      await updateVips();
    }
  } catch (error) {
    console.error("Error in handleSubs:", error);
    throw error;
  }
}

export async function handleBits(event: EventSubChannelCheerEvent) {
  if (event.isAnonymous) return;

  try {
    const dailyData: DailyData = await readJSON(VIP_LIST_PATH) as DailyData;
    if (!dailyData?.data?.cheers) return;

    const user = await event.getUser();
    if (!user || !event.userId) return;

    let userIndex = dailyData.data.cheers.findIndex(
      (cheer) => cheer.user_id === event.userId
    );

    if (userIndex === -1) {
      dailyData.data.cheers.push({
        user_id: event.userId,
        name: user.displayName,
        count: event.bits,
      });
      userIndex = dailyData.data.cheers.length - 1;
    } else {
      dailyData.data.cheers[userIndex].count =
        (dailyData.data.cheers[userIndex].count || 0) + event.bits;
    }

    const currentCount = dailyData.data.cheers[userIndex].count || 0;
    if (currentCount > (dailyData.vipList.bits.count || 0)) {
      dailyData.vipList.bits = {
        name: user.displayName,
        user_id: event.userId,
        count: currentCount,
      };
      dailyData.data.date = new Date(Date.now());
      await saveJSON(VIP_LIST_PATH, dailyData, "VIPHandlers.ts line 107");
      await updateVips();
    }
  } catch (error) {
    console.error("Error in handleBits:", error);
  }
}
