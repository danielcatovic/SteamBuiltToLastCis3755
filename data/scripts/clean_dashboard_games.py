import os
import zipfile
import pandas as pd

# Loads game titles and Free to Play flags (latin-1 handles special symbols)
info = pd.read_csv("data/raw/applicationInformation.csv", encoding="latin-1")

# Parses ragged genre and tag CSVs into lookup dictionaries keyed by AppID
genres_map = {}
with open("data/raw/applicationGenres.csv", "r", encoding="latin-1") as f:
    for line in f:
        parts = [p.strip() for p in line.strip().split(",") if p.strip()]
        if len(parts) >= 2:
            genres_map[int(parts[0])] = parts[1:]

tags_map = {}
with open("data/raw/applicationTags.csv", "r", encoding="latin-1") as f:
    for line in f:
        parts = [p.strip() for p in line.strip().split(",") if p.strip()]
        if len(parts) >= 2:
            tags_map[int(parts[0])] = parts[1:]

TOP_6 = ["Action", "Indie", "Adventure", "Strategy", "RPG", "Simulation"]
records = []

# Computes game player metrics and binary feature flags (Multiplayer, Moddable, Singleplayer)
with zipfile.ZipFile("data/raw/PlayerCountHistoryPart2.zip", "r") as z:
    for name in z.namelist():
        if not name.endswith(".csv"):
            continue
        appid = int(os.path.basename(name).replace(".csv", ""))
        g_list = [g for g in genres_map.get(appid, []) if g in TOP_6]
        if not g_list:
            continue
        with z.open(name) as f:
            df_app = pd.read_csv(f)
            df_app["year"] = df_app["Time"].str.slice(0, 4).astype(int)
            df_app = df_app[df_app["year"].between(2017, 2020)]
            if df_app.empty:
                continue

            avg_p = df_app["Playercount"].mean()
            peak_p = df_app["Playercount"].max()
            y_means = df_app.groupby("year")["Playercount"].mean()
            first_y, last_y = y_means.index.min(), y_means.index.max()
            retention = (y_means.loc[last_y] / y_means.loc[first_y] * 100) if y_means.loc[first_y] > 0 else 0

            # Counts months where average players stayed >= 10% of peak (or >= 10 players)
            monthly = df_app.groupby(df_app["Time"].str.slice(0, 7))["Playercount"].mean()
            active_months = int((monthly >= max(10, peak_p * 0.1)).sum())

            t_list = tags_map.get(appid, [])
            records.append({
                "appid": appid,
                "primary_genre": g_list[0],
                "avg_players": round(avg_p, 1),
                "peak_players": int(peak_p),
                "active_months": active_months,
                "retention_pct": round(min(retention, 250.0), 1),
                "multiplayer": int(any(t in t_list for t in ["Multiplayer", "Online Co-Op", "PvP", "Co-op", "Massively Multiplayer", "Team-Based"])),
                "moddable": int(any(t in t_list for t in ["Moddable", "Level Editor", "Steam Workshop"])),
                "singleplayer": int("Singleplayer" in t_list),
            })

# Merges metadata, strip non-ASCII symbols from titles, and select top 8 games per genre 
# More could have been added, but the dashboard would have been overloaded with data points, so for easier and more clarity, only top 8 games per genre
df_res = pd.DataFrame(records).merge(info[["appid", "name", "freetoplay"]], on="appid", how="left").dropna(subset=["name"])
df_res["name"] = df_res["name"].str.encode("ascii", "ignore").str.decode("ascii").str.strip()
df_res["freetoplay"] = df_res["freetoplay"].fillna(0).astype(int)

selected = [df_res[df_res["primary_genre"] == g].sort_values("avg_players", ascending=False).head(8) for g in TOP_6]
df_dash = pd.concat(selected, ignore_index=True)
cols = ["appid", "name", "primary_genre", "avg_players", "peak_players", "active_months", "retention_pct", "multiplayer", "moddable", "singleplayer", "freetoplay"]
df_dash[cols].to_csv("data/clean/steam_games_dashboard.csv", index=False)