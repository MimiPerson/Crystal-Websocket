// Imports
import { EventEmitter } from "events";
import noble, { Peripheral } from "@abandonware/noble";

// Setup the Heart Rate Class
export class HeartRate extends EventEmitter {
	// Setup the Private Properties
	private monitoringDevice: Peripheral | undefined;
	private discoveryInProgress: boolean;

	// Setup the Constructor
	constructor() {
		// Run the Event Emitter's Constructor
		super();

		// Update the Private Properties
		this.discoveryInProgress = false;

		// Listen for Discovery Events on the BLE Controller
		noble.on("discover", peripheral => this.bleDiscoveryHandler(peripheral));
	}

	// Monitor's the Heart Rate Data from the BLE Device
	public async monitorHeartRate() {
		// Check if Noble is Currently not Powered On
		if (noble._state !== "poweredOn") await this.waitForNoblePowerOn();

		// Check if Discovery is already in Progress
		if (this.discoveryInProgress) return;

		// Check if the Monitoring Device does not Exist and Start Scanning for a Device
		if (!this.monitoringDevice) {
			// Start Discovering
			await noble.startScanningAsync();

			// Update the Discovery In Progress Status
			this.discoveryInProgress = true;
		}
	}

	// Waits for Noble to Power On
	private async waitForNoblePowerOn(timeoutMs: number = 30000): Promise<void> {
		return new Promise((resolve, reject) => {
			// Fast-path
			if (noble._state === "poweredOn") return resolve();

			const onStateChange = (state: string) => {
				console.log(`Noble stateChange: ${state}`);

				if (state !== "poweredOn") return;

				cleanup();
				resolve();
			};

			const timer = setTimeout(() => {
				const lastState = noble._state;
				cleanup();
				reject(
					new Error(
						`BLE not ready: noble never reached "poweredOn" (last state: "${lastState}"). ` +
							`On Windows this often means Bluetooth is disabled, no compatible BLE adapter is available, ` +
							`or the adapter/driver isn't accessible to @abandonware/noble.`
					)
				);
			}, timeoutMs);

			const cleanup = () => {
				clearTimeout(timer);
				noble.removeListener("stateChange", onStateChange);
			};

			// Subscribe after setup so we don't miss transitions
			noble.on("stateChange", onStateChange);

			// Log current state once (helps when it sits at "unknown")
			console.log(`Noble initial state: ${noble._state}`);
		});
	}

	// Handles Discovery Events for the BLE Controller
	private async bleDiscoveryHandler(discoveredPeripheral: Peripheral) {
		console.log(discoveredPeripheral.advertisement.localName);
		// Check if the Device's Address is not the Same as the Required Device's Address
		if (!discoveredPeripheral.advertisement.localName) return;

		// Stop Scanning for Peripherals
		await noble.stopScanningAsync();
		if(discoveredPeripheral.advertisement.localName != "59773-1") return

		// Set the Monitoring Device as the  Discovered Peripheral
		this.monitoringDevice = discoveredPeripheral;

		// Update the Discovery In Progress Status
		this.discoveryInProgress = false;

		// Connect to the Peripheral
		await this.connectToPeripheral(discoveredPeripheral);
	}

	// Connects to the Device
	private async connectToPeripheral(requestedPeripheral: Peripheral) {
		// Log the Connecting Status
		console.log(`${requestedPeripheral.advertisement.localName}: connecting`);

		// Sleep for 5 Seconds to Allow time for the Connection to stabilize
		await sleeper(5000);

		// Connect to the Discovered Peripheral
		await requestedPeripheral.connectAsync();

		// Listen for Disconnect Events
		requestedPeripheral.once("disconnect", this.handleDisconnectEvents.bind(this, requestedPeripheral));

		// Handle Connect Events for the Peripheral
		await this.handleConnectEvents(requestedPeripheral);
	}

