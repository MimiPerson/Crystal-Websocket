import { ChatMessage } from "@twurple/chat";
import { apiClient, TwitchClass, userId } from "../../../core";
import { HelixPrediction } from "@twurple/api";
import { BaseApiClient } from "@twurple/api/lib/client/BaseApiClient";

export function startDuel(message: ChatMessage) {
    const apiClient = TwitchClass.getTwitchListeners();

    const lockTime = (Number.parseInt(message.text.match(/!duel (\d+)/)?.[1] || "300"));
    const user = message.userInfo.displayName;
    const duel = new Duel(lockTime);


}


class Duel {
    public heads: number = 0;
    public tails: number = 0;
    public ended: boolean = false;
    public id: string = "";
    public prediction: HelixPrediction | null = null;
    public result: string | null = null;
    public ctx: BaseApiClient | null = null;
    public timer: NodeJS.Timeout | null = null;

    /**
     * 
     * @param lockTime default 300s
     * 
     */
    constructor(lockTime: number = 300) {
        apiClient.asUser(userId, async (ctx) => {
            const prediction = await ctx.predictions.createPrediction(userId, { title: "Heads or tails duel! GOOO!", outcomes: ["heads", "tails"], autoLockAfter: lockTime })
            this.ctx = ctx;
            this.id = prediction.id;
            this.prediction = prediction;
            this.startCountdown(lockTime)

        })

    }

    public readonly startCountdown = async (lockTime: number) => {
        this.timer = setTimeout(() => {
            this.startDuel()
        }, lockTime * 1000)
    }

    public readonly startDuel = async () => {
        try {
            const prediction = await this.ctx?.predictions?.getPredictionById(userId, this.id);
            if (prediction) {
                const [headsPoints, tailsPoints] = prediction.outcomes.map(outcome => outcome.totalChannelPoints) || [0, 0];
                const difference = headsPoints / tailsPoints
                if (difference < 0.5 || difference > 1.5) {
                    return this.cancelDuel("The duel was cancelled because the difference between heads and tails was too great.")
                }
            }
            const result = Math.random() > 0.5 ? "heads" : "tails";
            const outcome = this.prediction?.outcomes.find(outcome => outcome.title === result);
            this.result = result;
            this.ended = true;
            this.timer = null;
            await this.ctx?.predictions.resolvePrediction(userId, this.id, outcome?.id!)
            await this.ctx?.chat.sendChatMessage(userId, `The duel has ended and the result is ${result}!`)
        } catch (error) {
            console.error(error)
        }

    }

    public readonly endDuel = async () => { }

    public readonly cancelDuel = async (message: string) => {
        try {
            await this.ctx?.predictions.cancelPrediction(userId, this.id)
            await this.ctx?.chat.sendChatMessage(userId, message)

        } catch (error) {
            console.error(error)
        }

    }
}