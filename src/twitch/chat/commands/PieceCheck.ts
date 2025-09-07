import { TwitchClass } from "../../../core";
import { User } from "../../../types/userData";
import { readJSON } from "../../../utils/data/readJSON";


export async function pieceCheck(userID: string) {
    const userList = await readJSON("./jsonFiles/userList.json") as { [key: string]: User }
    const userData = userList[userID];


    const { apiClient, chatClient } = await TwitchClass.getTwitchListeners();
    if (!apiClient || !userData || !chatClient) return console.log(apiClient, userData, chatClient);


    return chatClient?.say("mimi_py", `@${userData.user} has ${userData.pieces} pieces!`);

}