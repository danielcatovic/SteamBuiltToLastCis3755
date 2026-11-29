import os
import zipfile
import pandas as pd

# Parses ragged/variable-width applicationGenres.csv into normalized pairs
genre_rows = []
with open("data/raw/applicationGenres.csv", "r", encoding="utf-8", errors="replace") as f:
    for line in f:
        parts = [p.strip() for p in line.strip().split(",") if p.strip()]
        if len(parts) >= 2:
            appid = int(parts[0])
            for g in parts[1:]:
                genre_rows.append((appid, g))

df_genres = pd.DataFrame(genre_rows, columns=["appid", "genre"])
TOP_6_GENRES = ["Action", "Indie", "Adventure", "Strategy", "RPG", "Simulation"]
df_genres = df_genres[df_genres["genre"].isin(TOP_6_GENRES)]
valid_appids = set(df_genres["appid"])

# Read each matching game's hourly history directly from the ZIP archive and compute yearly means
# Said file isn't included in the website files as it's 72 mb, that file will be included directly onto the repo itself
records = []
with zipfile.ZipFile("data/raw/PlayerCountHistoryPart2.zip", "r") as z:
    for name in z.namelist():
        if not name.endswith(".csv"):
            continue
        appid = int(os.path.basename(name).replace(".csv", ""))
        if appid not in valid_appids:
            continue
        with z.open(name) as f:
            df_app = pd.read_csv(f)
            df_app["year"] = df_app["Time"].str.slice(0, 4).astype(int)
            df_app = df_app[df_app["year"].between(2017, 2020)]
            yearly = df_app.groupby("year")["Playercount"].mean().reset_index()
            yearly["appid"] = appid
            records.append(yearly)

df_yearly = pd.concat(records, ignore_index=True)

# Join yearly game averages with genre tags and aggregate per (year, genre)
merged = pd.merge(df_yearly, df_genres, on="appid")
summary = (
    merged.groupby(["year", "genre"])
    .agg(
        avg_players=("Playercount", "mean"),
        total_avg_players=("Playercount", "sum"),
        game_count=("appid", "nunique"),
    )
    .reset_index()
    .sort_values(["genre", "year"])
)
summary["avg_players"] = summary["avg_players"].round(1)
summary["total_avg_players"] = summary["total_avg_players"].round(0).astype(int)
summary.to_csv("data/clean/steam_genres_yearly.csv", index=False)