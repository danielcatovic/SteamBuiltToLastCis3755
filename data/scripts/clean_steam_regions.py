import csv
import json
import re

with open("data/raw/steamDownloadRates.json", "r", encoding="utf-8") as f:
    raw_lines = json.load(f)

TARGET_REGIONS = {
    "North America", "Europe", "Asia", "South America",
    "Oceania", "Middle East", "Africa", "Central America"
}

def to_gbps(val_str):
    match = re.match(r"([\d.]+)\s*(Tbps|Gbps)", val_str.strip(), re.I)
    if not match:
        return 0.0
    num, unit = float(match.group(1)), match.group(2).lower()
    return num * 1000.0 if unit == "tbps" else num

rows = []
for line in raw_lines:
    parts = [p.strip() for p in line.split("\t") if p.strip()]
    if len(parts) == 3 and parts[0] in TARGET_REGIONS:
        region = parts[0]
        curr_gbps = to_gbps(parts[1])
        peak_gbps = to_gbps(parts[2])
        rows.append({
            "region": region,
            "current_gbps": round(curr_gbps, 1),
            "peak_gbps": round(peak_gbps, 1),
            "peak_to_current_ratio": round(peak_gbps / curr_gbps, 2) if curr_gbps else 0
        })

total_curr = sum(r["current_gbps"] for r in rows)
total_peak = sum(r["peak_gbps"] for r in rows)

for r in rows:
    r["current_share_pct"] = round((r["current_gbps"] / total_curr) * 100, 2)
    r["peak_share_pct"] = round((r["peak_gbps"] / total_peak) * 100, 2)

rows.sort(key=lambda x: x["peak_gbps"], reverse=True)

with open("data/clean/steam_regional_activity.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(
        f,
        fieldnames=["region", "current_gbps", "peak_gbps", "current_share_pct", "peak_share_pct", "peak_to_current_ratio"]
    )
    writer.writeheader()
    writer.writerows(rows)