/**
 * Song Request Handler
 * 
 * This module handles song requests from both chat commands and channel point redemptions.
 * It integrates with YouTube API to search for videos, manages a song queue,
 * and processes requests with rate limiting to prevent spam.
 */

import type { BaseApiClient } from "@twurple/api";
import { TwitchClass, userId } from "../../../core";
import { extractYouTubeId } from "../../../utils/strings/stringFunctions";
import { relayMessage } from "../../../integrations/websocket/websocket";
import { saveJSON } from "../../../utils/data/saveJSON";
import { readJSON } from "../../../utils/data/readJSON";
import { originalConsole } from "../../../core/logger";

/**
 * Interface for the song list structure stored in songList.json
 */
export interface SongList {
    currentSong: Song;
    songList: Song[];
}

/**
 * Interface for individual song data
 */
export interface Song {
    title: string;
    requester: string;
    songUrl: string;
    duration: number;
}

/**
 * Parses ISO 8601 duration format (PT1H2M30S) to seconds
 * @param isoDuration - Duration in ISO 8601 format
 * @returns Duration in seconds
 */
function parseIsoDuration(isoDuration: string): number {
    const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);

    if (!match) return 0;

    const hours = parseInt(match[1] || "0", 10);
    const minutes = parseInt(match[2] || "0", 10);
    const seconds = parseInt(match[3] || "0", 10);

    return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Formats duration in seconds to a readable string (HH:MM:SS or MM:SS)
 * @param seconds - Duration in seconds
 * @returns Formatted duration string
 */
function formatDuration(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;

    const pad = (num: number) => num.toString().padStart(2, '0');

    if (h > 0) {
        return `${h}:${pad(m)}:${pad(s)}`;
    } else {
        return `${pad(m)}:${pad(s)}`;
    }
}

/**
 * Searches for a YouTube video and retrieves its details
 * Can search by query or use a provided YouTube ID
 * @param query - Search query or YouTube URL
 * @param youtubeId - Optional YouTube video ID
 * @returns Video details or null if not found
 */
async function searchYouTubeVideo(query: string, youtubeId?: string | null): Promise<{ videoId: string, title: string, duration: number } | null> {
    const searchUrl = `https://youtube.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&q=${encodeURIComponent(query)}&key=${process.env.API_KEY}`;
    try {
        let videoId = youtubeId;

        // If no YouTube ID provided, search for the video
        if (!youtubeId) {
            const searchResponse = await fetch(searchUrl);
            if (!searchResponse.ok) throw new Error(`HTTP error! status: ${searchResponse.status}`);
            const searchData = await searchResponse.json();
            videoId = searchData.items[0].id.videoId;
        }

        // Get detailed video information
        const detailsUrl = `https://youtube.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${videoId}&key=${process.env.API_KEY}`;
        const detailsResponse = await fetch(detailsUrl);
        if (!detailsResponse.ok) throw new Error(`HTTP error! status: ${detailsResponse.status}`);
        const detailsData = await detailsResponse.json();

        const duration = parseIsoDuration(detailsData.items[0].contentDetails.duration);
        const title = detailsData.items[0].snippet.title;

        if (!videoId || !title || !duration) return null;
        return { videoId, title, duration };

    } catch (error) {
        console.error("Error searching YouTube:", error);
        return null;
    }
}

// Queue for processing song requests with rate limiting
const songRequestQueue: { input: string, username?: string | null | undefined, uid?: string | null | undefined }[] = [];
let isProcessingSongRequests = false;

/**
 * Adds a song request to the processing queue
 * @param input - Song query or YouTube URL
 * @param username - Username of the requester
 * @param uid - User ID of the requester
 */
export async function handleSongRequest(input: string, username?: string | null | undefined, uid?: string | null | undefined) {
    songRequestQueue.push({ input, username, uid });
    console.log(`Song request added to queue: ${songRequestQueue.toString()}`);
    processSongRequests();
}

/**
 * Processes song requests from the queue with rate limiting
 * Handles one request at a time with a delay between requests
 */
async function processSongRequests() {
    const timeout = 1000; // 1 second delay between requests
    if (isProcessingSongRequests) return;
    isProcessingSongRequests = true;


    while (songRequestQueue.length > 0) {
        const song = songRequestQueue[0];
        const { chatClient, apiClient } = (await TwitchClass.getTwitchListeners());
        if (!chatClient) return console.log("No chat client found");
        // Get username from either direct parameter or by looking up user ID
        let user = song.username;
        if (!user && song.uid) {
            const userData = await apiClient?.asUser(userId, async (ctx: BaseApiClient) => {
                const userData = await ctx.users.getUserById(song.uid!);
                return userData;
            });
            if (!userData) {
                console.log(`No user data found`);
                songRequestQueue.shift();
                continue;
            }
            user = userData.displayName;
        }
        originalConsole.log(`User found: ${user}`);
        if (!user) {
            songRequestQueue.shift();
            continue;
        }

        // Load current song list
        const songList = await readJSON("./jsonFiles/songList.json") as SongList;
        if (!songList) {
            chatClient?.say("mimi_py", `${user} Error loading song list`);
            songRequestQueue.shift();
            continue;
        }
        originalConsole.log(`Song list found: ${songList.songList}`);
        // Extract YouTube ID if present in the input
        const youtubeId = extractYouTubeId(song.input);
        const video = await searchYouTubeVideo(song.input, youtubeId);

        if (!video) {
            chatClient?.say("mimi_py", `${user} No video found`);
            songRequestQueue.shift();
            continue;
        }

        // Add song to queue and notify chat
        chatClient?.say("mimi_py", `Song added to queue: (${formatDuration(video.duration)}) ${video.title}`);
        songList.songList.push({
            title: video.title,
            requester: user,
            songUrl: video.videoId,
            duration: video.duration
        });

        // Save updated song list and relay to WebSocket clients
        await saveJSON("./jsonFiles/songList.json", songList, "SongRequestHandler.ts line 180");
        relayMessage("songs.updateList", songList);
        console.log(`Song list relayed to WebSocket clients`);

        // Wait before processing next request (rate limiting)
        await new Promise(resolve => setTimeout(resolve, timeout));
        songRequestQueue.shift();
    }

    isProcessingSongRequests = false;
}
