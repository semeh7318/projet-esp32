#include <WiFi.h>
#include <HTTPClient.h>
constexpr uint8_t BUTTON_PIN=27,LED_PIN=26,MAX_ALERT_TRIES=5;
constexpr unsigned long DEBOUNCE_MS=250,HEARTBEAT_MS=30000,ALERT_HOLD_MS=5000,RETRY_MS=3000,FAIL_HOLD_MS=10000,PULSE_MS=3000,PULSE_ON_MS=60;
const char* WIFI_SSID="YOUR_WIFI_NAME";const char* WIFI_PASSWORD="YOUR_WIFI_PASSWORD";
const char* SERVER="http://192.168.1.100:5000";const char* DEVICE_KEY="same-value-as-ESP32_API_KEY-in-env";
const char* DEVICE_ID="LEONI-FLOOR-A-01";const char* LOCATION="Production Floor A";
volatile bool buttonPressed=false;volatile unsigned long interruptAt=0;
unsigned long lastHeartbeat=0,lastTry=0,stateSince=0;uint8_t alertTries=0;
enum LedState{IDLE,SENDING,DELIVERED,FAILED};LedState state=IDLE;
void IRAM_ATTR onButtonPress(){unsigned long now=millis();if(now-interruptAt>DEBOUNCE_MS){buttonPressed=true;interruptAt=now;}}
String deviceBody(){return "{\"deviceId\":\""+String(DEVICE_ID)+"\",\"location\":\""+String(LOCATION)+"\"}";}
bool postJson(const String& route,const String& body){if(WiFi.status()!=WL_CONNECTED)return false;HTTPClient http;http.setTimeout(3000);http.begin(String(SERVER)+route);http.addHeader("Content-Type","application/json");http.addHeader("x-device-key",DEVICE_KEY);int code=http.POST(body);http.end();Serial.printf("POST %s -> %d\n",route.c_str(),code);return code>=200&&code<300;}
void connectWiFi(){WiFi.mode(WIFI_STA);WiFi.begin(WIFI_SSID,WIFI_PASSWORD);unsigned long started=millis();while(WiFi.status()!=WL_CONNECTED&&millis()-started<15000){digitalWrite(LED_PIN,!digitalRead(LED_PIN));delay(250);}digitalWrite(LED_PIN,LOW);}
void enter(LedState next){state=next;stateSince=millis();}
// Solid = alert delivered, fast blink = still sending, slow blink = delivery failed, brief pulse = idle and healthy.
void updateLed(){unsigned long now=millis(),held=now-stateSince;
  switch(state){
    case SENDING:digitalWrite(LED_PIN,(now/100)%2);return;
    case DELIVERED:if(held<ALERT_HOLD_MS){digitalWrite(LED_PIN,HIGH);return;}enter(IDLE);break;
    case FAILED:if(held<FAIL_HOLD_MS){digitalWrite(LED_PIN,(now/500)%2);return;}enter(IDLE);break;
    default:break;}
  digitalWrite(LED_PIN,WiFi.status()==WL_CONNECTED&&now%PULSE_MS<PULSE_ON_MS);}
void setup(){Serial.begin(115200);pinMode(BUTTON_PIN,INPUT_PULLUP);pinMode(LED_PIN,OUTPUT);attachInterrupt(digitalPinToInterrupt(BUTTON_PIN),onButtonPress,FALLING);connectWiFi();lastHeartbeat=millis()-HEARTBEAT_MS;}
void loop(){
  if(WiFi.status()!=WL_CONNECTED)connectWiFi();
  if(buttonPressed){noInterrupts();buttonPressed=false;interrupts();alertTries=0;lastTry=millis()-RETRY_MS;enter(SENDING);}
  if(state==SENDING&&millis()-lastTry>=RETRY_MS){lastTry=millis();alertTries++;
    if(postJson("/api/emergency/trigger",deviceBody()))enter(DELIVERED);
    else if(alertTries>=MAX_ALERT_TRIES){Serial.println("ALERT UNDELIVERED - use the backup procedure");enter(FAILED);}}
  if(millis()-lastHeartbeat>=HEARTBEAT_MS){postJson("/api/devices/heartbeat",deviceBody());lastHeartbeat=millis();}
  updateLed();delay(10);}
