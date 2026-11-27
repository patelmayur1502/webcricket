# 🏏 Antigravity Cricket Pro 3D

An advanced, broadcast-grade 3D Cricket Web Game built with **Three.js** and **Web Audio API**, featuring **next-gen graphics, 20+ specialized cricket shots across every length and direction, difficulty modes from Easy to Expert, high-precision swipe timing & power mechanics, and full webcam motion tracking**.

---

## 🌟 Key Features

### 1. 🎚️ 4 Difficulty Modes (Easy to Expert)
Switch difficulty anytime from the top broadcast bar:
* **🟢 Easy**: Gentle ball speed (100–118 km/h), gentle swing, wide timing window (±55ms sweet spot), glowing **3D Pitch Landing Marker** permanently visible showing bounce line & length.
* **🟡 Medium (Default)**: Standard international pace (130–144 km/h), realistic swing & spin, standard timing window (±30ms), pitch landing marker flashes briefly on bowler release.
* **🟠 Hard**: Express pace (144–154 km/h), late swing, tighter timing window (±18ms), pitch landing marker hidden (read delivery from bowler's hand!).
* **🔴 Expert**: Lethal Shoaib / Starc express pace (152–164 km/h), sudden deceptive **mystery balls** (slower cutters, reverse swinging yorkers, climbing bouncers), razor-sharp timing window (±10ms), and hyper-athletic boundary-saving fielders.

---

### 2. ⚡ Immediate Swipe Mechanics (Timing + Power)
* **Zero-Lag Immediate Trigger**: Previously, swipes only fired on `pointerup`. Now, the shot triggers **immediately** the moment your swipe vector is established, matching your exact physical swing timing.
* **Swipe Velocity $\to$ Power (35% to 100%)**:
  * **Blistering fast swipe** ($\ge 1.6\text{ px/ms}$) $\to$ **95–100% Power** (Max bat speed, exit velocity up to 169 km/h, 100m+ sixes!).
  * **Controlled stroke** ($\approx 0.9\text{ px/ms}$) $\to$ **75–85% Power** (Solid placement through gaps for 4s).
  * **Gentle flick / soft touch** ($\le 0.5\text{ px/ms}$) $\to$ **45–60% Power** (Soft-hands drop and run).
* **Exact Millisecond Timing HUD**: Shows deviation in milliseconds (e.g. `PERFECT (+12ms)`, `EARLY (-45ms)`, `LATE (+60ms)`).
* **Floating Neon Power Badge**: Pops up right at your swipe point showing `⚡ 96% POWER`.

---

### 3. 🏏 20+ Specialized Shots Across Every Length & Direction

| Bowling Length | Off-Side (Left) | Straight (Center) | Leg-Side (Right) | Behind / Scoop | Defense / Leave |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Yorker** | **Yorker Squeeze** (Late carve past point/gully) | **Dig-Out Push** (Jam-down straight) | **Helicopter Shot** (MSD Six) & **Flick Off Toes** | **Paddle Scoop** (Dilscoop over keeper) | **Forward Defense** |
| **Full Pitch** | **Cover Drive**, **Lofted Cover Drive**, **Inside-Out Loft** | **Straight Drive**, **Downtown Loft (Six)** | **On-Drive**, **Pick-Up Six**, **Midwicket Flick** | **Reverse Sweep** (Switch hit) | **Forward Defense** |
| **Good Length** | **Square Drive**, **Backfoot Punch** | **Straight Drive**, **Stand & Deliver** | **Mid-Wicket Flick**, **Leg Glance** | **Reverse Sweep**, **Paddle Scoop** | **Forward Defense** |
| **Short Pitch** | **Square Cut**, **Late Cut** | **Backfoot Punch** | **Pull Shot**, **Lofted Pull (Six)** | **Slash Over Third Man** | **Backfoot Defense** |
| **Bouncer** | **Upper Cut** (Sachin/Sehwag 6 over 3rd man) | **Evade / Sway** | **Hook Shot** (Aerial over fine leg) | **Upper Cut** | **Duck & Weave** (Ducking under bouncer) |

---

### 4. 🎮 Controls
* **👆 Touch / Swipe / Mouse**: Swipe in any direction across the screen with variable velocity.
* **📷 Camera Batting (Webcam)**: Click **"Camera Batting"**, stand back, and swing your arm/bat!
* **⌨️ Keyboard**:
  * `Space`: Auto Swing / Directional Drive (use with `WASD` / `Arrows`)
  * `1`: Cover Drive
  * `2`: Straight Drive
  * `3`: Pull Shot
  * `4`: Square Cut
  * `5`: Helicopter Shot
  * `6`: Lofted Cover Drive
  * `7`: Upper Cut
  * `8`: Paddle Scoop
  * `R`: Reverse Sweep
  * `D`: Forward Defense / Duck
  * `U`: Upper Cut
  * `H`: Helicopter Shot

---

## 🚀 Running the Game
Live now at:
```
http://localhost:5173/
```
To run again:
```bash
cd /home/ubuntu/.gemini/antigravity-cli/scratch/cricket-pro-3d
npm run dev
```
