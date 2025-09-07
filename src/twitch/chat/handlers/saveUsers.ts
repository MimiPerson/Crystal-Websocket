import { ChatMessage } from "@twurple/chat";
import { saveJSON } from "../../../utils/data/saveJSON";
import { readJSON } from "../../../utils/data/readJSON";

export async function saveUser(user: string, msg: ChatMessage) {

    const userList: { latestChatter: { user: string, Id: string }, chatters: { user: string, Id: string }[] } = await readJSON("./jsonFiles/chatters.json") as { latestChatter: { user: string, Id: string }, chatters: { user: string, Id: string }[] };

    if (!userList.chatters.find(u => u.user == user)) {
        userList.chatters.push({ user: user, Id: msg.userInfo.userId })
        userList.latestChatter = { user: user, Id: msg.userInfo.userId }
    }

    await saveJSON("./jsonFiles/chatters.json", userList, "saveUsers.ts line 14");
}
export async function resetUsers() {
    const userList: { latestChatter: { user: string, Id: string }, chatters: { user: string, Id: string }[] } = await readJSON("./jsonFiles/chatters.json") as { latestChatter: { user: string, Id: string }, chatters: { user: string, Id: string }[] };
    userList.chatters = [];
    userList.latestChatter = { user: "", Id: "" }
    await saveJSON("./jsonFiles/chatters.json", userList, "saveUsers.ts line 20");
}