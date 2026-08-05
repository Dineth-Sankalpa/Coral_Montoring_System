# Real-Time Shallow Water Coral Health Monitoring System

This repo includes the attempt to make an affordable, modular, and open-source IoT solution designed for continuous 24/7 environmental and visual monitoring of shallow-water coral reefs (up to 200m from the shore) with full hardware + software, developed as the 5th-semester project for the Integrated Computer Engineering specialization under Computer Science and Engineering (CSE) in University of Moratuwa.

---

## 1. Project Overview & Problem Statement

Coral reefs face rapid degradation due to climate change and human activity, requiring constant environmental tracking. Existing industrial-grade marine monitoring systems are prohibitively expensive and typically built for deep-sea research. 
Our client: Prof. Rangika Halwathura, highlighted a critical gap: **the lack of an affordable, live, 24/7 shallow-water monitoring system.** So this fills the gap by splitting the architecture into a low-cost, 3D-printed submerged sensor node and a surface solar-powered buoy.

---

## 2. Minimum Viable Product (MVP) Requirements

Through active client consultations, the project scope was refined to balance tight budget constraints with engineering feasibility, and this will act as the first step towards a great journey ahead. 

### In-Scope (MVP Features)
* **Physicochemical Sensors:** Water Temperature, pH, and Salinity (Electrical Conductivity).
* **Panoramic Imaging:** 4x directional cameras capturing images periodically to visually track coral bleaching.
* **Tracking:** Dedicated GPS module on the buoy to track the location.
* **Data Transmission:** High-speed, long-range Wi-Fi link from the buoy to a shore-based receiver (as the deployment happens within 100m–200m range from the shore).
* **Biofouling Mitigation:** Integrated UV-C light to prevent algae growth on the lens and the sensor surfaces.

### Out-of-Scope (Deferred to Phase 2)
* **Nitrate & Phosphate Sensing:** Excluded because low-cost Ion-Selective Electrodes (ISE) fail rapidly in saltwater, and industrial optical/ion sensors are out of the budget.
https://www.boquinstrument.com/ion-meter-sensor-supplier-manufacturer.html?source_campaign=GSA-Ion-Sensor-20250122&keyword=nitrate%20sensor&gad_source=1&gad_campaignid=22126021380&gclid=CjwKCAjwvNfSBhBiEiwAyaGMCfXmBpUt_OeXVnwbObcWEDIbx8zhI3gvIHb0QwKAROPT6xeKxZinuhoCsf4QAvD_BwE
* **Live Video Streaming:** Excluded to preserve power and compute resources. The supposed system instead transmits periodic photographs from the node.

---

## 3. System Architecture

The project is divided into three major engineering subsystems: Submerged Node, Surface Buoy, and Web Interface.
<img width="1920" height="1080" alt="Your paragraph text (2)" src="https://github.com/user-attachments/assets/7fbba841-e36d-4779-ae2f-9088669896d0" />
<img width="1920" height="1080" alt="Your paragraph text (4)" src="https://github.com/user-attachments/assets/d639104b-e87f-4bf2-9438-9aeb9367e747" />
<img width="1920" height="1080" alt="Your paragraph text (5)" src="https://github.com/user-attachments/assets/1241dbc7-382e-4642-bee6-8ae572daba7b" />



### 3.1 Mechanical & Structural Design
* **Submerged Node Enclosure:** Custom-engineered 3D-printed **PETG enclosure** coated internally and externally with marine-grade epoxy resin to achieve total impermeability under shallow water pressure. The optical core features a clear acrylic dome.
* **Tension Decoupling:** To ensure waves and tides do not rip the electrical lines apart, a heavy nylon rope takes 100% of the mechanical tension between the buoy and the seabed rock anchor. The power/data wires run loosely inside a flexible, sealed garden hose zip-tied to the rope.
* **Seabed Anchor Mounting:** A marine grade HDPE baseplate with a 316L Stainless Steel nut/washer configuration mounts directly onto an underwater rock bolt.

### 3.2 Power Architecture (24V Transmission)
* **Buoy Side:** A highly durable and rechargeable **LiFePO4 battery** (backed by a solar panel array) supplies power, which is boosted to 24V DC for efficient transmission.
* **Submerged Node Side:** A buck regulator steps the incoming 24V back down to stable **5V and 3.3V rails** to power the microcontrollers and sensors.

### 3.3 Data Flow & Edge Compute Topology
* **Intra-Node Communication:** The submerged node utilizes a master-slave configuration. An **ESP32-S3 acts as the Master Controller**, coordinating sensor polling. 
* **Image Acquisition:** Four **ESP32-CAM modules (OV2640)** are triggered sequentially. Once an image is captured, it is transferred to the Master ESP32-S3 via high-speed **UART Serial / ESP-NOW wireless protocol** inside the dome.
* **Buoy to Shore Link:** The Master board sends compiled sensor arrays and image data up the communication line to the buoy, which beams it to the shore using an ESP32 equipped with an external antenna over standard Wi-Fi.

