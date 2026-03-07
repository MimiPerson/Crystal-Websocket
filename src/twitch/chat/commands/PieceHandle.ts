import { ChatMessage } from "@twurple/chat";
import { readJSON } from "../../../utils/data/readJSON";
import { User } from "../../../types/userData";
import { TwitchClass, userId } from "../../../core";
import { saveJSON } from "../../../utils/data/saveJSON";


export async function pieceUpdate(message: ChatMessage) {
    const isAdmin = await message.userInfo.isBroadcaster || await message.userInfo.isMod;
    if (!isAdmin) return;
    const { chatClient, apiClient } = await TwitchClass.getTwitchListeners()
    if (!chatClient) return;
    const userList = await readJSON("./jsonFiles/userList.json") as { [key: string]: User }

    const [_, command, target, amount] = message.text.split(" ")
    if (!target || !amount || isNaN(parseInt(amount))) return chatClient.say("mimi_py", "Invalid command", { replyTo: message.id });
    const targetUser = await apiClient?.asUser(userId, async (ctx) => {
        return await ctx.users.getUserByName(target.replace("@", ""));
    })
    if (!targetUser) return chatClient.say("mimi_py", "User not found", { replyTo: message.id });


    const amountInt = parseInt(amount);
    switch (command) {
        case "add":
            userList[targetUser.id].pieces += amountInt;
            break;
        case "remove":
            userList[targetUser.id].pieces -= amountInt;
            break;
        case "set":
            userList[targetUser.id].pieces = amountInt;
            break;
        default:
            return chatClient.say("mimi_py", `Invalid command: ${command}`, { replyTo: message.id });
    }
    await saveJSON("./jsonFiles/userList.json", userList, "PieceHandle.ts line 33");

    return chatClient.say("mimi_py", `Successfully ${command === "add" ? "added" : command === "remove" ? "removed" : "set"} ${amountInt} pieces ${target} currently has ${userList[targetUser.id].pieces} pieces`, { replyTo: message.id });

}