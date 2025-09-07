import { ChatMessage } from "@twurple/chat";
import { TwitchClass, userId } from "../../../core";

export async function bottomCheck(message: ChatMessage) {
  const {chatClient, apiClient} = await TwitchClass.getTwitchListeners()
    const runs = [(Math.random()), (Math.random()), (Math.random())]
    const bottomPercent = Math.floor(Math.max(...runs) * 100)

 const user = message.userInfo.displayName
  apiClient.asUser(userId, async (ctx) => {
    ctx.chat.sendChatMessage(userId,`@${user}, is ${bottomPercent}% a bottom MarinHehe`, {replyParentMessageId: message.id})
  })
  
}