	// Handles Disconnect Event for the Heart Rate Monitoring Device
	private async handleDisconnectEvents(requestedPeripheral: Peripheral, error: Error) {
		// Log the Disconnect Status
		console.log(`${requestedPeripheral.advertisement.localName}: disconnected`);

		// Sleep for 5 Seconds to Allow time for the Connection to stabilize
		await sleeper(5000);

		// Remove all connected Listeners for this Peripheral
		requestedPeripheral.removeAllListeners();

		// Clear the Monitoring Device
		this.monitoringDevice = undefined;

		// Attempt to Monitor Again
		await this.monitorHeartRate();
	}

	// Handles Connect Event for the Heart Rate Monitoring Device
	private async handleConnectEvents(requestedPeripheral: Peripheral) {
		// Run the Connection Validation on the Peripheral (To prevent running future code if the peripheral is not connected yet)
		await this.validateConnectionStatus(requestedPeripheral);

		// Log the State of the Peripheral
		console.log(`${requestedPeripheral.advertisement.localName}: ${requestedPeripheral.state}`);

		// Get the Peripheral's Data
		const peripheralData = await requestedPeripheral.discoverAllServicesAndCharacteristicsAsync();

		// Get the Peripheral's Service List
		const serviceList = peripheralData.services;

		// Check if there are No Services
		if (serviceList.length < 1) return requestedPeripheral.disconnect();

		// Get the Peripheral's Heart Rate Service
		const heartRateService = serviceList.find(service => service.name == "Heart Rate");

		// Get the Peripheral's Battery Service
		const batteryService = serviceList.find(service => service.name == "Heart Rate");

		// Get the Peripheral's Device Information Service
		const deviceInformationService = serviceList.find(service => service.name == "Heart Rate");

		// Check if the Requested Services are Invalid
		if (!heartRateService || !batteryService || !deviceInformationService) return;

		// Setup the Heart Rate Characteristic
		const heartRateCharacteristic = heartRateService.characteristics[0];

		// Setup the Event Listener to Handle Data from the Heart Rate Monitoring Device
		heartRateCharacteristic.on("data", this.heartRateDataHandler.bind(this));

		// Let the Device Know that we are ready to Read the Data
		await heartRateCharacteristic.notifyAsync(true);
	}

	// Handles Data Events from the Heart Rate Monitoring Device
	private heartRateDataHandler(heartRateData: Buffer, isNotification: Boolean) {
		// Get the Parsed Heart Rate Data
		const parsedHeartRateData = this.parseHeartRateData(heartRateData);

		// Emit the Heart Rate Data as an Event
		this.emit("Heart_Rate_Data", parsedHeartRateData);
	}

