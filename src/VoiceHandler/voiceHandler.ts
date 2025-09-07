import { TwitchClass } from "../core";
import { readJSON } from "../utils/data/readJSON";
const triggerWord = ["crystal", "cristel"]
interface VoiceCommand {
    name: string
    function: string
    voiceCommandAliases: string[]
    functionPath: string
    functionName: string
    functionArgs?: string[]
}

async function dynamicImport(path: string, functionName: string) {
    const module = await import(path)
    return module[functionName]
}

export async function voiceHandler(message: string) {
    await TwitchClass.getTwitchListeners()

    let text = message
    const foundTriggerWord = triggerWord.find(word => text.toLowerCase().includes(word.toLowerCase()))
    if (foundTriggerWord) {
        console.debug({ type: "foundTriggerWord", data: foundTriggerWord });
        text = text.slice(text.indexOf(foundTriggerWord) + foundTriggerWord.length + 1).trim()
        const voiceCommands: VoiceCommand[] = await readJSON("./jsonFiles/voiceCommands.json") as VoiceCommand[]

        for (const command of voiceCommands) {
            if (command.voiceCommandAliases.some(alias => text.toLowerCase().includes(alias.toLowerCase()))) {
                console.debug({ type: "VoiceCommand", data: command });
                try {
                    const importedFunction = await dynamicImport(command.functionPath, command.functionName)
                    importedFunction(text, command.functionArgs)
                    console.debug({ type: "FunctionImported", data: importedFunction });
                } catch (error: any) {
                    console.error("Error: ", error)
                    console.error(`Error importing function ${command.functionName} from ${command.functionPath}: ${error?.code}`)
                }
            }
        }
    }
}