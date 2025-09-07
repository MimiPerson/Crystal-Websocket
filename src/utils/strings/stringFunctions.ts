export function parseTwitchMessage(rawMessage: string) {
  const result: {
    [key: string]: string | { [badgeName: string]: number } | null;
  } = {};

  // Separate metadata, user details, and the message
  const [rawMetadata, _rawUserDetails, _command, _channel, ..._messageParts] =
    rawMessage.split(" ");

  // Parse metadata
  if (rawMetadata.startsWith("@")) {
    const metadata = rawMetadata.slice(1).split(";");
    metadata.forEach((item) => {
      let [key, value] = item.split("=");

      // Handle "badges" key
      if (key === "badges" && value) {
        const badges = value.split(",").reduce((acc, badge) => {
          const [badgeName, badgeVersion] = badge.split("/");

          acc[badgeName] = parseInt(badgeVersion, 10); // Convert version to number
          return acc;
        }, {} as { [badgeName: string]: number });
        result.badgeInfo = badges;
      } else {
        // Convert keys from kebab-case to camelCase
        key = key
          .split("-")
          .map((part, index) =>
            index > 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part
          )
          .join("");

        // Assign value to the result object
        result[key] = value || null; // Handle empty values
      }
    });
  }

  return result;
}

export function extractYouTubeId(input: string) {
  const regex =
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = input.match(regex);
  return match ? match[1] : null;
}
