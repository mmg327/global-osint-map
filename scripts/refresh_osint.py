#!/usr/bin/env python3
"""
Automated Global Conflict & OSINT Refresh Pipeline.

Runs every 30 minutes via GitHub Actions with zero API keys required
(Python 3.10+ stdlib + lightweight `h3` wheel for GPSJam hex boundaries).

Sources:
  1. Hand-curated verified baseline: data/curated-events.json
  2. GDELT 2.0 Doc API (global conflict dispatches, with 429 retry)
  3. BBC World, Al Jazeera, The Guardian World & Google News Conflict RSS
  4. adsb.fi Open Military ADS-B API (live global military aircraft)
  5. FAA TFR GeoServer WFS + TFR List API (live U.S. security/VIP airspace polygons)
  6. Georgia Tech IODA v2 API (global outage alerts + 8 monitored conflict countries)
  7. GPSJam daily H3-4 dataset (global high/moderate GPS/GNSS interference hexes)
  8. USGS Earthquake/Blast GeoJSON API (7-day M4.8+ global feed)
"""

from __future__ import annotations

import csv
import email.utils
import hashlib
import io
import json
import math
import re
import statistics
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

try:
    import h3  # type: ignore
except ImportError:
    h3 = None

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
CURATED_PATH = DATA_DIR / "curated-events.json"
EVENTS_GEOJSON_PATH = DATA_DIR / "events.geojson"
FEED_JSON_PATH = DATA_DIR / "feed.json"
AIRCRAFT_GEOJSON_PATH = DATA_DIR / "aircraft.geojson"
TFRS_GEOJSON_PATH = DATA_DIR / "tfrs.geojson"
IODA_JSON_PATH = DATA_DIR / "ioda.json"
GPSJAM_GEOJSON_PATH = DATA_DIR / "gpsjam.geojson"
SEISMIC_GEOJSON_PATH = DATA_DIR / "seismic.geojson"
META_JSON_PATH = DATA_DIR / "meta.json"

USER_AGENT = "GlobalOSINTMapBot/1.0 (+https://github.com/mmg327/global-osint-map)"
HTTP_TIMEOUT = 22

# Monitored conflict countries for 48h IODA connectivity sparklines
IODA_COUNTRIES: list[tuple[str, str, str]] = [
    ("UA", "Ukraine", "ukraine"),
    ("IR", "Iran", "mideast"),
    ("PS", "Palestine", "mideast"),
    ("YE", "Yemen", "mideast"),
    ("SD", "Sudan", "africa"),
    ("MM", "Myanmar", "asia"),
    ("AF", "Afghanistan", "asia"),
    ("CU", "Cuba", "americas"),
]

