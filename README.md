# Global Conflict Map

Interactive **MapLibre GL JS** global open-source intelligence (OSINT) situation map tracking active armed conflicts worldwide, conflict airspace advisories, live global military aviation, GNSS jamming hotspots, and internet connectivity disruptions.

**Live Map (GitHub Pages):** https://mmg327.github.io/global-osint-map/

---

## Keyless Live Data Layers (30-Minute Auto-Refresh)

- **Global Conflict Baseline & Auto-Geolocated News (`data/events.geojson`):** Curated verified conflict zones across **Americas**, **Ukraine/Europe**, **Middle East/Persian Gulf**, **Africa**, and **Asia**, merged with automated GDELT 2.0 Doc + BBC World / Al Jazeera / Guardian / Google News RSS feeds and rendered with **smart MapLibre clustering** at global zoom.
- **Active Conflict Zone Airspace (`data/airspace.geojson`):** EASA CZIB & FAA NOTAM/SFAR advisory polygons (Havana `MUFH`, Ukraine, Tehran `OIIX`, Baghdad `ORBB`, Persian Gulf, Beirut/Western Damascus, Sana'a `OYSC`, Khartoum `HSSS`).
- **Live Global Military Aviation (`data/aircraft.geojson`):** Keyless worldwide Mode-S/ADS-B military tracks from `opendata.adsb.fi/api/v2/mil`.
- **Multi-Country Internet Monitor (`data/ioda.json`):** Georgia Tech IODA v2 global outage alerts + 48-hour BGP and active-probing sparklines for 8 monitored conflict states (`UA`, `IR`, `PS`, `YE`, `SD`, `MM`, `AF`, `CU`).
- **Optional Overlays (Off by default to keep the map uncluttered):**
  - **Global GPS / GNSS Jamming Hotspots (`data/gpsjam.geojson`):** Top daily H3-4 interference cells (`>= 5%` degraded) from `gpsjam.org`.
  - **Strategic Maritime Chokepoints, Bases & Energy (`data/infrastructure.geojson`):** 24 key global chokepoints and bases.
  - **Live U.S. FAA TFR Polygons (`data/tfrs.geojson`)** and **USGS Global M4.8+ Seismic Feed (`data/seismic.geojson`)**.
- **3D View & Adaptive Light/Dark UI:** Zero-key AWS Terrarium 3D terrain + OpenFreeMap extruded buildings, adaptive Light/Dark surfaces, and mobile-first thumb-zone controls.
