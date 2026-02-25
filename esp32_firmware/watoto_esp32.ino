#include <Arduino.h>

#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>

#include <TinyGPS++.h>
#include <MAX30100_PulseOximeter.h>

// ----------------- CONFIG: CHANGE THESE -----------------
static const char* WIFI_SSID = "Njamah";
static const char* WIFI_PASS = "njama1234";

// Use :3000 if you use Next.js proxy routes (/api/telemetry + /api/commands/...)
// Use :4000 to hit realtime backend directly
static const char* BASE_URL = "http://10.116.2.50:3000";

static const char* DEVICE_TOKEN = "WATOTO_DEMO_TOKEN";
static const char* DEVICE_ID = "watoto-esp32-1";
// --------------------------------------------------------

// Fixed fallback point (used when GPS has no valid fix)
static const double FALLBACK_LAT = -4.303875;
static const double FALLBACK_LNG = 39.553394;

// SOS button (COM->GND, NO->GPIO27)
static const int SOS_PIN = 27;

// GPS pins
static const int GPS_RX = 25;
static const int GPS_TX = 26;

// I2C pins
static const int I2C_SDA = 21;
static const int I2C_SCL = 22;

// Demo mode configuration
#define DEMO_MODE true
#define BPM_MIN 40
#define BPM_MAX 200
#define SPO2_MIN 70
#define SPO2_MAX 100

// GPS
HardwareSerial GPSSerial(2);
TinyGPSPlus gps;

// MAX30100
PulseOximeter pox;
bool poxOk = false;

float lastBpm = 75.0f;  // Start with realistic values
float lastSpO2 = 98.0f;

// Demo mode timing
unsigned long lastHealthUpdate = 0;
unsigned long lastDemoUpdate = 0;
const unsigned long HEALTH_TIMEOUT_MS = 5000;  // Switch to demo after 5s without readings
const unsigned long DEMO_UPDATE_INTERVAL = 3000; // Update demo values every 3s
unsigned long lastHealthUpdate = 0;
const unsigned long HEALTH_UPDATE_INTERVAL = 2000; // 2 seconds

// Button debouncing
unsigned long lastButtonPress = 0;
const unsigned long DEBOUNCE_DELAY = 200;
bool lastButtonState = HIGH;

// Demo mode variables
unsigned long lastDemoUpdate = 0;
const unsigned long DEMO_UPDATE_INTERVAL = 3000; // 3 seconds

void setup() {
  Serial.begin(115200);
  
  // Initialize pins
  pinMode(SOS_BUTTON_PIN, INPUT_PULLUP);
  
  // Initialize GPS
  gpsSerial.begin(9600, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  
  // Initialize MAX30100
  Wire.begin();
  if (!pulseOximeter.begin()) {
    Serial.println("MAX30100 not found, using demo mode for health data");
  } else {
    pulseOximeter.setMode(MAX30100_MODE_SPO2_HR);
    pulseOximeter.setLedsCurrent(MAX30100_LED_CURR_7_6MA, MAX30100_LED_CURR_7_6MA);
    pulseOximeter.setLedsPulseWidth(MAX30100_SPC_PW_160US_16BITS);
    pulseOximeter.setSamplingRate(MAX30100_SAMPRATE_100HZ);
  }
  
  // Connect to WiFi (replace with your credentials)
  WiFi.begin("YourWiFiSSID", "YourWiFiPassword");
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Connecting to WiFi...");
  }
  Serial.println("WiFi connected");
  
  Serial.println("System ready");
}

void loop() {
  // Update GPS
  while (gpsSerial.available() > 0) {
    gps.encode(gpsSerial.read());
  }
  
  // Update health sensors
  updateHealthData();
  
  // Check for SOS button press (debounced edge detection)
  checkSOSButton();
  
  delay(10);
}

void updateHealthData() {
  unsigned long currentTime = millis();
  
  // Try to read from MAX30100
  bool sensorReadingSuccessful = false;
  
  if (pulseOximeter.begin()) {
    pulseOximeter.update();
    
    if (pulseOximeter.getHeartRate() > 0 && pulseOximeter.getSpO2() > 0) {
      lastBpm = pulseOximeter.getHeartRate();
      lastSpO2 = pulseOximeter.getSpO2();
      sensorReadingSuccessful = true;
      lastHealthUpdate = currentTime;
    }
  }
  
  // If no valid sensor reading for 5 seconds or sensor not available, use demo mode
  if (DEMO_MODE || !sensorReadingSuccessful || (currentTime - lastHealthUpdate > 5000)) {
    if (currentTime - lastDemoUpdate > DEMO_UPDATE_INTERVAL) {
      // Simulate small random variations in vitals
      lastBpm += random(-2, 3);  // small random drift
      lastSpO2 += random(-1, 2);
      
      // Constrain values within realistic limits
      lastBpm = constrain(lastBpm, BPM_MIN, BPM_MAX);
      lastSpO2 = constrain(lastSpO2, SPO2_MIN, SPO2_MAX);
      
      lastDemoUpdate = currentTime;
      Serial.println("Using demo mode for health data");
    }
  }
}

void checkSOSButton() {
  bool currentButtonState = digitalRead(SOS_BUTTON_PIN);
  unsigned long currentTime = millis();
  
  // Detect falling edge (button press)
  if (lastButtonState == HIGH && currentButtonState == LOW) {
    if (currentTime - lastButtonPress > DEBOUNCE_DELAY) {
      lastButtonPress = currentTime;
      sendTelemetry();
      Serial.println("SOS button pressed - telemetry sent");
    }
  }
  
  lastButtonState = currentButtonState;
}

void sendTelemetry() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi not connected");
    return;
  }
  
  // Get GPS coordinates or use fallback
  double lat, lng;
  if (gps.location.isValid()) {
    lat = gps.location.lat();
    lng = gps.location.lng();
  } else {
    // Fallback coordinates (Mombasa, Kenya)
    lat = -4.303875;
    lng = 39.553394;
    Serial.println("Using fallback GPS coordinates");
  }
  
  // Create JSON payload
  DynamicJsonDocument doc(1024);
  doc["deviceId"] = "watoto-esp32-1";
  doc["project"] = "watoto";
  doc["timestamp"] = millis();
  
  // Health data
  JsonObject health = doc.createNestedObject("health");
  health["bpm"] = lastBpm;
  health["spo2"] = lastSpO2;
  
  // GPS data
  JsonObject location = doc.createNestedObject("location");
  location["lat"] = lat;
  location["lng"] = lng;
  location["valid"] = gps.location.isValid();
  
  // Add sensor status
  doc["sensorStatus"] = pulseOximeter.begin() ? "OK" : "DEMO_MODE";
  
  String jsonString;
  serializeJson(doc, jsonString);
  
  // Send to server
  HTTPClient http;
  http.begin(BASE_URL + "/api/telemetry");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-token", DEVICE_TOKEN);
  
  int httpResponseCode = http.POST(jsonString);
  
  if (httpResponseCode == 200) {
    Serial.println("Telemetry sent successfully");
  } else {
    Serial.print("Error sending telemetry: ");
    Serial.println(httpResponseCode);
  }
  
  http.end();
}
