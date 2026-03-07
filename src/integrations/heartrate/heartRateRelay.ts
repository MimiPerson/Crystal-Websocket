
// Internal Imports
import { relayMessage } from "../websocket/websocket";
import { HeartRate, NytelyHeartRateData, sleeper } from "./heartRate";

// Setup the Heart Rate Client
const heartRateClient = new HeartRate();

function startHeartRateMonitor() {
    heartRateClient.monitorHeartRate().catch((err: any) => {
        console.error("Heart rate monitor failed to start:", err);
        setTimeout(() => {
            startHeartRateMonitor();
        }, 1000);
    });
}

startHeartRateMonitor();

// Listen for Heart Rate Events
heartRateClient.on("Heart_Rate_Data", (heartRateData: NytelyHeartRateData) => {
	
    relayMessage("heartrate.data", heartRateData);
	return;
});


