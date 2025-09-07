import { promises } from "fs";
import { SongList } from "../../redemptions/handlers/SongRequestHandler";
import { TwitchClass } from "../../../core";
import { ChatMessage } from "@twurple/chat";
import { readJSON } from "../../../utils/data/readJSON";

export async function songCheck(message: ChatMessage) {
    const { chatClient } = await TwitchClass.getTwitchListeners()

    const songList = await readJSON("./jsonFiles/songList.json")

    if (songList && songList.currentSong && chatClient) {
        chatClient.say("mimi_py", songList.currentSong.songUrl, { replyTo: message.id })
    }
}