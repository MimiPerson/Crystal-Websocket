import { ChatMessage } from "@twurple/chat";
import { TwitchClass } from "../../../core";
import { readJSON } from "../../../utils/data/readJSON";
import { saveJSON } from "../../../utils/data/saveJSON";

export async function alyx(message: ChatMessage
) {
    if (message.userInfo.userId !== "527772805") return;
    const alyxQuotes = await readJSON("./jsonFiles/alyxQuotes.json") as string[]
    const { chatClient } = await TwitchClass.getTwitchListeners()
    const [_, ...args] = message.text.split(" ")

    if (args.length > 0) {
        const quote = args.join(" ").trim()
        alyxQuotes.push(quote)
        await saveJSON("./jsonFiles/alyxQuotes.json", alyxQuotes)
        return await chatClient?.say("mimi_py", `Added quote: ${quote}`)
    }

    return await chatClient?.say("mimi_py", alyxQuotes[Math.floor(Math.random() * alyxQuotes.length)])
}