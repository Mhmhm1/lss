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

// Commands polling
unsigned long lastCmdMs = 0;
static String lastHandledCmdId = "";

// --- SOS debounce + edge detect (send once per press) ---
static bool sosLastRawPressed = false;
static bool sosStablePressed = false;
static unsigned long sosLastChangeMs = 0;

static const unsigned long SOS_DEBOUNCE_MS = 50;
static const unsigned long SOS_COOLDOWN_MS = 1500;
static unsigned long lastSosSentMs = 0;

void onBeatDetected() {}

void wifiConnect() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(250);
  }
}

bool httpPostJson(const String& path, const String& body) {
  if (WiFi.status() != WL_CONNECTED) return false;

  HTTPClient http;
  http.begin(String(BASE_URL) + path);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-token", DEVICE_TOKEN);
  int code = http.POST(body);
  http.end();

  return code >= 200 && code < 300;
}

String httpGet(const String& path) {
  if (WiFi.status() != WL_CONNECTED) return "";

  HTTPClient http;
  http.begin(String(BASE_URL) + path);
  http.addHeader("x-device-token", DEVICE_TOKEN);
  int code = http.GET();
  String out = (code >= 200 && code < 300) ? http.getString() : "";
  http.end();

  return out;
}

void setupMax30100() {
  Wire.begin(I2C_SDA, I2C_SCL);

  if (!pox.begin()) {
    poxOk = false;
    Serial.println("MAX30100 not found, will use demo mode");
    return;
  }

  poxOk = true;
  pox.setOnBeatDetectedCallback(onBeatDetected);
  pox.setIRLedCurrent(MAX30100_LED_CURR_27_1MA);
  Serial.println("MAX30100 initialized successfully");
}

void updateHealthData() {
  unsigned long currentTime = millis();
  bool sensorReadingSuccessful = false;
  
  // Try to read from MAX30100
  if (poxOk) {
    pox.update();
    float currentBpm = pox.getHeartRate();
    float currentSpO2 = pox.getSpO2();
    
    if (currentBpm > 0 && currentSpO2 > 0) {
      lastBpm = currentBpm;
      lastSpO2 = currentSpO2;
      sensorReadingSuccessful = true;
      lastHealthUpdate = currentTime;
    }
  }
  
  // Use demo mode if:
  // 1. DEMO_MODE is enabled
  // 2. Sensor not working
  // 3. No valid readings for too long
  bool useDemoMode = DEMO_MODE || !poxOk || !sensorReadingSuccessful || (currentTime - lastHealthUpdate > HEALTH_TIMEOUT_MS);
  
  if (useDemoMode && (currentTime - lastDemoUpdate > DEMO_UPDATE_INTERVAL)) {
    // Simulate small random variations in vitals
    lastBpm += random(-2, 3);  // small random drift
    lastSpO2 += random(-1, 2);
    
    // Constrain values within realistic limits
    lastBpm = constrain(lastBpm, BPM_MIN, BPM_MAX);
    lastSpO2 = constrain(lastSpO2, SPO2_MIN, SPO2_MAX);
    
    lastDemoUpdate = currentTime;
    
    if (useDemoMode && !sensorReadingSuccessful) {
      Serial.println("Using demo mode for health data");
    }
  }
}

void updateSosButton() {
  const bool rawPressed = (digitalRead(SOS_PIN) == LOW); // INPUT_PULLUP

  if (rawPressed != sosLastRawPressed) {
    sosLastRawPressed = rawPressed;
    sosLastChangeMs = millis();
  }

  if (millis() - sosLastChangeMs > SOS_DEBOUNCE_MS) {
    sosStablePressed = sosLastRawPressed;
  }
}

bool getSosPressedEvent() {
  static bool lastStable = false;
  const bool event = (!lastStable && sosStablePressed); // rising edge
  lastStable = sosStablePressed;
  return event;
}

void getLatLng(double& lat, double& lng, bool& gpsValid) {
  gpsValid = gps.location.isValid();
  lat = gpsValid ? gps.location.lat() : FALLBACK_LAT;
  lng = gpsValid ? gps.location.lng() : FALLBACK_LNG;
}

void sendSosEventOnce() {
  double lat = 0.0;
  double lng = 0.0;
  bool gpsValid = false;
  getLatLng(lat, lng, gpsValid);

  String sos = "{";
  sos += "\"type\":\"sos\",";
  sos += "\"lat\":" + String(lat, 6) + ",";
  sos += "\"lng\":" + String(lng, 6) + ",";
  sos += "\"gpsValid\":" + String(gpsValid ? "true" : "false") + ",";
  sos += "\"pressed\":true,";
  sos += "\"bpm\":" + String(lastBpm, 1) + ",";
  sos += "\"spo2\":" + String(lastSpO2, 1) + ",";
  sos += "\"sensorStatus\":\"" + String((poxOk && (millis() - lastHealthUpdate < HEALTH_TIMEOUT_MS)) ? "OK" : "DEMO_MODE") + "\"";
  sos += "}";

  httpPostJson("/api/telemetry", sos);
}

String extractJsonStringField(const String& json, const String& fieldName) {
  // Very small extractor: finds `"fieldName":"VALUE"` 
  String key = "\"" + fieldName + "\":\"";
  int start = json.indexOf(key);
  if (start < 0) return "";
  start += key.length();
  int end = json.indexOf("\"", start);
  if (end < 0) return "";
  return json.substring(start, end);
}

void setup() {
  Serial.begin(115200);

  pinMode(SOS_PIN, INPUT_PULLUP);

  GPSSerial.begin(9600, SERIAL_8N1, GPS_RX, GPS_TX);

  setupMax30100();
  wifiConnect();
  
  Serial.println("System ready - Demo mode: " + String(DEMO_MODE ? "ON" : "OFF"));
}

void loop() {
  // GPS decode
  while (GPSSerial.available()) {
    gps.encode(GPSSerial.read());
  }

  // Update health data (with demo mode fallback)
  updateHealthData();

  // SOS button
  updateSosButton();
  const bool pressedEvent = getSosPressedEvent();

  // ONLY SEND TELEMETRY WHEN BUTTON IS PRESSED
  if (pressedEvent && (millis() - lastSosSentMs > SOS_COOLDOWN_MS)) {
    lastSosSentMs = millis();
    sendSosEventOnce();
    Serial.println("SOS sent - BPM: " + String(lastBpm, 1) + " SpO2: " + String(lastSpO2, 1));
  }

  // Poll commands every 500ms, but handle each command only once
  if (millis() - lastCmdMs > 500) {
    lastCmdMs = millis();
    String resp = httpGet(String("/api/commands/") + DEVICE_ID);

    // resp looks like: {"ok":true,"command":{"id":"...","ts":...,"deviceId":"...","command":{"kind":"sos_ack"}}}
    if (resp.length() == 0) return;

    String cmdId = extractJsonStringField(resp, "id");
    if (cmdId.length() == 0) return;

    // Dedup: only process if new
    if (cmdId == lastHandledCmdId) return;

    // Only now we check kind
    if (resp.indexOf("\"kind\":\"sos_ack\"") >= 0) {
      httpPostJson("/api/telemetry", "{\"type\":\"sos_ack_received\"}");
    }

    lastHandledCmdId = cmdId;
  }
}
