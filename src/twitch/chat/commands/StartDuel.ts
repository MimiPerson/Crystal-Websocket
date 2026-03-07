import { ChatMessage } from "@twurple/chat";
import type {
  ApiClient,
  BaseApiClient,
  HelixPrediction,
  HelixPredictionOutcome,
} from "@twurple/api";
import { TwitchClass, userId } from "../../../core";

export async function startDuel(message: ChatMessage) {
  const { apiClient } = await TwitchClass.getTwitchListeners();

  const lockTime = Number.parseInt(
    message.text.match(/!duel (\d+)/)?.[1] ?? "300",
    10
  );

  new Duel(apiClient, lockTime);
}

class Duel {
  public heads = 0;
  public tails = 0;
  public ended = false;
  public id = "";
  public prediction: HelixPrediction | null = null;
  public result: string | null = null;
  public ctx: BaseApiClient | null = null;
  public timer: NodeJS.Timeout | null = null;

  constructor(private readonly apiClient: ApiClient, lockTime: number = 300) {
    void this.initialize(lockTime);
  }

  private readonly initialize = async (lockTime: number) => {
    await this.apiClient.asUser(userId, async (ctx: BaseApiClient) => {
      const prediction = await ctx.predictions.createPrediction(userId, {
        title: "Heads or tails duel! GOOO!",
        outcomes: ["heads", "tails"],
        autoLockAfter: lockTime,
      });
      this.ctx = ctx;
      this.id = prediction.id;
      this.prediction = prediction;
      await this.startCountdown(lockTime);
    });
  };

  public readonly startCountdown = async (lockTime: number) => {
    this.timer = setTimeout(() => {
      void this.startDuel();
    }, lockTime * 1000);
  };

  public readonly startDuel = async () => {
    try {
      const prediction = await this.ctx?.predictions.getPredictionById(
        userId,
        this.id
      );
      if (prediction) {
        const [headsPoints, tailsPoints] =
          prediction.outcomes.map(
            (outcome: HelixPredictionOutcome) => outcome.totalChannelPoints
          ) ?? [0, 0];
        const difference =
          tailsPoints === 0 ? Infinity : headsPoints / tailsPoints;
        if (difference < 0.5 || difference > 1.5) {
          return this.cancelDuel(
            "The duel was cancelled because the difference between heads and tails was too great."
          );
        }
      }
      const result = Math.random() > 0.5 ? "heads" : "tails";
      const outcome = this.prediction?.outcomes.find(
        (item: HelixPredictionOutcome) => item.title === result
      );
      this.result = result;
      this.ended = true;
      this.timer = null;
      if (outcome?.id) {
        await this.ctx?.predictions.resolvePrediction(userId, this.id, outcome.id);
      }
      await this.ctx?.chat.sendChatMessage(
        userId,
        `The duel has ended and the result is ${result}!`
      );
    } catch (error) {
      console.error(error);
    }
  };

  public readonly endDuel = async () => {};

  public readonly cancelDuel = async (message: string) => {
    try {
      await this.ctx?.predictions.cancelPrediction(userId, this.id);
      await this.ctx?.chat.sendChatMessage(userId, message);
    } catch (error) {
      console.error(error);
    }
  };
}
