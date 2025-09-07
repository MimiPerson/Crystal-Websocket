import { ChatMessage } from "@twurple/chat";
import { readJSON } from "../../../utils/data/readJSON";
import { ChatCommand } from "../../../types/chatCommands";
import { log } from "../../../core/logger";
import { TwitchClass } from "../../../core";
import { parseCommandVars } from "../../../utils/commands/parseCommandVars";

export async function commandHandler(message: ChatMessage) {


    const command = message.text.split(" ")[0].toLowerCase();
    const commands = await readJSON("./jsonFiles/chatCommands.json") as ChatCommand[]
    const commandData = commands.find((c: any) => c.command === command || c.aliases?.includes(command));
    if (!commandData) return

    const timeout = commandData.timeout * 1000

    if (commandData.functionName && commandData.functionPath) {
        const functionData = await import(commandData.functionPath)
        if (!functionData) return
        try {
            return await functionData[commandData.functionName](message, commandData)
        } catch (error) {
            log.error("Error executing command", { error, command: commandData.name })
        }
    }
    if (commandData.message) {
        const chatClient = (await TwitchClass.getTwitchListeners()).chatClient
        return await chatClient?.say("mimi_py", await parseCommandVars(commandData.message), { replyTo: message })
    }




}