# Global conflict gazetteer for automatic geolocation of live wire reports
GAZETTEER: list[dict[str, Any]] = [
    # Americas
    {"name": "Casablanca / Port of Havana, Cuba", "theater": "americas", "coords": [-82.3418, 23.1489], "patterns": [r"\bcasablanca\b", r"\bport of havana\b", r"\bhavana bay\b", r"\bhavana harbor\b"]},
    {"name": "Havana, Cuba", "theater": "americas", "coords": [-82.3666, 23.1136], "patterns": [r"\bhavana\b", r"\bla habana\b", r"\bcuba\b", r"\bcuban\b"]},
    {"name": "Guantánamo Bay, Cuba", "theater": "americas", "coords": [-75.0970, 19.9065], "patterns": [r"\bguant[aá]namo\b"]},
    {"name": "Port-au-Prince, Haiti", "theater": "americas", "coords": [-72.3074, 18.5944], "patterns": [r"\bhaiti\b", r"\bport-au-prince\b"]},
    {"name": "Caracas, Venezuela", "theater": "americas", "coords": [-66.9036, 10.4806], "patterns": [r"\bvenezuela\b", r"\bcaracas\b"]},
    {"name": "Sinaloa / Culiacán, Mexico", "theater": "americas", "coords": [-107.3940, 24.8091], "patterns": [r"\bsinaloa\b", r"\bculiac[aá]n\b"]},
    {"name": "Catatumbo / Cauca, Colombia", "theater": "americas", "coords": [-72.9000, 8.6000], "patterns": [r"\bcatatumbo\b", r"\belns?\b.*colombia", r"\bcolombia\b.*(?:rebel|guerrilla|clash)"]},
    # Europe / Ukraine
    {"name": "Kyiv, Ukraine", "theater": "ukraine", "coords": [30.5234, 50.4501], "patterns": [r"\bkyiv\b", r"\bkiev\b"]},
    {"name": "Kharkiv, Ukraine", "theater": "ukraine", "coords": [36.2304, 49.9935], "patterns": [r"\bkharkiv\b", r"\bkupyansk\b"]},
    {"name": "Odesa, Ukraine", "theater": "ukraine", "coords": [30.7233, 46.4825], "patterns": [r"\bodesa\b", r"\bodessa\b"]},
    {"name": "Donetsk / Pokrovsk / Slovyansk, Ukraine", "theater": "ukraine", "coords": [37.5500, 48.5500], "patterns": [r"\bdonetsk\b", r"\bpokrovsk\b", r"\bslovyansk\b", r"\bkramatorsk\b", r"\bdonbas\b"]},
    {"name": "Zaporizhzhia, Ukraine", "theater": "ukraine", "coords": [35.1396, 47.8388], "patterns": [r"\bzaporizh"]},
    {"name": "Dnipro / Kryvyi Rih, Ukraine", "theater": "ukraine", "coords": [35.0462, 48.4647], "patterns": [r"\bdnipro\b", r"\bkryvyi rih\b"]},
    {"name": "Sumy / Kursk Sector", "theater": "ukraine", "coords": [34.7981, 50.9077], "patterns": [r"\bsumy\b", r"\bkursk\b"]},
    {"name": "Kherson, Ukraine", "theater": "ukraine", "coords": [32.6169, 46.6354], "patterns": [r"\bkherson\b"]},
    {"name": "Sevastopol / Crimea", "theater": "ukraine", "coords": [33.5254, 44.6166], "patterns": [r"\bcrimea\b", r"\bsevastopol\b", r"\bblack sea\b"]},
    {"name": "Belgorod / Rostov, Russia", "theater": "ukraine", "coords": [39.7015, 47.2357], "patterns": [r"\bbelgorod\b", r"\brostov\b", r"\badygea\b", r"\bkhanskaya\b"]},
    {"name": "Moscow, Russia", "theater": "ukraine", "coords": [37.6173, 55.7558], "patterns": [r"\bmoscow\b", r"\bkremlin\b"]},
    {"name": "Ukraine (National)", "theater": "ukraine", "coords": [31.1656, 48.3794], "patterns": [r"\bukraine\b", r"\bukrainian\b"]},
    # Middle East & Persian Gulf
    {"name": "Gaza Strip", "theater": "mideast", "coords": [34.4668, 31.5017], "patterns": [r"\bgaza\b", r"\brafah\b", r"\bkhan younis\b"]},
    {"name": "West Bank / Jerusalem", "theater": "mideast", "coords": [35.2137, 31.7683], "patterns": [r"\bwest bank\b", r"\bjenin\b", r"\bnablus\b", r"\bjerusalem\b"]},
    {"name": "Tel Aviv / Central Israel", "theater": "mideast", "coords": [34.7818, 32.0853], "patterns": [r"\btel aviv\b", r"\bhaifa\b", r"\bisrael\b", r"\bisraeli\b"]},
    {"name": "Beirut / Southern Lebanon", "theater": "mideast", "coords": [35.5018, 33.8938], "patterns": [r"\blebanon\b", r"\bbeirut\b", r"\bhezbollah\b", r"\blitani\b"]},
    {"name": "Damascus / Syria", "theater": "mideast", "coords": [36.2765, 33.5138], "patterns": [r"\bsyria\b", r"\bdamascus\b", r"\baleppo\b", r"\bidlib\b"]},
    {"name": "Mashhad, Iran", "theater": "mideast", "coords": [59.6067, 36.2972], "patterns": [r"\bmashhad\b"]},
    {"name": "Isfahan / Natanz, Iran", "theater": "mideast", "coords": [51.6660, 32.6546], "patterns": [r"\bisfahan\b", r"\besfahan\b", r"\bnatanz\b"]},
    {"name": "Qom / Fordow, Iran", "theater": "mideast", "coords": [50.8764, 34.6416], "patterns": [r"\bfordow\b", r"\bqom\b"]},
    {"name": "Qazvin / Karaj, Iran", "theater": "mideast", "coords": [50.0041, 36.2688], "patterns": [r"\bqazvin\b", r"\bkaraj\b"]},
    {"name": "Marivan / Ilam / Kermanshah, Iran", "theater": "mideast", "coords": [46.4227, 33.6374], "patterns": [r"\bmarivan\b", r"\bilam\b", r"\bkermanshah\b"]},
    {"name": "Tabriz, Iran", "theater": "mideast", "coords": [46.2919, 38.0962], "patterns": [r"\btabriz\b"]},
    {"name": "Shiraz / Bushehr, Iran", "theater": "mideast", "coords": [52.5311, 29.5918], "patterns": [r"\bshiraz\b", r"\bbushehr\b"]},
    {"name": "Tehran, Iran", "theater": "mideast", "coords": [51.3890, 35.6892], "patterns": [r"\btehran\b", r"\biran\b", r"\biranian\b", r"\birgc\b"]},
    {"name": "Strait of Hormuz / Persian Gulf", "theater": "mideast", "coords": [56.2500, 26.5667], "patterns": [r"\bhormuz\b", r"\bpersian gulf\b", r"\bbandar abbas\b"]},
    {"name": "Baghdad / Iraq", "theater": "mideast", "coords": [44.3661, 33.3152], "patterns": [r"\biraq\b", r"\bbaghdad\b", r"\berbil\b"]},
    {"name": "Sana'a / Al Hudaydah, Yemen", "theater": "mideast", "coords": [44.1910, 15.3694], "patterns": [r"\byemen\b", r"\bhouthi\b", r"\bsanaa\b", r"\bsana'a\b", r"\bhudaydah\b", r"\bhodeidah\b"]},
    {"name": "Red Sea / Bab el-Mandeb", "theater": "mideast", "coords": [42.5000, 15.5000], "patterns": [r"\bred sea\b", r"\bbab el-mandeb\b", r"\bgulf of aden\b"]},
    {"name": "Riyadh / Eastern Saudi Arabia", "theater": "mideast", "coords": [46.6753, 24.7136], "patterns": [r"\bsaudi\b", r"\briyadh\b", r"\baramco\b"]},
    # Africa
    {"name": "Khartoum / Omdurman, Sudan", "theater": "africa", "coords": [32.5599, 15.5007], "patterns": [r"\bkhartoum\b", r"\bomdurman\b", r"\bsudan\b", r"\brsf\b"]},
    {"name": "Darfur / El Fasher, Sudan", "theater": "africa", "coords": [25.3500, 13.6300], "patterns": [r"\bdarfur\b", r"\bel fasher\b", r"\bkernoi\b", r"\bnyala\b"]},
    {"name": "Gallabat / Gedaref, Sudan–Ethiopia Border", "theater": "africa", "coords": [36.1536, 12.9672], "patterns": [r"\bgallabat\b", r"\bgedaref\b"]},
    {"name": "Goma / Eastern DR Congo", "theater": "africa", "coords": [29.2285, -1.6585], "patterns": [r"\bdr congo\b", r"\bdrc\b", r"\bcongo\b", r"\bgoma\b", r"\bm23\b", r"\bkivu\b", r"\buvira\b"]},
    {"name": "Mogadishu / Somalia", "theater": "africa", "coords": [45.3182, 2.0469], "patterns": [r"\bsomalia\b", r"\bmogadishu\b", r"\bal-shabaab\b"]},
    {"name": "Tigray / Amhara, Ethiopia", "theater": "africa", "coords": [39.4753, 13.4967], "patterns": [r"\bethiopia\b", r"\btigray\b", r"\bamhara\b", r"\bmekelle\b"]},
    {"name": "Bamako / Central Sahel (Mali)", "theater": "africa", "coords": [-3.0000, 15.5000], "patterns": [r"\bmali\b", r"\bsahel\b", r"\bjnim\b"]},
    {"name": "Ouagadougou / Burkina Faso", "theater": "africa", "coords": [-1.5197, 12.3714], "patterns": [r"\bburkina faso\b"]},
    {"name": "Niamey / Niger", "theater": "africa", "coords": [2.1254, 13.5116], "patterns": [r"\bniger\b"]},
    {"name": "Borno / Maiduguri, Nigeria", "theater": "africa", "coords": [13.1510, 11.8333], "patterns": [r"\bnigeria\b", r"\bborno\b", r"\bboko haram\b", r"\biswap\b"]},
    {"name": "Cabo Delgado, Mozambique", "theater": "africa", "coords": [40.2000, -12.3000], "patterns": [r"\bcabo delgado\b", r"\bmozambique\b"]},
    {"name": "Tripoli / Libya", "theater": "africa", "coords": [13.1913, 32.8872], "patterns": [r"\blibya\b", r"\btripoli\b"]},
    # Asia & Indo-Pacific
    {"name": "Rakhine State, Myanmar", "theater": "asia", "coords": [93.1944, 20.5944], "patterns": [r"\brakhine\b", r"\bsittwe\b", r"\barakan army\b", r"\bmrauk-u\b"]},
    {"name": "Shan / Mandalay / Sagaing, Myanmar", "theater": "asia", "coords": [96.0891, 21.9588], "patterns": [r"\bmyanmar\b", r"\bburma\b", r"\bsagaing\b", r"\bshan state\b", r"\bchin state\b"]},
    {"name": "Kabul / Durand Line, Afghanistan", "theater": "asia", "coords": [69.2075, 34.5553], "patterns": [r"\bafghanistan\b", r"\bkabul\b", r"\btaliban\b"]},
    {"name": "Khyber Pakhtunkhwa / Balochistan, Pakistan", "theater": "asia", "coords": [71.5249, 34.0151], "patterns": [r"\bpakistan\b", r"\bkhyber\b", r"\bbalochistan\b", r"\bttp\b"]},
    {"name": "Kashmir / Line of Control", "theater": "asia", "coords": [74.7973, 34.0837], "patterns": [r"\bkashmir\b"]},
    {"name": "Taiwan Strait", "theater": "asia", "coords": [119.5000, 24.2000], "patterns": [r"\btaiwan\b", r"\btaiwan strait\b"]},
    {"name": "South China Sea", "theater": "asia", "coords": [115.5000, 12.0000], "patterns": [r"\bsouth china sea\b", r"\bscarborough shoal\b", r"\bsecond thomas\b"]},
    {"name": "Korean Peninsula / DMZ", "theater": "asia", "coords": [126.9780, 37.9500], "patterns": [r"\bnorth korea\b", r"\bpyongyang\b", r"\bkorean peninsula\b"]},
]

