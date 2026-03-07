import { type EventSubChannelRedemptionAddEvent } from "@twurple/eventsub-base/lib/events/EventSubChannelRedemptionAddEvent";
import { VDSetState, VDPeek } from "../../../integrations/veadotube/websocket";

export const pngs = [
  { id: "5C", name: "S" },
  { id: "10D", name: "F" },
  { id: "6D", name: "SG" },
  { id: "7E", name: "RS" },
  { id: "97", name: "RSG" },
  { id: "A8", name: "L" },
  { id: "B9", name: "LG" },
  { id: "CE", name: "RL" },
  { id: "E3", name: "RLG" },
  { id: "F4", name: "HD" },
  { id: "11E", name: "Squishy" },
  {id:"144", name:"JerseyMaid"}
];

let currentState: string | null = null;

export function updateState(state: string) {
  currentState = state;
}

const REWARD = {
  HD: "PNG: HD (unsets all colors)",
  SQUISHY: "PNG: Squishy (unsets all colors)",
  FURRY: "PNG: Furry (unsets all colors)",
  RAINBOW: "PNG: Rainbow Hair!",
  SHORT: "PNG: Short Hair!",
  LONG: "PNG: Long Hair!",
  TOGGLE_GLASSES: "PNG: Toggle Glasses",
  JERSEY_MAID: "PNG: Jersey Maid"
} as const;

function isSquishy(name: string): boolean {
  return name.includes("Squishy");
}

function hasRainbow(name: string): boolean {
  return name.startsWith("R") || name.includes("rainbow");
}

function hasGlasses(name: string): boolean {
  return name.includes("G");
}

function isHDorFurry(name: string): boolean {
  return name.includes("HD") || name.includes("F");
}

function removePrefix(name: string, prefix: string): string {
  return name.startsWith(prefix) ? name.slice(prefix.length) : name;
}

function toggleRainbowFlag(name: string): string {
  const base = removePrefix(name, "R");
  return hasRainbow(name) ? base : `R${base}`;
}

function composeHairState(baseHair: "S" | "L", fromName: string): string {
  const rainbow = hasRainbow(fromName) ? "R" : "";
  const glasses = hasGlasses(fromName) ? "G" : "";
  return `${rainbow}${baseHair}${glasses}`;
}

async function waitForCurrentState(timeoutMs = 5000): Promise<void> {
  VDPeek();
  return new Promise<void>((resolve, reject) => {
    const start = Date.now();
    const interval = setInterval(() => {
      if (currentState) {
        clearInterval(interval);
        resolve();
      } else if (Date.now() - start >= timeoutMs) {
        clearInterval(interval);
        reject(new Error("Timeout: currentState was not set"));
      }
    }, 100);
  });
}

/**
 * Handles the switching of PNG states based on the redemption event data.
 */
export async function switchPNGHandler(
  data: EventSubChannelRedemptionAddEvent
) {
  try {
    await waitForCurrentState();
  } catch (error: unknown) {
    console.error(error instanceof Error ? error.message : String(error));
  }

  const png = pngs.find((p) => p.id === currentState);
  if (!png) {
    console.log(`PNG not found for currentState: ${currentState}`);
    return;
  }

  const currentName = png.name;
  const rewardTitle = data.rewardTitle.trim();

  if (rewardTitle === REWARD.HD) return VDSetState("HD");
  if (rewardTitle === REWARD.SQUISHY) return VDSetState("Squishy");
  if (rewardTitle === REWARD.FURRY) return VDSetState("F");
  if (rewardTitle === REWARD.JERSEY_MAID) return VDSetState("JerseyMaid");

  // Rainbow behavior
  if (rewardTitle === REWARD.RAINBOW) {
    if (isSquishy(currentName)) {
      const nextSquishy = currentName.includes("rainbow") ? "Squishy" : "Squishy rainbow";
      return VDSetState(nextSquishy);
    }
    const baseName = isHDorFurry(currentName)
      ? `S${hasGlasses(currentName) ? "G" : ""}`
      : currentName;
    const next = toggleRainbowFlag(baseName);
    return VDSetState(next);
  }

  const normalizedName = isSquishy(currentName) ? "S" : currentName;

  if (rewardTitle === REWARD.SHORT) {
    return VDSetState(composeHairState("S", normalizedName));
  }
  if (rewardTitle === REWARD.LONG) {
    return VDSetState(composeHairState("L", normalizedName));
  }

  if (rewardTitle === REWARD.TOGGLE_GLASSES) {
    const hasG = hasGlasses(normalizedName);
    const withoutG = normalizedName.replace(/G/g, "");
    return VDSetState(hasG ? withoutG : `${normalizedName}G`);
  }
}
