import { promises as fs } from "fs";
import type {
  BaseApiClient,
  HelixModerator,
  HelixUserRelation,
} from "@twurple/api";
import { DailyData, VIPList } from "../../types/dailyData";
import { TwitchClass, userId } from "../../core";
import { readJSON } from "../../utils/data/readJSON";

/**
 * Main function to update VIPs in the Twitch channel
 * Loads daily data, extracts valid VIP IDs, and updates Twitch VIPs
 */
export async function updateVips(): Promise<void> {
  try {
    const dailyData = await loadDailyData();
    const validVipIds = extractValidVipIds(dailyData.vipList);
    await updateTwitchVips(validVipIds);
  } catch (err) {
    console.error("Error in updateVips:", err);
  }
}

/**
 * Loads VIP data from the daily data JSON file
 */
async function loadDailyData(): Promise<DailyData> {
  const data = await readJSON("./jsonFiles/dailyData.json");
  return data as DailyData;
}

/**
 * Extracts valid VIP IDs from the VIP list, filtering out invalid entries (user_id = "0")
 */
function extractValidVipIds(vipList: VIPList): string[] {
  return Object.values(vipList)
    .map((value) => (value.user_id !== "0" ? value.user_id : null))
    .filter((id): id is string => id !== null);
}

/**
 * Updates Twitch VIPs using the Twitch API
 * Manages the addition and removal of VIPs based on the current state
 */
async function updateTwitchVips(vips: string[]): Promise<void> {
  const { apiClient } = await TwitchClass.getTwitchListeners();

  await apiClient.asUser(userId, async (ctx: BaseApiClient) => {
    try {
      // Fetch current VIPs and moderators
      const currentVips = await getCurrentVips(ctx);
      const moderators = await getModerators(ctx);

      // Calculate required changes and process them
      const vipChanges = calculateVipChanges(vips, currentVips, moderators);
      vipChanges.toAdd = vipChanges.toAdd.filter((v, i, arr) => arr.indexOf(v) === i)
      await processVipChanges(ctx, vipChanges);
    } catch (err) {
      console.error("Error managing VIPs:", err);
    }
  });
}

/**
 * Retrieves current VIPs from the Twitch channel
 */
async function getCurrentVips(ctx: BaseApiClient) {
  const response = await ctx.channels.getVips(userId);
  return response.data.map((v: HelixUserRelation) => v.id);
}

/**
 * Retrieves current moderators from the Twitch channel
 */
async function getModerators(ctx: BaseApiClient) {
  const response = await ctx.moderation.getModerators(userId);
  return response.data.map((m: HelixModerator) => m.userId);
}

interface VipChanges {
  toAdd: string[]; // VIPs to be added
  toRemove: string[]; // VIPs to be removed
}

/**
 * Calculates which VIPs need to be added or removed
 * Excludes moderators from being added as VIPs
 */
function calculateVipChanges(
  newVips: string[],
  currentVips: string[],
  moderators: string[]
): VipChanges {
  // Remove duplicates from the new VIP list
  const uniqueNewVips = Array.from(new Set(newVips));

  const correctedVips = uniqueNewVips.filter((v) => currentVips.includes(v));

  return {
    toAdd: uniqueNewVips.filter(
      (v) => !currentVips.includes(v) && !moderators.includes(v)
    ),
    toRemove: currentVips.filter((v) => !correctedVips.includes(v)),
  };
}

/**
 * Processes VIP changes by adding and removing VIPs through the Twitch API
 */
async function processVipChanges(
  ctx: BaseApiClient,
  changes: VipChanges
): Promise<void> {
  // Remove VIPs first
  for (const vip of changes.toRemove) {
    try {
      await ctx.channels.removeVip(userId, vip);
    } catch (err) {
      console.error(`Error removing VIP ${vip}:`, err);
    }
  }

  // Then add new VIPs
  for (const vip of changes.toAdd) {
    try {
      await ctx.channels.addVip(userId, vip);
    } catch (err) {
      console.error(`Error adding VIP ${vip}:`, err);
    }
  }
}
