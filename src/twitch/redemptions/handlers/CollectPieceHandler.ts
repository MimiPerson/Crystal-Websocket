import { EventSubChannelRedemptionAddEvent } from "@twurple/eventsub-base/lib/events/EventSubChannelRedemptionAddEvent";
import type { BaseApiClient } from "@twurple/api";
import { promises } from "fs";
import { TwitchClass, userId } from "../../../core";
import { User } from "../../../types/userData";
import { saveJSON } from "../../../utils/data/saveJSON";
import { readJSON } from "../../../utils/data/readJSON";

export async function collectPieceHandler(data: EventSubChannelRedemptionAddEvent) {
    const { chatClient, apiClient } = await TwitchClass.getTwitchListeners();
    if (!chatClient || !apiClient) {
        return console.log("Twitch clients not initialized");
    }

    let userList: { [key: string]: User } = {};
    try {
        const fileContent = await readJSON("./jsonFiles/userList.json");
        if (fileContent) {
            userList = fileContent as { [key: string]: User };
        }
    } catch (error) {
        console.log("Creating new userList file");
    }

    if (userList[data.userId]) {
        userList[data.userId].pieces += 1;
        userList[data.userId].user = data.userDisplayName;
    } else {
        const result = await apiClient.asUser(userId, async (ctx: BaseApiClient) => {
            const user = await ctx.users.getUserById(data.userId);
            if (!user) return null;

            const broadcaster = await ctx.users.getUserById(userId);
            const isModerator = await ctx.moderation.checkUserMod(userId, data.userId);
            const isFollowing = await broadcaster?.isFollowedBy(data.userId);

            return { user, isModerator, isFollowing };
        });

        if (!result?.user) {
            return console.log("User not found:", data.userId);
        }

        userList[data.userId] = {
            UID: data.userId,
            user: result.user.name,
            broadcasterType: result.user.broadcasterType,
            creationDate: result.user.creationDate,
            description: result.user.description,
            firstStreak: 0,
            firstHighScore: 0,
            firstVip: false,
            isFollowed: result.isFollowing ?? false,
            isModerator: result.isModerator ?? false,
            pieces: 1
        };
    }

    try {
        await saveJSON('./jsonFiles/userList.json', userList, "CollectPieceHandler.ts line 58");

        const userData = userList[data.userId];
        const message = userData.pieces > 1
            ? `${userData.user} collected a piece! they now have ${userData.pieces} pieces! aren't they awesome? <3`
            : `${userData.user} collected their first piece! I hope they treasure it <3`;

        await chatClient.say('mimi_py', message);
    } catch (error) {
        console.error("Failed to save user data or send message:", error);
    }
}

export async function updateUserData() {
    const { chatClient, apiClient } = await TwitchClass.getTwitchListeners();
    if (!chatClient || !apiClient) {
        return console.log("Twitch clients not initialized");
    }

    let userList: { [key: string]: User } = {};
    try {
        const fileContent = await readJSON("./jsonFiles/userList.json");
        if (fileContent) {
            userList = fileContent as { [key: string]: User };
        }
    } catch (error) {
        console.log("Creating new userList file");
    }

    try {
        const pieces = await readJSON('./jsonFiles/collectorList.json') as Array<[string, number]>;

        await Promise.all(pieces.map(async (piece) => {
            const result = await apiClient.asUser(userId, async (ctx: BaseApiClient) => {
                const user = await ctx.users.getUserByName(piece[0]);
                if (!user) return null;

                const broadcaster = await ctx.users.getUserById(userId);
                const isModerator = await ctx.moderation.checkUserMod(userId, user.id);
                const isFollowing = await broadcaster?.isFollowedBy(user.id);

                return { user, isModerator, isFollowing };
            });

            if (!result?.user) {
                console.log("User not found:", piece[0]);
                return;
            }

            if (!userList[result.user.id]) {
                userList[result.user.id] = {
                    UID: result.user.id,
                    user: result.user.name,
                    broadcasterType: result.user.broadcasterType,
                    creationDate: result.user.creationDate,
                    description: result.user.description,
                    firstStreak: 0,
                    firstHighScore: 0,
                    firstVip: false,
                    isFollowed: result.isFollowing ?? false,
                    isModerator: result.isModerator ?? false,
                    pieces: piece[1]
                };
            } else {
                userList[result.user.id].pieces = piece[1];
            }
        }));

        await saveJSON('./jsonFiles/userList.json', userList, "CollectPieceHandler.ts line 126");
        console.log("User data updated successfully");
    } catch (error) {
        console.error("Failed to update user data:", error);
    }
}