STRIKE_KEYWORDS = re.compile(
    r"\b(airstrike|airstrikes|air strike|strike|strikes|bomb|bombed|bombing|explosion|explosions|missile|missiles|drone|drones|attack|attacked|shelling|artillery|clash|clashes|offensive|killed|fighting|raid|raids|ambush|rocket|rockets|blast)\b",
    re.I,
)
AIRSPACE_KEYWORDS = re.compile(
    r"\b(notam|airspace|faa|easa|czib|flight|flights|airline|no-fly|aviation|airport|grounded|rerout)\b",
    re.I,
)
NAVAL_KEYWORDS = re.compile(
    r"\b(warship|navy|naval|ship|vessel|tanker|carrier|destroyer|frigate|submarine|blockade|maritime|strait|hormuz|red sea|black sea|south china sea)\b",
    re.I,
)
DIPLOMATIC_KEYWORDS = re.compile(
    r"\b(ceasefire|truce|peace talks|embassy|diplomat|un security council|unsc|sanction|ambassador|summit|pow exchange|negotiation)\b",
    re.I,
)
CONFLICT_CONTEXT = re.compile(
    r"\b(war|conflict|strike|airstrike|missile|drone|military|army|rebel|militant|insurgent|junta|ceasefire|notam|airspace|warship|navy|troop|frontline|shelling|clash|clashes|attack|killed|fighting|offensive|invasion|sanction|blockade|bombing|explosion)\b",
    re.I,
)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def iso_utc(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def stable_id(prefix: str, value: str) -> str:
    digest = hashlib.sha256(value.strip().lower().encode("utf-8")).hexdigest()[:12]
    return f"{prefix}-{digest}"


def http_get_text(url: str) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json, application/xml, text/xml, text/csv, */*",
        },
    )
    with urllib.request.urlopen(req, timeout=HTTP_TIMEOUT) as resp:
        raw = resp.read()
        charset = resp.headers.get_content_charset() or "utf-8"
        return raw.decode(charset, errors="replace")


def load_previous_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def parse_gdelt_date(raw: str | None) -> str:
    if not raw:
        return iso_utc(utc_now())
    s = raw.strip()
    for fmt in ("%Y%m%dT%H%M%SZ", "%Y%m%d%H%M%S", "%Y-%m-%dT%H:%M:%SZ"):
        try:
            dt = datetime.strptime(s, fmt).replace(tzinfo=timezone.utc)
            return iso_utc(dt)
        except ValueError:
            continue
    return iso_utc(utc_now())


def parse_rss_date(raw: str | None) -> str:
    if not raw:
        return iso_utc(utc_now())
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return iso_utc(dt)
    except Exception:
        return iso_utc(utc_now())


def classify_category(text: str) -> str:
    if AIRSPACE_KEYWORDS.search(text) and not re.search(r"\b(airstrike|bombed|explosion|killed)\b", text, re.I):
        return "airspace"
    if NAVAL_KEYWORDS.search(text) and not re.search(r"\b(airstrike|bombed|killed|city)\b", text, re.I):
        return "naval"
    if DIPLOMATIC_KEYWORDS.search(text) and not re.search(r"\b(airstrike|bombed|missile|killed|fighting)\b", text, re.I):
        return "diplomatic"
    if STRIKE_KEYWORDS.search(text):
        return "strike"
    return "posture"


def extract_location(text: str) -> tuple[str, list[float], str] | None:
    for entry in GAZETTEER:
        for pat in entry["patterns"]:
            if re.search(pat, text, re.I):
                return entry["name"], list(entry["coords"]), entry["theater"]
    return None


def deterministic_offset(coords: list[float], seed_str: str, radius_deg: float = 0.08) -> list[float]:
    h = int(hashlib.md5(seed_str.encode("utf-8")).hexdigest()[:8], 16)
    angle = (h % 360) * (math.pi / 180.0)
    ring = 0.4 + ((h >> 8) % 100) / 160.0
    lon = round(coords[0] + math.cos(angle) * radius_deg * ring, 4)
    lat = round(coords[1] + math.sin(angle) * radius_deg * ring * 0.85, 4)
    return [lon, lat]


def fetch_gdelt_doc() -> tuple[list[dict[str, Any]], dict[str, Any]]:
    query = "(ukraine OR russia OR iran OR gaza OR lebanon OR yemen OR sudan OR myanmar OR congo OR cuba OR sahel) (airstrike OR missile OR drone OR fighting OR clashes OR offensive OR ceasefire OR military)"
    params = urllib.parse.urlencode(
        {
            "query": query,
            "mode": "ArtList",
            "maxrecords": "50",
            "timespan": "48h",
            "format": "json",
            "sort": "DateDesc",
        }
    )
    url = f"https://api.gdeltproject.org/api/v2/doc/doc?{params}"
    items: list[dict[str, Any]] = []
    last_exc: Exception | None = None
    for attempt in range(2):
        try:
            payload = json.loads(http_get_text(url))
            for art in payload.get("articles", []) or []:
                title = (art.get("title") or "").strip()
                link = (art.get("url") or "").strip()
                domain = (art.get("domain") or "").strip()
                if not title or not link:
                    continue
                if not CONFLICT_CONTEXT.search(title):
                    continue
                loc = extract_location(title)
                if not loc:
                    continue
                items.append(
                    {
                        "id": stable_id("gdelt", link),
                        "title": title,
                        "url": link,
                        "source": domain or "GDELT",
                        "feed": "GDELT Doc API",
                        "timestamp_utc": parse_gdelt_date(art.get("seendate")),
                        "category": classify_category(title),
                        "location_name": loc[0],
                        "coordinates": loc[1],
                        "theater": loc[2],
                    }
                )
            return items, {"status": "ok", "count": len(items), "error": None}
        except urllib.error.HTTPError as exc:
            last_exc = exc
            if exc.code in (429, 500, 502, 503, 504) and attempt == 0:
                time.sleep(5)
                continue
            break
        except Exception as exc:
            last_exc = exc
            break
    return [], {"status": "error", "count": 0, "error": str(last_exc)[:180] if last_exc else "Unknown error"}


def fetch_global_rss() -> tuple[list[dict[str, Any]], dict[str, Any]]:
    def gnews(q: str) -> str:
        return "https://news.google.com/rss/search?" + urllib.parse.urlencode(
            {"q": q, "hl": "en-US", "gl": "US", "ceid": "US:en"}
        )

    rss_feeds: list[tuple[str, str]] = [
        ("BBC World RSS", "https://feeds.bbci.co.uk/news/world/rss.xml"),
        ("Al Jazeera RSS", "https://www.aljazeera.com/xml/rss/all.xml"),
        ("The Guardian RSS", "https://www.theguardian.com/world/rss"),
        ("Google News RSS", gnews('(Iran OR Tehran OR Mashhad OR Israel OR Lebanon OR Yemen OR Hormuz) (strike OR airstrike OR explosion OR missile OR attack) when:1d')),
        ("Google News RSS", gnews('(Ukraine OR Russia OR Crimea OR Kyiv OR Odesa) (strike OR missile OR drone OR frontline OR attack) when:1d')),
        ("Google News RSS", gnews('(Sudan OR Darfur OR "DR Congo" OR M23 OR Sahel OR Myanmar OR Rakhine OR Cuba) (strike OR airstrike OR clashes OR military OR attack) when:2d')),
    ]
    items: list[dict[str, Any]] = []
    seen_links: set[str] = set()
    errors: list[str] = []

    for feed_label, rss_url in rss_feeds:
        try:
            xml_text = http_get_text(rss_url)
            root = ET.fromstring(xml_text)
            for item in root.findall(".//item")[:45]:
                title_raw = (item.findtext("title") or "").strip()
                link = (item.findtext("link") or "").strip()
                pub_date = item.findtext("pubDate")
                source_el = item.find("source")
                source_name = (
                    (source_el.text or "").strip()
                    if source_el is not None and source_el.text
                    else feed_label.replace(" RSS", "")
                )
                if not title_raw or not link or link in seen_links:
                    continue
                title = (
                    re.sub(r"\s+-\s+[^-]+$", "", title_raw).strip() or title_raw
                    if feed_label == "Google News RSS"
                    else title_raw
                )
                if not CONFLICT_CONTEXT.search(title):
                    continue
                loc = extract_location(title)
                if not loc:
                    continue
                seen_links.add(link)
                items.append(
                    {
                        "id": stable_id("rss", title),
                        "title": title,
                        "url": link,
                        "source": source_name,
                        "feed": feed_label,
                        "timestamp_utc": parse_rss_date(pub_date),
                        "category": classify_category(title),
                        "location_name": loc[0],
                        "coordinates": loc[1],
                        "theater": loc[2],
                    }
                )
        except Exception as exc:
            errors.append(f"{feed_label}: {str(exc)[:90]}")

    if items:
        return items, {"status": "ok", "count": len(items), "error": errors[0] if errors else None}
    if errors:
        return [], {"status": "error", "count": 0, "error": errors[0]}
    return [], {"status": "ok", "count": 0, "error": None}


def fetch_military_adsb_global(now_iso: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """Fetch live global keyless military ADS-B tracks from adsb.fi."""
    url = "https://opendata.adsb.fi/api/v2/mil"
    try:
        payload = json.loads(http_get_text(url))
        features: list[dict[str, Any]] = []
        for ac in payload.get("ac", []) or []:
            lat = ac.get("lat")
            lon = ac.get("lon")
            if lat is None or lon is None:
                continue
            lat_f, lon_f = float(lat), float(lon)
            if not (-85.0 <= lat_f <= 85.0 and -180.0 <= lon_f <= 180.0):
                continue
            hex_code = (ac.get("hex") or "").strip().lower()
            callsign = (ac.get("flight") or "").strip() or (ac.get("r") or "").strip() or hex_code.upper()
            alt_raw = ac.get("alt_baro")
            if alt_raw == "ground":
                alt_display = "Ground"
                alt_ft = 0
            elif isinstance(alt_raw, (int, float)):
                alt_ft = int(round(alt_raw))
                alt_display = f"{alt_ft:,} ft"
            else:
                alt_ft = None
                alt_display = "Unknown"
            gs = ac.get("gs")
            track = ac.get("track")
            features.append(
                {
                    "type": "Feature",
                    "id": f"adsb-{hex_code or stable_id('ac', callsign)}",
                    "properties": {
                        "id": f"adsb-{hex_code or stable_id('ac', callsign)}",
                        "hex": hex_code,
                        "callsign": callsign,
                        "aircraft_type": (ac.get("t") or "MIL").strip(),
                        "description": (ac.get("desc") or "Military / State Aircraft").strip(),
                        "registration": (ac.get("r") or "").strip(),
                        "altitude_ft": alt_ft,
                        "altitude_display": alt_display,
                        "groundspeed_kt": round(float(gs), 1) if isinstance(gs, (int, float)) else None,
                        "track": round(float(track), 1) if isinstance(track, (int, float)) else 0.0,
                        "squawk": str(ac.get("squawk") or ""),
                        "timestamp_utc": now_iso,
                        "tracking_url": f"https://globe.adsb.fi/?icao={hex_code}" if hex_code else "https://globe.adsb.fi/",
                    },
                    "geometry": {
                        "type": "Point",
                        "coordinates": [round(lon_f, 4), round(lat_f, 4)],
                    },
                }
            )
        features.sort(key=lambda f: f["properties"]["callsign"])
        fc = {
            "type": "FeatureCollection",
            "generated_utc": now_iso,
            "source": "opendata.adsb.fi/api/v2/mil",
            "features": features,
        }
        return fc, {"status": "ok", "count": len(features), "error": None}
    except Exception as exc:
        prev = load_previous_json(
            AIRCRAFT_GEOJSON_PATH,
            {"type": "FeatureCollection", "generated_utc": now_iso, "features": []},
        )
        return prev, {"status": "error", "count": len(prev.get("features", [])), "error": str(exc)[:180]}


def fetch_faa_tfrs(now_iso: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """Fetch live U.S. FAA TFR polygons in EPSG:4326 (excluding theme parks)."""
    wfs_url = (
        "https://tfr.faa.gov/geoserver/TFR/ows?service=WFS&version=1.1.0"
        "&request=GetFeature&typeName=TFR:V_TFR_LOC&maxFeatures=250"
        "&outputFormat=application/json&srsname=EPSG:4326"
    )
    list_url = "https://tfr.faa.gov/tfrapi/exportTfrList"
    try:
        wfs = json.loads(http_get_text(wfs_url))
        meta_by_notam: dict[str, dict[str, Any]] = {}
        try:
            for item in json.loads(http_get_text(list_url)) or []:
                nid = (item.get("notam_id") or "").strip()
                if nid:
                    meta_by_notam[nid] = item
        except Exception:
            pass

        features: list[dict[str, Any]] = []
        for idx, feat in enumerate(wfs.get("features", []) or []):
            geom = feat.get("geometry")
            if not geom or not geom.get("coordinates"):
                continue
            props = feat.get("properties") or {}
            title = (props.get("TITLE") or "FAA TFR").strip()
            if re.search(r"\b(disney|universal studios|theme park|stadium|sporting)\b", title, re.I):
                continue
            notam_key = (props.get("NOTAM_KEY") or "").strip()
            notam_id = notam_key.split("-")[0] if notam_key else f"TFR-{idx}"
            meta = meta_by_notam.get(notam_id, {})
            tfr_type = (meta.get("type") or props.get("LEGAL") or "SECURITY").strip()
            slug = notam_id.replace("/", "_")
            features.append(
                {
                    "type": "Feature",
                    "id": f"tfr-{slug}-{idx}",
                    "properties": {
                        "id": f"tfr-{slug}-{idx}",
                        "notam_id": notam_id,
                        "title": f"FAA TFR {notam_id} — {title}",
                        "tfr_type": tfr_type,
                        "state": (meta.get("state") or props.get("STATE") or "").strip(),
                        "facility": (meta.get("facility") or props.get("CNS_LOCATION_ID") or "").strip(),
                        "description": (meta.get("description") or title).strip(),
                        "creation_date": meta.get("creation_date") or "",
                        "faa_url": f"https://tfr.faa.gov/tfr3/?page=detail_{slug}",
                    },
                    "geometry": geom,
                }
            )
        fc = {
            "type": "FeatureCollection",
            "generated_utc": now_iso,
            "source": "tfr.faa.gov WFS",
            "features": features,
        }
        return fc, {"status": "ok", "count": len(features), "error": None}
    except Exception as exc:
        prev = load_previous_json(
            TFRS_GEOJSON_PATH,
            {"type": "FeatureCollection", "generated_utc": now_iso, "features": []},
        )
        return prev, {"status": "error", "count": len(prev.get("features", [])), "error": str(exc)[:180]}


def _downsample_numeric(values: list[Any], start_ts: int, step: int, target_points: int = 36) -> list[dict[str, Any]]:
    pairs: list[tuple[int, float]] = []
    for i, v in enumerate(values or []):
        if isinstance(v, (int, float)) and not math.isnan(v):
            pairs.append((start_ts + i * step, float(v)))
    if not pairs:
        return []
    if len(pairs) <= target_points:
        return [{"ts": ts, "v": round(val, 3)} for ts, val in pairs]
    stride = len(pairs) / target_points
    out: list[dict[str, Any]] = []
    for k in range(target_points):
        lo = int(k * stride)
        hi = max(lo + 1, int((k + 1) * stride))
        chunk = pairs[lo:hi]
        out.append({"ts": chunk[-1][0], "v": round(sum(x[1] for x in chunk) / len(chunk), 3)})
    return out


def fetch_ioda_global(now: datetime, now_iso: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """Fetch global IODA v2 outage alerts + 48h connectivity telemetry for 8 monitored conflict states."""
    until_ts = int(now.timestamp())
    from_ts = until_ts - 48 * 3600

    # 1. Global country-level outage alerts
    global_alerts: list[dict[str, Any]] = []
    alerts_by_cc: dict[str, list[dict[str, Any]]] = {}
    try:
        al_url = f"https://api.ioda.inetintel.cc.gatech.edu/v2/outages/alerts?entityType=country&from={from_ts}&until={until_ts}"
        al_payload = json.loads(http_get_text(al_url))
        for a in al_payload.get("data") or []:
            ent = a.get("entity") or {}
            cc = (ent.get("code") or "").upper()
            rec = {
                "code": cc,
                "name": ent.get("name") or cc,
                "datasource": a.get("datasource"),
                "level": a.get("level"),
                "time": a.get("time"),
            }
            if a.get("level") in ("critical", "warning"):
                global_alerts.append(rec)
                if cc:
                    alerts_by_cc.setdefault(cc, []).append(rec)
    except Exception:
        pass

    # 2. Per-country 48h signals for the 8 key conflict states
    countries: list[dict[str, Any]] = []
    ok_count = 0
    for code, name, theater in IODA_COUNTRIES:
        try:
            sig_url = f"https://api.ioda.inetintel.cc.gatech.edu/v2/signals/raw/country/{code}?from={from_ts}&until={until_ts}"
            sig_payload = json.loads(http_get_text(sig_url))
            raw_series = (sig_payload.get("data") or [[]])[0] or []
            by_ds = {s.get("datasource"): s for s in raw_series if s.get("datasource")}

            def extract(ds_name: str) -> dict[str, Any]:
                s = by_ds.get(ds_name) or {}
                pts = _downsample_numeric(s.get("values") or [], int(s.get("from") or from_ts), int(s.get("step") or 300), 36)
                vals = [p["v"] for p in pts]
                latest = vals[-1] if vals else None
                baseline = round(statistics.median(vals), 3) if vals else None
                delta = (
                    round(((latest - baseline) / baseline) * 100.0, 1)
                    if latest is not None and baseline and baseline > 0
                    else 0.0
                )
                return {"latest": latest, "baseline_48h": baseline, "delta_pct": delta, "points": pts}

            bgp = extract("bgp")
            ping = extract("ping-slash24")
            cc_alerts = alerts_by_cc.get(code, [])
            bgp_drop = -(bgp["delta_pct"] or 0.0)
            ping_drop = -(ping["delta_pct"] or 0.0)
            if any(a.get("level") == "critical" for a in cc_alerts) or bgp_drop >= 20.0 or ping_drop >= 25.0:
                status = "outage"
            elif cc_alerts or bgp_drop >= 8.0 or ping_drop >= 12.0:
                status = "degraded"
            else:
                status = "nominal"

            countries.append(
                {
                    "code": code,
                    "name": name,
                    "theater": theater,
                    "status": status,
                    "alerts_count": len(cc_alerts),
                    "dashboard_url": f"https://ioda.inetintel.cc.gatech.edu/country/{code}",
                    "signals": {"bgp": bgp, "ping_slash24": ping},
                }
            )
            ok_count += 1
        except Exception:
            countries.append(
                {
                    "code": code,
                    "name": name,
                    "theater": theater,
                    "status": "unknown",
                    "alerts_count": 0,
                    "dashboard_url": f"https://ioda.inetintel.cc.gatech.edu/country/{code}",
                    "signals": {},
                }
            )

    if ok_count == 0 and IODA_JSON_PATH.exists():
        prev = load_previous_json(IODA_JSON_PATH, {})
        return prev, {"status": "error", "count": 0, "error": "IODA unreachable"}

    doc = {
        "generated_utc": now_iso,
        "window_hours": 48,
        "global_alerts_count": len(global_alerts),
        "global_alerts": global_alerts[:20],
        "countries": countries,
    }
    return doc, {"status": "ok", "count": ok_count, "error": None}


def fetch_gpsjam_global(now_iso: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """Fetch global high/moderate GPS/GNSS interference H3-4 hex polygons from gpsjam.org."""
    if h3 is None:
        prev = load_previous_json(
            GPSJAM_GEOJSON_PATH,
            {"type": "FeatureCollection", "generated_utc": now_iso, "date": None, "features": []},
        )
        return prev, {"status": "unconfigured", "count": len(prev.get("features", [])), "error": "h3 not installed"}

    try:
        manifest_lines = [
            ln.strip()
            for ln in http_get_text("https://gpsjam.org/data/manifest.csv").splitlines()
            if ln.strip() and not ln.startswith("date")
        ]
        latest_date = manifest_lines[-1].split(",")[0].strip()
        csv_text = http_get_text(f"https://gpsjam.org/data/{latest_date}-h3_4.csv")
        reader = csv.DictReader(io.StringIO(csv_text))

        candidates: list[tuple[float, str, int, int]] = []
        for row in reader:
            cell = (row.get("hex") or "").strip()
            if not cell:
                continue
            good = int(row.get("count_good_aircraft") or 0)
            bad = int(row.get("count_bad_aircraft") or 0)
            total = good + bad
            if bad < 2 or total < 5:
                continue
            pct_bad = (100.0 * bad) / total
            if pct_bad >= 5.0:
                candidates.append((pct_bad, cell, good, bad))

        # Keep top 550 strongest interference hexes globally so GeoJSON stays compact (<250 KB)
        candidates.sort(key=lambda x: (-x[0], -x[3]))
        features: list[dict[str, Any]] = []
        for pct_bad, cell, good, bad in candidates[:550]:
            lat, lon = h3.cell_to_latlng(cell)
            boundary = h3.cell_to_boundary(cell)
            ring = [[round(pt_lon, 4), round(pt_lat, 4)] for pt_lat, pt_lon in boundary]
            # Skip cells crossing the antimeridian to avoid horizontal wrap artifacts
            lons = [p[0] for p in ring]
            if max(lons) - min(lons) > 180.0:
                continue
            if ring and ring[0] != ring[-1]:
                ring.append(ring[0])
            severity = "high" if pct_bad >= 10.0 else "medium"
            features.append(
                {
                    "type": "Feature",
                    "id": f"gpsjam-{cell}",
                    "properties": {
                        "id": f"gpsjam-{cell}",
                        "hex": cell,
                        "date": latest_date,
                        "good_aircraft": good,
                        "bad_aircraft": bad,
                        "total_aircraft": good + bad,
                        "pct_bad": round(pct_bad, 1),
                        "severity": severity,
                        "center_lat": round(lat, 3),
                        "center_lon": round(lon, 3),
                        "source_url": f"https://gpsjam.org/?lat={lat:.3f}&lon={lon:.3f}&z=6&date={latest_date}",
                    },
                    "geometry": {"type": "Polygon", "coordinates": [ring]},
                }
            )
        fc = {
            "type": "FeatureCollection",
            "generated_utc": now_iso,
            "date": latest_date,
            "source": "gpsjam.org",
            "features": features,
        }
        return fc, {"status": "ok", "count": len(features), "date": latest_date, "error": None}
    except Exception as exc:
        prev = load_previous_json(
            GPSJAM_GEOJSON_PATH,
            {"type": "FeatureCollection", "generated_utc": now_iso, "date": None, "features": []},
        )
        return prev, {"status": "error", "count": len(prev.get("features", [])), "error": str(exc)[:180]}


def fetch_usgs_seismic_global(now: datetime, now_iso: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """Fetch 7-day M4.8+ global USGS seismic/blast feed."""
    start_date = (now - timedelta(days=7)).strftime("%Y-%m-%d")
    params = urllib.parse.urlencode(
        {
            "format": "geojson",
            "starttime": start_date,
            "minmagnitude": "4.8",
            "orderby": "time",
            "limit": "60",
        }
    )
    url = f"https://earthquake.usgs.gov/fdsnws/event/1/query?{params}"
    try:
        payload = json.loads(http_get_text(url))
        features: list[dict[str, Any]] = []
        for feat in payload.get("features", []) or []:
            geom = feat.get("geometry") or {}
            coords = geom.get("coordinates") or []
            if len(coords) < 2:
                continue
            props = feat.get("properties") or {}
            ts_ms = props.get("time")
            ts_iso = (
                iso_utc(datetime.fromtimestamp(ts_ms / 1000.0, tz=timezone.utc))
                if isinstance(ts_ms, (int, float))
                else now_iso
            )
            mag = props.get("mag")
            depth_km = round(float(coords[2]), 1) if len(coords) >= 3 and coords[2] is not None else None
            features.append(
                {
                    "type": "Feature",
                    "id": f"usgs-{feat.get('id') or stable_id('eq', str(ts_ms))}",
                    "properties": {
                        "id": f"usgs-{feat.get('id') or stable_id('eq', str(ts_ms))}",
                        "title": props.get("title") or f"M{mag} Seismic Event",
                        "mag": round(float(mag), 1) if isinstance(mag, (int, float)) else None,
                        "place": props.get("place") or "Global",
                        "depth_km": depth_km,
                        "event_type": props.get("type") or "earthquake",
                        "timestamp_utc": ts_iso,
                        "source_url": props.get("url") or "https://earthquake.usgs.gov/",
                    },
                    "geometry": {
                        "type": "Point",
                        "coordinates": [round(float(coords[0]), 4), round(float(coords[1]), 4)],
                    },
                }
            )
        fc = {
            "type": "FeatureCollection",
            "generated_utc": now_iso,
            "window_days": 7,
            "source": "earthquake.usgs.gov",
            "features": features,
        }
        return fc, {"status": "ok", "count": len(features), "error": None}
    except Exception as exc:
        prev = load_previous_json(
            SEISMIC_GEOJSON_PATH,
            {"type": "FeatureCollection", "generated_utc": now_iso, "features": []},
        )
        return prev, {"status": "error", "count": len(prev.get("features", [])), "error": str(exc)[:180]}


def curated_to_feature(ev: dict[str, Any]) -> dict[str, Any]:
    return {
        "type": "Feature",
        "id": ev["id"],
        "properties": {
            "id": ev["id"],
            "theater": ev.get("theater", "global"),
            "title": ev["title"],
            "category": ev["category"],
            "verification": ev["verification"],
            "is_curated": True,
            "timestamp_utc": ev["timestamp_utc"],
            "local_time_note": ev.get("local_time_note", ""),
            "location_name": ev["location_name"],
            "precision": ev.get("precision", "regional"),
            "actors": ev.get("actors", []),
            "summary": ev["summary"],
            "counter_claim": ev.get("counter_claim", ""),
            "casualties": ev.get("casualties"),
            "sources": ev.get("sources", []),
        },
        "geometry": {
            "type": "Point",
            "coordinates": ev["coordinates"],
        },
    }


def main() -> int:
    now = utc_now()
    now_iso = iso_utc(now)

    if not CURATED_PATH.exists():
        print(f"ERROR: Missing {CURATED_PATH}", file=sys.stderr)
        return 1

    curated_doc = json.loads(CURATED_PATH.read_text(encoding="utf-8"))
    curated_events = curated_doc.get("events", [])

    # Fetch live global keyless feeds
    gdelt_items, gdelt_health = fetch_gdelt_doc()
    rss_items, rss_health = fetch_global_rss()
    aircraft_fc, adsb_health = fetch_military_adsb_global(now_iso)
    tfrs_fc, tfr_health = fetch_faa_tfrs(now_iso)
    ioda_doc, ioda_health = fetch_ioda_global(now, now_iso)
    gpsjam_fc, gpsjam_health = fetch_gpsjam_global(now_iso)
    seismic_fc, seismic_health = fetch_usgs_seismic_global(now, now_iso)

    # Merge & deduplicate live wire items (72h rolling cache)
    cutoff = now - timedelta(hours=72)
    merged_wire: dict[str, dict[str, Any]] = {}
    prev_feed = load_previous_json(FEED_JSON_PATH, {}).get("items", []) or []

    for old in prev_feed:
        ts_str = old.get("timestamp_utc", "")
        try:
            dt = datetime.strptime(ts_str, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
            if dt >= cutoff:
                key = re.sub(r"[^a-z0-9]+", "", (old.get("title") or "").lower())[:72]
                if key:
                    merged_wire[key] = old
        except Exception:
            continue

    for item in gdelt_items + rss_items:
        key = re.sub(r"[^a-z0-9]+", "", item["title"].lower())[:72]
        if key:
            merged_wire[key] = item

    wire_list = sorted(
        merged_wire.values(),
        key=lambda x: x.get("timestamp_utc", ""),
        reverse=True,
    )[:80]

    # Build events GeoJSON: curated verified conflicts + balanced auto-geolocated global reports
    features: list[dict[str, Any]] = [curated_to_feature(ev) for ev in curated_events]
    seen_auto_keys: set[str] = set()
    auto_by_theater: dict[str, int] = {}
    auto_count = 0

    for item in wire_list:
        if auto_count >= 55:
            break
        if not item.get("coordinates") or not item.get("location_name"):
            continue
        th = item.get("theater", "global")
        if auto_by_theater.get(th, 0) >= 14:
            continue
        dedup = re.sub(r"[^a-z0-9]+", "", item["title"].lower())[:60]
        if dedup in seen_auto_keys:
            continue
        seen_auto_keys.add(dedup)
        auto_by_theater[th] = auto_by_theater.get(th, 0) + 1
        coords = deterministic_offset(item["coordinates"], item["id"], radius_deg=0.14)
        features.append(
            {
                "type": "Feature",
                "id": item["id"],
                "properties": {
                    "id": item["id"],
                    "theater": item.get("theater", "global"),
                    "title": item["title"],
                    "category": item["category"],
                    "verification": "automated_osint",
                    "is_curated": False,
                    "timestamp_utc": item["timestamp_utc"],
                    "local_time_note": f"Auto-ingested via {item.get('feed', 'Global Wire')}",
                    "location_name": item["location_name"],
                    "precision": "gazetteer_match",
                    "actors": ["Automated OSINT Ingestion (Unverified)"],
                    "summary": f"Automated news/OSINT dispatch from {item.get('source', 'open source')} matched to {item['location_name']}. Verify independently via the linked primary source.",
                    "counter_claim": "Automated feed item — independent geolocation pending.",
                    "casualties": None,
                    "sources": [{"name": item.get("source", "Source"), "url": item["url"]}],
                },
                "geometry": {"type": "Point", "coordinates": coords},
            }
        )
        auto_count += 1

    features.sort(key=lambda f: f["properties"].get("timestamp_utc", ""), reverse=True)

    events_fc = {"type": "FeatureCollection", "generated_utc": now_iso, "features": features}
    feed_doc = {"generated_utc": now_iso, "count": len(wire_list), "items": wire_list}

    by_theater: dict[str, int] = {}
    for feat in features:
        th = feat["properties"].get("theater", "global")
        by_theater[th] = by_theater.get(th, 0) + 1

    degraded_countries = [
        c["code"] for c in ioda_doc.get("countries", []) if c.get("status") in ("degraded", "outage")
    ]

    meta_doc = {
        "project": "Global Conflict & OSINT Map",
        "last_refresh_utc": now_iso,
        "curated_updated_utc": curated_doc.get("curated_updated_utc"),
        "refresh_interval_minutes": 30,
        "counts": {
            "total_map_features": len(features),
            "curated_features": len(curated_events),
            "automated_features": auto_count,
            "live_wire_items": len(wire_list),
            "military_aircraft": len(aircraft_fc.get("features", [])),
            "faa_tfrs": len(tfrs_fc.get("features", [])),
            "gpsjam_hexes": len(gpsjam_fc.get("features", [])),
            "seismic_events": len(seismic_fc.get("features", [])),
            "ioda_degraded": degraded_countries,
            "by_theater": by_theater,
        },
        "sources": {
            "gdelt_doc": gdelt_health,
            "global_rss": rss_health,
            "adsb_mil": adsb_health,
            "faa_tfr": tfr_health,
            "ioda_global": ioda_health,
            "gpsjam": gpsjam_health,
            "usgs_seismic": seismic_health,
        },
    }

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    EVENTS_GEOJSON_PATH.write_text(json.dumps(events_fc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    FEED_JSON_PATH.write_text(json.dumps(feed_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    AIRCRAFT_GEOJSON_PATH.write_text(json.dumps(aircraft_fc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    TFRS_GEOJSON_PATH.write_text(json.dumps(tfrs_fc, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    IODA_JSON_PATH.write_text(json.dumps(ioda_doc, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    GPSJAM_GEOJSON_PATH.write_text(json.dumps(gpsjam_fc, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    SEISMIC_GEOJSON_PATH.write_text(json.dumps(seismic_fc, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    META_JSON_PATH.write_text(json.dumps(meta_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        f"Global refresh complete @ {now_iso} | curated={len(curated_events)} "
        f"auto_pins={auto_count} wire={len(wire_list)} "
        f"mil_air={len(aircraft_fc.get('features', []))} tfrs={len(tfrs_fc.get('features', []))} "
        f"gpsjam={len(gpsjam_fc.get('features', []))} seismic={len(seismic_fc.get('features', []))} "
        f"ioda_alerts={ioda_doc.get('global_alerts_count', 0)}"
    )
    print("Source health:", json.dumps(meta_doc["sources"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
