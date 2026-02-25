# ESP32 Firmware for Watoto Project

## Overview
This firmware runs on the ESP32 device for the Watoto project, providing:
- SOS button with debounced edge detection
- GPS location tracking with fallback coordinates
- MAX30100 health sensor (BPM & SpO2) with demo mode fallback
- WiFi telemetry transmission to backend server

## Hardware Requirements
- ESP32 development board
- MAX30100 pulse oximeter sensor
- GPS module (connected to Serial2)
- Push button (SOS) on pin 4
- I2C connection for MAX30100 (SDA/SCL)

## Configuration

### WiFi Settings
Update these lines in the firmware:
```cpp
WiFi.begin("YourWiFiSSID", "YourWiFiPassword");
```

### Server Configuration
- Server URL: `http://10.116.2.50:4000`
- Device Token: `WATOTO_DEMO_TOKEN`
- Device ID: `watoto-esp32-1`
- Project: `watoto`

### Pin Connections
- SOS Button: GPIO 4 (with internal pullup)
- GPS RX: GPIO 16
- GPS TX: GPIO 17
- MAX30100: I2C (SDA/SCL pins)

## Demo Mode Features

The firmware includes automatic demo mode fallback for health data:

```cpp
#define DEMO_MODE true  // Set to false for production
```

### When Demo Mode Activates
1. `DEMO_MODE` is set to `true` (for testing)
2. MAX30100 sensor fails to initialize
3. No valid sensor readings for 5 seconds

### Demo Mode Behavior
- Generates realistic BPM variations (±2 beats)
- Generates realistic SpO2 variations (±1%)
- Updates every 3 seconds
- Constrains values to physiological limits:
  - BPM: 40-200
  - SpO2: 70-100%

## Telemetry Data Format

```json
{
  "deviceId": "watoto-esp32-1",
  "project": "watoto",
  "timestamp": 1234567890,
  "health": {
    "bpm": 75.0,
    "spo2": 98.0
  },
  "location": {
    "lat": -4.303875,
    "lng": 39.553394,
    "valid": false
  },
  "sensorStatus": "DEMO_MODE"
}
```

## Installation

1. Open `watoto_esp32.ino` in Arduino IDE
2. Install required libraries:
   - `WiFi` (built-in)
   - `HTTPClient` (built-in)
   - `ArduinoJson` (install via Library Manager)
   - `TinyGPSPlus` (install via Library Manager)
   - `MAX30100` (install via Library Manager)
3. Configure WiFi settings
4. Upload to ESP32

## Usage

- Press the SOS button to send telemetry
- Monitor Serial Monitor (115200 baud) for debug output
- Check web dashboard for real-time updates

## Troubleshooting

- If MAX30100 not found: Check I2C connections
- If WiFi fails: Verify credentials and signal strength
- If no GPS: Check serial connections and wait for satellite lock
- Demo mode will automatically activate if sensors fail
