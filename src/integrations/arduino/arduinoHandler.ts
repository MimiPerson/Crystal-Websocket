import { ReadlineParser, SerialPort } from 'serialport';
let port: SerialPort | null = null;
let parser: ReadlineParser | null = null;

// Function to list available ports for debugging
async function listPorts() {
    try {
        const ports = await SerialPort.list();
        return ports;
    } catch (error) {
        console.error('Error listing ports:', error);
        return [];
    }
}

// Function to initialize Arduino connection
async function initializeArduino() {
    // If port already exists and is open, return the existing connection
    if (port && port.isOpen) {
        return { port, parser };
    }

    try {
        // List available ports first
        const ports = await listPorts();

        // Try to find an Arduino port - check common port names
        const commonArduinoPorts = ['COM4', 'COM3', 'COM5', 'COM6', 'COM7', 'COM8'];
        let targetPort = null;

        for (const portName of commonArduinoPorts) {
            targetPort = ports.find(p => p.path === portName);
            if (targetPort) {
                break;
            }
        }

        // If no common port found, try to find any port with "Arduino" in manufacturer
        if (!targetPort) {
            targetPort = ports.find(p =>
                p.manufacturer &&
                p.manufacturer.toLowerCase().includes('arduino')
            );
        }

        // If still no port found, use the first available port (for testing)
        if (!targetPort && ports.length > 0) {
            targetPort = ports[0];
            console.log(`⚠️ No Arduino-specific port found, using first available: ${targetPort.path}`);
        }

        if (!targetPort) {
            console.error('❌ No suitable port found! Available ports:', ports.map(p => p.path));
            return null;
        }

        console.log(`🔌 Found port ${targetPort.path}, attempting to connect...`);

        port = new SerialPort({
            path: targetPort.path,
            baudRate: 9600,
            autoOpen: false // Don't open immediately
        });

        parser = port.pipe(new ReadlineParser({ delimiter: '\r\n' }));
        if (!port) return null;

        // Set up event handlers
        port.on('open', () => {
            console.log('✅ Port opened successfully');
            // Only write data after port is confirmed open
            port!.write('1', (err) => {
                if (err) {
                    console.error('❌ Error writing to port:', err);
                } else {
                    console.log('📤 Sent initial data to Arduino');
                }
            });
        });

        port.on('error', (error) => {
            console.error('❌ Serial port error:', error);
        });

        port.on('close', () => {
            console.log('🔌 Port closed');
        });

        parser.on('data', (data) => {
            console.log('📥 Received from Arduino [redacted] line 90');
        });

        // Now open the port
        port.open((err) => {
            if (err) {
                console.error('❌ Error opening port:', err);
            }
        });

        return { port, parser };
    } catch (error) {
        console.error('❌ Error initializing Arduino:', error);
        return null;
    }
}

// Export functions for external use
export async function sendToArduino(data: string) {
    // const arduino = await initializeArduino();

    // if (!arduino) {
    //     console.error('❌ Arduino not initialized - cannot send data');
    //     return;
    // }

    // if (!arduino.port) {
    //     console.error('❌ Arduino port is null - cannot send data');
    //     return;
    // }

    // if (arduino.port.isOpen) {
    //     arduino.port.write(data, (err) => {
    //         if (err) {
    //             console.error('❌ Error sending data to Arduino:', err);
    //         }
    //     });
    // } else {
    //     console.error('❌ Port is not open - cannot send data');
    // }
}

// Initialize Arduino on module load
initializeArduino().catch(error => {
    console.error('❌ Failed to initialize Arduino:', error);
});


