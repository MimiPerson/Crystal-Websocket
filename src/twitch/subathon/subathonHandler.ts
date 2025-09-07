import {
    ChatCommunitySubInfo,
    ChatSubExtendInfo,
    ChatSubGiftInfo,
    ChatSubInfo,
    UserNotice,
} from "@twurple/chat";
import { EventSubChannelCheerEvent } from "@twurple/eventsub-base";
import { relayMessage } from "../../integrations/websocket/websocket";
import { saveJSON } from "../../utils/data/saveJSON";
import { readJSON } from "../../utils/data/readJSON";

interface SubathonHistory {
    type: string;
    user: string;
    count: number;
    time: number;
}

interface SubathonData {
    subathonTimer: number;
    subathonTotal: number;
    latestObject: SubathonHistory;
    subathonHistory: SubathonHistory[];
    rewardTimes: {
        "1000": number;
        "2000": number;
        "3000": number;
        bits100: number;
    }
};

let subathonData: SubathonData | null = null;

async function subathonInit() {
    subathonData = await readJSON("src/SubathonData/subathonData.json") as SubathonData;
    if (!subathonData) return console.error("Subathon data not found");
}
async function subathonSave() {
    await saveJSON("src/SubathonData/subathonData.json", subathonData, "subathonHandler.ts line 40");
}

async function subathonTimer() {

    await subathonInit();
    if (!subathonData) return console.error("Subathon data not found");

    const secondsInterval = setInterval(async () => {
        if (!subathonData) await subathonInit();

        if (!subathonData?.subathonTimer) {
            await subathonInit();
            subathonData!.subathonTimer = subathonData!.subathonTimer || 0;
            subathonData!.subathonTotal = subathonData!.subathonTotal || 0;
            relayMessage("subathon.update", subathonData);

        }
        subathonData!.subathonTimer -= 1;

        relayMessage("subathon.update", subathonData);
        if (subathonData!.subathonTimer <= 0) {
            clearInterval(secondsInterval);
            clearInterval(fiveMinuteInterval);
            return await subathonSave();
        }

    }, 1000);

    const fiveMinuteInterval = setInterval(async () => {
        if (!subathonData) await subathonInit();

        console.log("saving subathon data");
        await subathonSave();
        relayMessage("subathon.update", subathonData);
    }, 1000 * 60 * 5);

}

subathonTimer();


export async function subathonHandleSubs(
    eventType: string,
    _channel: string,
    _user: string,
    subInfo:
        | ChatSubInfo
        | ChatSubExtendInfo
        | ChatSubGiftInfo
        | ChatCommunitySubInfo,
    _msg: UserNotice
): Promise<void> {
    try {
        await subathonInit();
        if (!subathonData) return console.error("Subathon data not found");



        if (eventType === "onSubGift") {
            const giftInfo = subInfo as ChatSubGiftInfo;

            const timeAdded = subathonData.rewardTimes[giftInfo.plan as keyof typeof subathonData.rewardTimes]
            const subObject = {
                type: `T${giftInfo.plan.replace("000", "")} SubGift`,
                user: giftInfo.gifter || "Anonymous",
                count: 1,
                time: timeAdded
            }
            subathonData.subathonHistory.push(subObject);
            subathonData.latestObject = subObject;

            subathonData.subathonTotal += timeAdded;
            subathonData.subathonTimer += timeAdded;

        }

        if (eventType === "onCommunitySub") {
            const communityInfo = subInfo as ChatCommunitySubInfo;

            const timeAdded = subathonData.rewardTimes[communityInfo.plan as keyof typeof subathonData.rewardTimes] * (communityInfo.count || 1);
            const subObject = {
                type: `T${communityInfo.plan.replace("000", "")} SubGift `,
                user: communityInfo.gifter || "Anonymous",
                count: communityInfo.count || 1,
                time: timeAdded
            }
            subathonData.subathonHistory.push(subObject);
            subathonData.latestObject = subObject;

            subathonData.subathonTotal += timeAdded;
            subathonData.subathonTimer += timeAdded;
        }

        relayMessage("subathon.ad", subathonData);
        return await subathonSave();

    } catch (error) {
        console.error("Error in handleSubs:", error);
        throw error;
    }
}

export async function subathonHandleBits(event: EventSubChannelCheerEvent) {

    try {
        const user = await event.getUser();
        await subathonInit();

        if (!subathonData) return console.error("Subathon data not found");
        const bits = event.bits / 100;

        if (!(bits >= 1)) return;
        const timeAdded = subathonData.rewardTimes.bits100 * (bits);
        const subObject = {
            type: `Bits ${event.bits}`,
            user: user?.displayName || "Anonymous",
            count: event.bits,
            time: timeAdded
        }
        subathonData.subathonHistory.push(subObject);
        subathonData.latestObject = subObject;

        subathonData.subathonTotal += timeAdded;

        subathonData.subathonTimer += timeAdded;
        return await subathonSave();

    } catch (error) {
        console.error("Error in handleBits:", error);
    }
}


