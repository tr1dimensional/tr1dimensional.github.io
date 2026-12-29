"""Download cover art from IGDB for any game note that has none, or only the placeholder.

Run from the project folder:  python scripts/fetch_covers.py
"""
import datetime
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAMES = ROOT / "src" / "content" / "games"
IMAGES = GAMES / "images"
PLACEHOLDER = "placeholder.png"  # notes using this still get a real cover


def load_credentials():
    """Read the two keys from the .env file, or from environment variables."""
    values = dict(os.environ)
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8-sig").splitlines():
            key, sep, value = line.partition("=")
            if sep:
                values[key.strip()] = value.strip().strip("\"'")
    try:
        return values["IGDB_CLIENT_ID"], values["IGDB_CLIENT_SECRET"]
    except KeyError as missing:
        sys.exit(f"Missing {missing} - add it to the .env file in your project folder.")


def fetch(url, data=None, headers=None):
    request = urllib.request.Request(
        url, data=data, headers={"User-Agent": "game-log-covers", **(headers or {})}
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def get_token(client_id, client_secret):
    body = urllib.parse.urlencode({
        "client_id": client_id,
        "client_secret": client_secret,
        "grant_type": "client_credentials",
    }).encode()
    return json.loads(fetch("https://id.twitch.tv/oauth2/token", body))["access_token"]


def search(title, client_id, token):
    safe_title = title.replace("\\", "").replace('"', "")
    query = (f'search "{safe_title}"; fields name, first_release_date, cover.image_id; '
             "where cover != null; limit 8;")
    headers = {"Client-ID": client_id, "Authorization": f"Bearer {token}"}
    return json.loads(fetch("https://api.igdb.com/v4/games", query.encode(), headers))


def choose(results):
    for number, game in enumerate(results, 1):
        released = game.get("first_release_date")
        year = (datetime.datetime(1970, 1, 1) + datetime.timedelta(seconds=released)).year if released else "?"
        print(f"  {number}. {game['name']} ({year})")
    answer = input("Pick a number (Enter to skip): ").strip()
    if answer.isdigit() and 1 <= int(answer) <= len(results):
        return results[int(answer) - 1]
    return None


def main():
    client_id, client_secret = load_credentials()
    token = None
    IMAGES.mkdir(parents=True, exist_ok=True)

    for note in sorted(GAMES.glob("*.md")):
        text = note.read_text(encoding="utf-8-sig")
        parts = re.match(r"---\r?\n(.*?\r?\n)---(.*)", text, re.S)
        if not parts:
            print(f"Skipping {note.name}: no properties block")
            continue
        properties, body = parts.groups()

        cover = re.search(r"^cover:[ \t]*(.*?)[ \t\r]*$", properties, re.M)
        if cover and cover[1]:
            current = GAMES / cover[1].strip("\"'")
            if current.is_file() and current.name.lower() != PLACEHOLDER:
                continue  # already has a real cover

        title_line = re.search(r"^title:[ \t]*(.*?)[ \t\r]*$", properties, re.M)
        title = title_line[1].strip("\"'") if title_line else note.stem

        print(f"\n{title}")
        token = token or get_token(client_id, client_secret)
        results = search(title, client_id, token)
        if not results:
            print("  No matches found")
            continue
        game = choose(results)
        if not game:
            continue

        filename = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-") + ".jpg"
        url = f"https://images.igdb.com/igdb/image/upload/t_cover_big_2x/{game['cover']['image_id']}.jpg"
        (IMAGES / filename).write_bytes(fetch(url))

        line = f"cover: ./images/{filename}"
        if cover:
            properties = properties[:cover.start()] + line + "\n" + properties[cover.end():].lstrip("\r\n")
        else:
            properties += line + "\n"
        note.write_text(f"---\n{properties}---{body}", encoding="utf-8")
        print(f"  Saved {filename}")


if __name__ == "__main__":
    main()