---

## 🛠️ 4. Bill of Materials (BOM) & Budget

| Category | Component Description | Qty | Estimated Cost (LKR Equivalent) |
| :--- | :--- | :--- | :--- |
| **Compute** | ESP32-S3 (Master Core) | 1 | ~2,000 LKR |
| **Compute** | ESP32-CAM Modules with OV2640 Lenses | 4 | ~10,000 LKR (Total) |
| **Sensors** | DS18B20 Waterproof Temperature Probe | 1 | ~300 LKR |
| **Sensors** | Analog pH Sensor Board + BNC Electrode Probe | 1 | ~5,000 LKR |
| **Sensors** | DIY Electrical Conductivity (Salinity) Module | 1 | ~1,500 LKR |
| **Telemetry** | [Neo-6M Dedicated GPS Module](https://www.duino.lk/product/neo6mv2-new-neo-6m-gps-module/) | 1 | ~2,000 LKR |
| **Power** | [12V LiFePO4 Rechargeable Battery](https://www.duino.lk/product/32700-3-2v-6000mah-lifepo4-battery/) + Solar Panel + PWM Controller | 1 Setup | ~8,000 LKR |
| **Power** | DC-DC Step-Up (Boost) & Step-Down (Buck) Converters | 1 Pair | ~1,500 LKR |
| **Mechanical** | PETG Filament + Marine Epoxy + Acrylic Dome + Fasteners | Custom | NF |
| **Tether** | 200m Nylon Tension Rope + Flexible Protective Hose + Wiring | 1 Set | NF |
| **Anti-Fouling**| Deep UV-C LEDs (275nm) for optical cleaning | 1 Set | NF |
| **TOTAL** | **Estimated MVP Prototype Hardware Cost** | | **???? LKR** |

<img width="1920" height="1080" alt="GND (3)" src="https://github.com/user-attachments/assets/fd9542fa-c044-42d3-98a3-9271d56681c7" />

---

## 5. Progress, Research & Engineering Decisions

### Requirement analysis
* I went to meet with Prof. Rangika and discussed about the requirements he needed for this system.
* His requirements were, this monitoring system should be able to monitor the PH levels, Salinity of the Water, Dissolved NP levels, Dissolved Oxygen levels and the temperature. In addition to that he mentioned, it's better to have an visual output from the node as well.
<img width="1920" height="1080" alt="GND (2)" src="https://github.com/user-attachments/assets/eb981741-2769-43d2-afc4-e5672694f654" />

### The Cellular vs. Local Network Pivot
* *Initial Idea:* Use a SIM808 GSM/GPS module to transmit data over cellular.
* *Problem Encountered:* SIM808 is a 2G-only module, a network standard currently being phased out in Sri Lanka by major telecommunication providers. 4G modules (like SIM7600E) exceeded the budget limits (lkr 10000+).
* *Engineering Solution:* Shifted to standard **Wi-Fi using a Directional Antenna Array**. Because the deployment is strictly within 200m of the open ocean shore, clear line-of-sight allows high-speed Wi-Fi transmission at zero operating cost.

### Battery Technology Selection
* *Initial Idea:* Explored standard Lithium-Polymer (Li-Po) options.
* *Engineering Solution:* Selected **LiFePO4 (Lithium Iron Phosphate)**. Unlike standard consumer Li-ion, LiFePO4 is highly rechargeable, handles high marine surface temperatures safely without swelling, and holds up to harsh environment use cases.

### Biofouling Engineering
* *Problem Encountered:* In shallow tropical waters, marine algae films cover transparent glass/acrylic surfaces within days, completely blinding camera sensors.
* *Engineering Solution:* Integrated localized **UV-C LEDs** inside the transparent dome scheduled to flash at low-use hours (e.g., midnight) to naturally decompose forming organic bio-layers without physically scratching the lens.

### pH sensor
* Managed to find a pH sensor from Unitec trading,15,1st cross street, Col 11. This set comes with a pH probe, storing solution (3M KCl) and a 4520c signal conditioning module for around LKR 3950
* As the Esp32 works with 3.3v, the signal output from the sensor (5v) taken down to 3.3v by the resistor bridge as shown below.

<img width="1920" height="1080" alt="GND" src="https://github.com/user-attachments/assets/dd27bd12-719b-43be-963c-0db5b59990e3" />

* pH=7.0 value should be set as 2.5v if this is working with 5v but we have stepped it down to 3.3v, the corresponding value should be around 1.66v.
* We can set the baseline for 7.0 value by shorting the BNC connected with a wire and adjust the potentiometer near the BNC connecter until the voltage output reach to 1.66v.
* Then we can use buffer solutions for further calibrations. In sri lankan market the best solution I found was this [buffer powder in tronic.lk](https://tronic.lk/product/ph-probe-tester-buffer-powder?srsltid=AfmBOoqrE6B1DfwlBoNQCu2Lgl0snx9rx_WNbz8ERPkGsROOOEMA8BTg/) for just LKR 200
  
  <img width="1920" height="1080" alt="GND (1)" src="https://github.com/user-attachments/assets/a4690ac7-e246-4dd2-8426-efaba970ac62" />

### EC TDS Sensor
* Power the sensor strictly via the ESP32's 3.3V pin to avoid destroying the 3.3V-limited ADC pins.
* Clean the probe's invisible factory coating with alcohol, and note that the ESP32's ADC dead zone (<0.1V) may cause clean tap water to falsely read as 0.
* Calculation: Convert the raw analog reading to voltage (V), then use the standard curve: TDS=(133.42⋅V 
3
 −255.86⋅V 
2
 +857.39⋅V)⋅0.5.
* Strictly for freshwater (0–2,000 ppm). It physically cannot measure saltwater (~35,000 ppm) due to immediate signal clipping and rapid galvanic corrosion

<img width="960" height="1000" alt="WhatsApp Image 2026-08-04 at 1 34 33 AM" src="https://github.com/user-attachments/assets/7e07e91c-604d-4152-b3c6-79f1a266167c" />


---

# SEAWAVE - SOFTWARE IMPLEMENTATION

A dark-themed React dashboard for a coral monitoring system. The site includes:

- Landing page with coral importance and supporting statements
- Authentication flow with account creation and login
- Device onboarding / welcome page for registering a buoy device
- Monitoring dashboard with underwater sensor gauges, camera views, and GPS preview

<img width="1366" height="768" alt="Untitled (Website)" src="https://github.com/user-attachments/assets/91908752-f774-4d6a-bfef-04c5bbcd49ca" />

<img width="1476" height="917" alt="image" src="https://github.com/user-attachments/assets/571c1da5-a7c0-4a67-830b-35d661386612" />



## Run locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start development server:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```

## Supabase setup

1. In Supabase, create a project and open the SQL editor.
2. Copy and paste the SQL from `supabase.sql` to create the schema and access policies.
3. In Supabase project settings, copy the `Project URL` and the `anon` public API key.
4. Create a `.env` file in the project root with:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_KEY=your-anon-public-key
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   SUPABASE_STORAGE_BUCKET=device-images
   PORT=3001
   ```
5. Restart the development server after adding `.env`.

## Ingestion API

A backend ingestion endpoint is now included in `server/index.js`.

- Start the ingestion API:
  ```bash
  npm run server
  ```
- Health check:
  ```bash
  curl http://localhost:3001/api/health
  ```
- POST sensor + image payload:
  ```bash
  curl -X POST http://localhost:3001/api/ingest \
    -F "deviceId=DEMO0001" \
    -F "username=demo" \
    -F "timestamp=2026-07-31T08:18:29Z" \
    -F "ph=8.2" \
    -F "temperature=28.5" \
    -F "salinity=33.5" \
    -F "lat=17.501" \
    -F "lng=73.501" \
    -F "buoyTemp=26.3" \
    -F "battery=87" \
    -F "photo1=@/path/to/photo1.jpg" \
    -F "photo2=@/path/to/photo2.jpg" \
    -F "photo3=@/path/to/photo3.jpg" \
    -F "photo4=@/path/to/photo4.jpg"
  ```

The endpoint:
- upserts the device row into the `devices` table
- inserts one consolidated sample row into `readings`
- uploads the four image files into your Supabase Storage bucket
- records image references in the `images` table

## Notes

- The app is built to use Supabase for account/profile storage and sensor history. If Supabase is not available, it falls back to localStorage.
- The sample SQL includes a demo account (`demo` / `demo123`) and a starter device.
- The Storage bucket must be public or you must adjust the front-end to generate signed URLs.
- Do not commit `.env` into version control.

## 6. Project Roadmap & Next Steps

- [ ] **Phase 1 (Current):** System architecture definition, client sign-off, and component procurement.
- [ ] **Phase 2:** 3D Printing of the enclosure core, epoxy testing, and sealing verification.
- [ ] **Phase 3:** Programming intra-node ESP-NOW/UART communication between CAM units and Master core.
- [ ] **Phase 4:** Developing the solar charging circuit, step-up/down validation over a mock 200m wire spool.
- [ ] **Phase 5:** Cloud setup (Database integration) and frontend dashboard configuration for real-time visualization.