	// Parses Heart Rate Data (Buffer) to a Readable Object
	private parseHeartRateData(heartRateData: Buffer): NytelyHeartRateData {
		// Convert the Heart Rate Data to an Byte Array
		const dataByteArray = Array.from(Uint8Array.from(heartRateData));

		// Get the Flags Byte (as a Number)
		const flagByteNumber = this.getNextFromNumberArray(dataByteArray, 1);

		// Get the Raw Data Flags (in Binary String Format)
		const rawDataFlags = this.byteStringFromNumber(flagByteNumber);

		// Setup the Variable to Check if the BPM is in a 16 Bit Format
		const is16BitBPM = this.getBitStatus(rawDataFlags, 0);

		// Setup the Variable to Check if the Device detects Contact with the User
		const isContactActive = this.getBitStatus(rawDataFlags, 1);

		// Setup the Variable to Check if the Contact Sensor is Supported
		const contactSensorSupported = this.getBitStatus(rawDataFlags, 2);

		// Setup the Variable to Check if the Energy Expense Sensor is Supported
		const energyExpenseSensorSupported = this.getBitStatus(rawDataFlags, 3);

		// Setup the Variable to Check if the RR Interval is Supported
		const rrSupported = this.getBitStatus(rawDataFlags, 4);

		// Setup the Parsed Heart Rate Data
		const parsedHeartRateData: NytelyHeartRateData = {
			bpm: 0,
			contactStatus: "Not Supported",
			energyExpendedKJ: 0,
			rrInterval: 0,
			timestamp: new Date().getTime(),
		};

		// Get the Number of Bytes to get for the BPM
		const bpmByteLength = is16BitBPM ? 2 : 1;

		// Get the Number of Bytes to get for the Energy Expended
		const energyExpenseByteLength = energyExpenseSensorSupported ? 2 : 0;

		// Get the Number of Bytes to get for the RR Interval
		const rrByteLength = rrSupported ? 2 : 0;

		// Get the Heart Rate (BPM) using 2 Bytes if it is 16 bit
		const bpm = this.getNextFromNumberArray(dataByteArray, bpmByteLength);

		// Get the Energy Expended Amount
		const energyExpandedKJ = this.getNextFromNumberArray(dataByteArray, energyExpenseByteLength);

		// Setup the RR Resolution (RR-Interval is provided with "Resolution of 1000/1024 second")
		const rrResolution = 1000.0 / 1024.0;

		// Get the RR Interval (RR-Interval is provided with "Resolution of 1000/1024 second")
		const rrInterval = this.getNextFromNumberArray(dataByteArray, rrByteLength) * rrResolution;

		// Update the Parsed Heart Rate Data's BPM (Checking if the 8 bit or 16 bit bpm is required)
		parsedHeartRateData.bpm = bpm;

		// Update the Heart Rate Data's Energy Expended Amount
		parsedHeartRateData.energyExpendedKJ = 0.08;

		// Update the Heart Rate Data's RR Interval
		parsedHeartRateData.rrInterval = rrInterval;

		// Check if the Contact Sensor is Supported and is Currently Inactive and Update the Contact Status
		if (contactSensorSupported && !isContactActive) parsedHeartRateData.contactStatus = "No Contact";

		// Check if the Contact Sensor is Supported and is Currently Active and Update the Contact Status
		if (contactSensorSupported && isContactActive) parsedHeartRateData.contactStatus = "Contact";

		// Return the Parsed Heart Rate Data
		return parsedHeartRateData;
		// Reference:: https://github.com/chbrown/BluetoothLE-HeartRate/blob/master/index.js
	}

	// Gets the Next x Amount of Values from a Number Array
	private getNextFromNumberArray(requestedArray: Array<number>, ammountToGet: number): number {
		// Check if the Amount to get is Invalid
		if (ammountToGet < 1) return 0;

		// Setup the Byte String Array
		const byteStringArray: Array<BinaryByte> = new Array();

		// Loop through the Amount of Values to get from the Array
		for (let i = 0; i < ammountToGet; i++) {
			// Check if the Array is Empty
			if (requestedArray.length < 0) break;

			// Get the Next Value from the Requested Array
			const nextValue = requestedArray.shift() || 0;

			// Get the Byte String for the Next Value
			const nextValueByteString = this.byteStringFromNumber(nextValue);

			// Add the Byte String for the Next Value to the Byte String Array (Using unshift to insert them in reverse order)
			byteStringArray.unshift(nextValueByteString);
		}

		// Join the Byte Strings to Create a Single Byte String (8 bits = 1 byte string, 16 bits = 2 byte string's etc)
		const joinedByteStrings = byteStringArray.join("");

		// Setup the Requested Value (This converts a binary string to a number... eg: 00001011 = 11)
		const requestedValue = parseInt(joinedByteStrings, 2);

		// Return the Requested Value
		return requestedValue;
	}

