# 🧊 Thin Ice

**Is that frozen lake safe to walk on?** Thin Ice estimates lake ice thickness from real weather data using physics, and guides you step by step if someone falls through.

**Live app:** https://thin-ice-gamma.vercel.app

Built for **Hackstead: Winterfest 2026**, theme: *Winter Emergency Services*.

## The problem
Every winter, people fall through ice on lakes and ponds, and most of them simply guessed the ice was thick enough. Ice thickness depends on how cold it has been, and for how long. That's something you can calculate.

## What it does
1. **Check the ice:** search for a lake, use your location, or tap the map. The app downloads ~3 months of daily temperatures (Open-Meteo) and estimates ice thickness.
2. **Clear verdict:** STAY OFF / walking / snowmobile / car / truck, with a cross-section drawing of the ice.
3. **Ice over time:** a chart of the last 3 months plus the 7-day forecast, so you can see if ice is growing or thinning.
4. **Measured it yourself?** Enter a real measurement (white ice counts as half strength).
5. **"I fell through" mode:** a big button starts a guided **1-10-1** survival timer (1 min breathing, 10 min to get out, 1 hr before hypothermia), keeps the screen awake, and texts your GPS location.
6. **Help someone:** Reach, Throw, Row, Don't Go rescue steps.
7. **Works offline:** installable on your phone, and it remembers your last check.

## The science
- **Freezing degree days (FDD):** add up how far below 0 °C each day's mean temperature was. Warm days subtract.
- **Stefan's equation (1891):** `thickness (cm) = α × √FDD`. α is 2.7 for clear windswept ice, 2.0 with a little snow, 1.4 with deep snow (snow insulates), and 1.0 for rivers.

## Built with
- Plain HTML, CSS, JavaScript (no framework)
- [Open-Meteo](https://open-meteo.com) weather + geocoding APIs (free, no key)
- [Leaflet](https://leafletjs.com) + OpenStreetMap for the map
- Service worker + web manifest for offline / install

## Run it
Any static server works:
```bash
python3 -m http.server 5173
```
Then open http://localhost:5173.

## Disclaimer
Thin Ice gives estimates for awareness and learning. Ice thickness varies across a lake. Always check with a test hole, never go out alone, and carry ice picks.
