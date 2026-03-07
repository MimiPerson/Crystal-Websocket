/**
 * Chat Command Function Handler
 * 
 * This module processes chat commands that start with "!" and routes them
 * to the appropriate handler functions. It serves as the central command
 * dispatcher for the Twitch bot.
 */

import { ChatMessage } from "@twurple/chat";
import { handleRankCommand } from "../commands/RankCheck";
import { pieceCheck } from "../commands/PieceCheck";
import { bottomCheck } from "../commands/BottomCheck";
import { leaderboard } from "../commands/Leaderboard";
import { startDuel } from "../commands/StartDuel";
import { handleShoutoutCommand } from "../commands/Shoutout";
import { handleSongRequest } from "../../redemptions/handlers/SongRequestHandler";
import { songCheck } from "../commands/songCheck";
import { dice } from "../commands/dice";
import { commandHandler } from "../commands/commandHandler";
import { pieceUpdate } from "../commands/PieceHandle";
import { alyx } from "../commands/alyx";

/**
 * Main function handler for chat commands
 * Routes commands to their respective handlers based on the command type
 * @param message - The chat message containing the command
 */
export async function FunctionHandler(message: ChatMessage) {
  await commandHandler(message)
  // Extract the command from the message (first word after "!")
  const command = message.text.split(" ")[0].toLowerCase();

  if (command.match(/!d\d+/i)) {
    return dice(message);
  }

  // Route to appropriate handler based on command
  switch (command) {
    case "!rank":
      // Check user's rank and display rank information
      return handleRankCommand(
        message.text.split(" "),
        message.userInfo.userName
      );

    case "!alyxify":
      return alyx(message);
    case "!song":
      // Display current song information
      return songCheck(message);

    case "!pieces":
      // Check user's collected pieces/items
      return pieceCheck(message.userInfo.userId);

    case "!pieceupdate":
      return pieceUpdate(message);

    case "!bottom":
      // Display bottom leaderboard or user status
      return bottomCheck(message);

    case "!leaderboard":
      // Display the current leaderboard
      return leaderboard(message);

    case "!duel":
      // Start a duel between users
      return startDuel(message);

    case "!so":
      // Handle shoutout command
      return handleShoutoutCommand(message);

    case "!sr":
      // Handle song request command
      return handleSongRequest(
        message.text.replace("!sr", "").trim(),
        message.userInfo.displayName
      );
  }
}