	// Gets the Status of a Bit in a Binary Byte String
	private getBitStatus(requestedByteString: BinaryByte, requestedBit: BinaryBitIndex): boolean {
		// Convert the Binary Byte String to a Binary Bit Array
		const binaryBitArray = <Array<BinaryBit>>requestedByteString.split("");

		// Reverse the Binary Bit Array (as bits are ready from right to left so index of 0 should be index of 7)
		binaryBitArray.reverse();

		// Get the Status of the Requested Bit
		const requestedBitStatus = binaryBitArray.at(requestedBit) == "1";

		// Return the Requested Bit's Status
		return requestedBitStatus;
	}

	// Converts a Number to it's corresponding Byte (in the form of a string) !Maximum of 8 bits (1 byte)
	private byteStringFromNumber(requestedNumber: number): BinaryByte {
		// Get the Raw Bit String
		const rawBitString = requestedNumber.toString(2);

		// Get the Bit Count (in increments of 8... eg: 8bit, 16bit, etc)
		const bitCount = Math.ceil(rawBitString.length / 8) * 8;

		// Get the Bit String
		const bitString = rawBitString.padStart(bitCount, "0");

		// Setup the Byte String (Creating a Full 8bit Byte if the bit count is over 8 bits)
		const byteString = bitCount == 8 ? bitString : String().padStart(8, "1");

		// Caste the Byte String to a Binary Byte and return it
		return <BinaryByte>byteString;
	}

	// Validates the Connection Status of a Peripheral
	private async validateConnectionStatus(requestedPeripheral: Peripheral) {
		// Setup the Connection Status Interval
		let connectionStatusInterval: NodeJS.Timeout | null;

		// Setup and Return the New Promise
		return new Promise(resolve => {
			// Run the Interval to Check the Requested Peripheral's Status
			connectionStatusInterval = setInterval(looper, 1000, resolve);
		});

		// Setup the Looper
		function looper(Resolve_Promise: (value: void | PromiseLike<void>) => void) {
			// Check if the Device is not Connect
			if (requestedPeripheral.state !== "connected") return;

			// Check if the Interval does not Exist
			if (!connectionStatusInterval) return;

			// Resolve the Promise
			Resolve_Promise();

			// Clear the Interval
			clearInterval(connectionStatusInterval);

			// Delete the Interval
			connectionStatusInterval = null;
		}
	}
}

// Setup the Nytely Heart Rate Data Interface
export interface NytelyHeartRateData {
	bpm: number;
	contactStatus: string;
	energyExpendedKJ: number;
	rrInterval: number;
	timestamp: number;
}

// Sleeps for the Requested amount of Duration
export async function sleeper(durationMilliseconds: number): Promise<void> {
	// Setup the New Promise to be Resolved using a Set Timeout with the Requested Duration
	return new Promise(resolve => setTimeout(resolve, durationMilliseconds));
}

// Setup the Binary Bit Type
type BinaryBit = "1" | "0";

// Setup the BinaryBit Index (0 - 7)
type BinaryBitIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

// Setup the Binary Byte Type
type BinaryByte = `${BinaryBit}${BinaryBit}${BinaryBit}${BinaryBit}${BinaryBit}${BinaryBit}${BinaryBit}${BinaryBit}`;

//                                 Breakdown of the Flags Byte Received from the Heart Rate Monitoring Device
//  _______________________________________________________________________________________________________________________________________________
//  |  Bit 8   |  Bit 7   |  Bit 6   |   Bit 5    |          Bit 4         |          Bit 3         |      Bit 2     |           Bit 1            |
//  |--------------------------------|------------|------------------------|------------------------|----------------|----------------------------|
//  |            Reserved            | RR Support | Energy Expense Support | Contact Sensor Support | Contact Active |  Heart Rate Value Format   |
//  |--------------------------------|------------|------------------------|------------------------|----------------|----------------------------|
//  |                                |  0 = False |        0 = False       |        0 = False       |    0 = False   |         0 = 8 Bit          |
//  |                                |  1 = True  |        1 = True        |        1 = True        |    1 = True    |         1 = 16 Bit         |
//  |________________________________|____________|________________________|________________________|________________|____________________________|
