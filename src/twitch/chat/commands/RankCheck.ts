/**
 * Rank Check Command Handler
 * 
 * This module handles the !rank command which allows users to check their
 * game rank, add their rank information, and look up other users' ranks.
 * It integrates with an external API to fetch rank data.
 */

import fs from "node:fs";
import { TwitchClass } from "../../../core";
import { saveJSON } from "../../../utils/data/saveJSON";
import { readJSON } from "../../../utils/data/readJSON";

/**
 * Makes an API call to retrieve the rank information for a given user.
 * Fetches rank data from an external service based on username, tag, and region.
 *
 * @param username - The username of the player
 * @param tag - The tag associated with the player
 * @param region - The region of the player (EU, NA, ASIA)
 * @returns A promise that resolves to the rank information as a string
 */
export async function RankAPICall(
  username: string,
  tag: string,
  region: string
) {
  const response = await fetch(
    `https://vaccie.pythonanywhere.com/mmr/${username}/${tag}/${region}`
  );

  return response.text();
}

/**
 * Main handler for the !rank command
 * Processes different variations of the rank command including:
 * - !rank (default rank check)
 * - !rank add Username#Tag Region (add user's rank)
 * - !rank check (check stored rank)
 * - !rank @username (check another user's rank)
 * - !rank Username#Tag Region (one-time rank check)
 * 
 * @param args - Array of command arguments
 * @param user - Username of the command sender
 */
export async function handleRankCommand(args: string[], user: string) {
  // Get Twitch client instances
  const { chatClient, apiClient } = await TwitchClass.getTwitchListeners();
  if (!chatClient || !apiClient)
    return console.log("Twitch clients not initialized");

  // Load stored rank data from file
  let ranks =
    await readJSON("src/ChatFunctions/ranks.json") || {};

  let rank: string;

  // Handle !rank (no arguments) - show default rank
  if (args.length === 1) {
    rank = await RankAPICall("mimi", "mims", "eu");
    return chatClient.say("mimi_py", `Mimi#mims : ${rank}`);
  }

  // Handle !rank add Username#Tag Region
  if (args[1] === "add") {
    // Validate that enough arguments are provided
    if (args.length < 4) {
      return chatClient.say("mimi_py", `Please provide Username#Tag Region.`);
    }

    // Extract username and tag from the format Username#Tag
    let [username, tag] = args[2].split("#");
    let region: string = args[3];

    // Fetch rank for the user to validate the information
    rank = await RankAPICall(username, tag, region);

    // Check if the API returned an error (user not found)
    if (rank.includes("Codice di stato")) {
      return chatClient.say(
        "mimi_py",
        `User not found. Please check the username#tag region. EU, NA, ASIA`
      );
    }

    // Store the rank information for the user
    ranks[user] = { username, tag, region };

    // Save the updated ranks to file
    saveJSON("./jsonFiles/../ranks.json", ranks, "RankCheck.ts line 93");

    console.log(ranks);
  }

  // Handle !rank check - check user's stored rank
  if (args[1] === "check") {
    // Check if user has a stored rank
    if (!(user in ranks)) {
      return chatClient.say(
        "mimi_py",
        `No rank found. Add a rank with !rank add Username#Tag Region`
      );
    }

    // Fetch current rank for the stored user information
    let rank = await RankAPICall(
      ranks[user].username,
      ranks[user].tag,
      ranks[user].region
    );

    chatClient.say("mimi_py", `${rank}`);
    return;
  }

  // Handle !rank @username - check another user's stored rank
  if (args[1].startsWith("@")) {
    // Extract target username (remove @ symbol and convert to lowercase)
    let target = args[1].slice(1).toLowerCase();

    // Check if target user has a stored rank
    if (!(target in ranks)) {
      return chatClient.say("mimi_py", `No rank found for ${target}.`);
    }

    // Fetch current rank for the target user
    let rank = await RankAPICall(
      ranks[target].username,
      ranks[target].tag,
      ranks[target].region
    );

    chatClient.say("mimi_py", `${rank}`);
    return;
  }

  // Handle !rank Username#Tag Region - one-time rank check
  if (args.length < 3) {
    return chatClient.say("mimi_py", `Please provide Username#Tag Region.`);
  }

  // Extract username, tag, and region from arguments
  let [username, tag] = args[1].split("#");
  let region: string = args[2];

  // Validate that all required information is provided
  if (username && tag && region) {
    rank = await RankAPICall(username, tag, region);

    // Check if the API returned an error
    if (rank.includes("Codice di stato")) {
      return chatClient.say(
        "mimi_py",
        `User not found. Please check the username#tag region. EU, NA, ASIA`
      );
    }

    return chatClient.say("mimi_py", `${rank}`);
  }
}
