
import { TwitchClass, userId } from "../../../core";
import { shoutout as handleShoutoutCommand } from "../../../twitch/chat/commands/Shoutout";
import { readJSON } from "../../../utils/data/readJSON";

export async function shoutout(t: string) {


    const { apiClient } = await TwitchClass.getTwitchListeners()

    const { latestChatter }: { latestChatter: { user: string, Id: string }, chatters: { user: string, Id: string }[] } = await readJSON("./jsonFiles/chatters.json") as { latestChatter: { user: string, Id: string }, chatters: { user: string, Id: string }[] };

    apiClient?.asUser(userId, async (ctx) => {
        const user = await ctx.users.getUserByName(latestChatter.user)
        const stream = await ctx.channels.getChannelInfoById(latestChatter.Id)
        if (!stream || !user) return console.log("user or stream not found")

        handleShoutoutCommand(stream, user, ctx)

    })




}