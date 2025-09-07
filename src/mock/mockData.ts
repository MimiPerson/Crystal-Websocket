import { EventSubChannelCheerEvent } from "@twurple/eventsub-base";

const mockHelixUser = {
  id: "123456",
  name: "testuser",
  displayName: "TestUser",
  broadcasterType: "affiliate",
  description: "Test user description",
  profilePictureUrl: "http://example.com/picture.jpg",
  offlinePlaceholderUrl: "http://example.com/offline.jpg",
  creationDate: new Date("2020-01-01"),
  type: "",
  // Mock methods with regular promises
  getStream: async () => null,
  getFollowedChannels: async () => [],
  follows: async () => true,
  isFollowedBy: async () => false,
  getSubscriptionTo: async () => null,
};

export const mockCheerEvent = {
  isAnonymous: false,
  userId: "123456",
  userName: "TestUser",
  userDisplayName: "TestUser",
  broadcasterId: "789012",
  broadcasterName: "BroadcasterTest",
  broadcasterDisplayName: "BroadcasterTest",
  message: "Cheer100 Hello!",
  bits: 100,
  getUser: async () => mockHelixUser,
  getBroadcaster: async () => mockHelixUser, // Mock implementation for missing method
  [Symbol.for("rawData")]: {}, // Mock raw data symbol
} as unknown as EventSubChannelCheerEvent; // Type assertion to match the expected type

const mockAnonymousCheer = {
  isAnonymous: true,
  userId: null,
  userName: null,
  userDisplayName: null,
  broadcasterId: "789012",
  broadcasterName: "BroadcasterTest",
  broadcasterDisplayName: "BroadcasterTest",
  message: "Cheer50 Hello!",
  bits: 50,
  getUser: async () => null,
} as EventSubChannelCheerEvent;
