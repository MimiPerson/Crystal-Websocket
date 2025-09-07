import { EventSubChannelChatMessageEvent } from "@twurple/eventsub-base";
import { TwitchClass, userId } from "../../core";
import { parseCommandVars } from "../../utils/commands/parseCommandVars";
import { readJSON } from "../../utils/data/readJSON";
import { ChatCommandOLD } from "../../types/chatCommands";
import { ChatClient } from "@twurple/chat";
interface TimerData {
    name: string,
    time: number,
    commandRef: string | null,
    message: string,
    chatLines: number
}

const setTimers: {
    [key: string]: Timer
} = {};

class Timer {
    private timer: NodeJS.Timeout | null = null
    public chatLines: number
    public waiting: boolean = false
    public timerData: TimerData
    public chatClient: ChatClient


    constructor(
        chatLines: number,
        timerData: TimerData,
        chatClient: ChatClient
    ) {
        this.chatLines = chatLines
        this.timerData = timerData
        this.waiting = false
        this.chatClient = chatClient

        this.startTimer()

    }
    private async startTimer() {
        this.timer = setTimeout(async () => {
            this.timer = null
            if (this.chatLines < this.timerData.chatLines) {
                this.waiting = true
                return
            }
            this.sendMessage()
        }, this.timerData.time * 1000)
    }
    public async incrementChatLines() {
        this.chatLines += 1
        if (this.waiting && this.chatLines >= this.timerData.chatLines) {
            this.sendMessage()
        }
    }
    public delete() {
        if (this.timer) {
            clearTimeout(this.timer)
            this.timer = null
        }
        delete setTimers[this.timerData.name]
    }

    public async sendMessage() {
        const isLive = await TwitchClass.getIsLive()
        console.log("Sending message", isLive)
        if (!isLive) return

        const parsedMessage = await parseCommandVars(this.timerData.message)

        this.chatClient.say("mimi_py", parsedMessage)
        this.chatLines = 0
        this.waiting = false
        this.startTimer()
    }
}
export async function stopTimers() {
    for (const timer of Object.values(setTimers)) {
        timer.delete()
    }
}
export async function startTimers() {
    console.log("Starting timers")
    const timers = await readJSON("./jsonFiles/Timers.json");
    const { chatClient, listener, apiClient } = await TwitchClass.getTwitchListeners()
    if (!chatClient || !listener || !apiClient) return

    for (const timer of timers) {
        const timerData = {
            name: timer.name,
            time: timer.time,
            commandRef: timer.commandRef,
            message: timer.message,
            chatLines: timer.chatLines
        }


        if (timerData.commandRef) {
            const chatCommands = await readJSON("./jsonFiles/chatCommands.json") as ChatCommandOLD[]
            const timerCommand = chatCommands.find((command: ChatCommandOLD) => command.command === timerData.commandRef)

            if (timerCommand) {
                timerData.message = timerCommand.message
            }

        }

        if (![timerData.name, timerData.message, timerData.time].some(value => value !== null)) continue



        setTimers[timerData.name] = new Timer(
            timerData.chatLines,
            timerData,
            chatClient
        )

    }


    listener.onStreamOffline(userId, async () => {
        stopTimers()
        await TwitchClass.setIsLive(false)
    })

    listener.onChannelChatMessage(userId, userId, (data: EventSubChannelChatMessageEvent) => {


        if (data.chatterId === userId.toString()) return
        for (const timer of Object.values(setTimers)) {
            timer.incrementChatLines()
        }

    })


}





