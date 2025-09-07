import { ChatMessage } from "@twurple/chat";
import { TwitchClass } from "../../../core";

export async function dice(message: ChatMessage) {
    const { chatClient } = await TwitchClass.getTwitchListeners()
    const args = message.text.toLowerCase().replace("!d", "").split(" ")
    const number = parseInt(args[0])
    const dice = isNaN(parseInt(args[1])) ? 1 : parseInt(args[1])

    if (isNaN(number)) {
        const reply = `Invalid number: ${args[0]}`
        chatClient?.say("mimi_py", reply, { replyTo: message.id });
        return
    }
    const rolls = []
    for (let i = 0; i < dice; i++) {
        const roll = Math.floor(Math.random() * number) + 1;
        rolls.push(roll)
    }

    const total = rolls.reduce((acc, roll) => acc + roll, 0)
    const reply = `${total > (number * dice) * 0.5 ? `vaporeonBongo ` : ` stitchcry `} ${total} / ${number * dice}`

    chatClient?.say("mimi_py", reply, { replyTo: message.id });
}
