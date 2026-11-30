#!/usr/bin/env python3
"""Fetch recent YouTube channel uploads via public Atom RSS into swarm-state."""

import argparse
import datetime
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

SKILL_DIR = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_CONFIG_PATH = SKILL_DIR / "youtube_channel.json"
DEFAULT_OUT_PATH = pathlib.Path("swarm-state/youtube_history.json")
USER_AGENT = "Mozilla/5.0 (compatible; video-swarm-rss/1.0)"
NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "media": "http://search.yahoo.com/mrss/",
}


def fetch_text(url: str, timeout: int = 15) -> str:
    """Download UTF-8 text content from a URL."""
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def resolve_channel_id(source: str) -> str:
    """Resolve a UC... channel ID from an ID, handle, or YouTube channel URL."""
    value = source.strip()
    if re.fullmatch(r"UC[\w-]{20,}", value):
        return value

    channel_match = re.search(r"youtube\.com/channel/(UC[\w-]{20,})", value)
    if channel_match:
        return channel_match.group(1)

    if value.startswith("@"):
        url = f"https://www.youtube.com/{value}"
    elif value.startswith("http://") or value.startswith("https://"):
        url = value
    else:
        url = f"https://www.youtube.com/@{value}"

    html = fetch_text(url)
    for pattern in (
        r'"externalId"\s*:\s*"(UC[\w-]{20,})"',
        r'"channelId"\s*:\s*"(UC[\w-]{20,})"',
        r'https://www\.youtube\.com/channel/(UC[\w-]{20,})',
    ):
        match = re.search(pattern, html)
        if match:
            return match.group(1)

    raise ValueError(f"Could not resolve a YouTube channel_id from: {source}")


def parse_rss_feed(xml_text: str) -> list[dict]:
    """Parse YouTube Atom RSS XML into a list of video metadata dicts."""
    root = ET.fromstring(xml_text)
    videos = []
    for entry in root.findall("atom:entry", NS):
        video_id = (entry.findtext("yt:videoId", default="", namespaces=NS) or "").strip()
        title = (entry.findtext("atom:title", default="", namespaces=NS) or "").strip()
        published = (entry.findtext("atom:published", default="", namespaces=NS) or "").strip()
        link_el = entry.find("atom:link[@rel='alternate']", NS)
        url = link_el.attrib.get("href", "") if link_el is not None else ""
        if not url and video_id:
            url = f"https://www.youtube.com/watch?v={video_id}"
        description = (
            entry.findtext("media:group/media:description", default="", namespaces=NS) or ""
        ).strip()
        videos.append(
            {
                "video_id": video_id,
                "title": title,
                "published": published,
                "url": url,
                "description": description,
            }
        )
    return videos


def load_config(config_path: pathlib.Path) -> dict:
    """Load the saved YouTube channel configuration if it exists."""
    if not config_path.exists():
        return {"channel_id": "", "handle": ""}
    with config_path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def save_config(config_path: pathlib.Path, channel_id: str, handle: str) -> None:
    """Persist channel_id and handle to youtube_channel.json."""
    config_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {"channel_id": channel_id, "handle": handle}
    with config_path.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2)
        fh.write("\n")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Sync recent YouTube channel videos via RSS for deduplication."
    )
    parser.add_argument("--channel-id", help="YouTube channel ID (starts with UC...)")
    parser.add_argument("--handle", help="YouTube @handle or channel URL")
    parser.add_argument(
        "--config",
        type=pathlib.Path,
        default=DEFAULT_CONFIG_PATH,
        help="Path to youtube_channel.json",
    )
    parser.add_argument(
        "--out",
        type=pathlib.Path,
        default=DEFAULT_OUT_PATH,
        help="Output JSON path (default: swarm-state/youtube_history.json)",
    )
    parser.add_argument(
        "--save",
        action="store_true",
        help="Save resolved channel_id/handle back to config file",
    )
    args = parser.parse_args()

    cfg = load_config(args.config)
    raw_source = args.channel_id or args.handle or cfg.get("channel_id") or cfg.get("handle")
    if not raw_source:
        print(
            f"No YouTube channel_id or handle configured in {args.config}. "
            "Pass --channel-id UC... or --handle @yourchannel (with --save to persist).",
            file=sys.stderr,
        )
        return 2

    try:
        channel_id = resolve_channel_id(raw_source)
        rss_url = f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}"
        xml_text = fetch_text(rss_url)
        videos = parse_rss_feed(xml_text)
    except (urllib.error.URLError, ValueError, ET.ParseError) as exc:
        print(f"Failed to fetch/parse YouTube RSS feed: {exc}", file=sys.stderr)
        return 1

    handle = args.handle or cfg.get("handle", "")
    if args.save:
        save_config(args.config, channel_id, handle)

    args.out.parent.mkdir(parents=True, exist_ok=True)
    result = {
        "channel_id": channel_id,
        "rss_url": rss_url,
        "fetched_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "count": len(videos),
        "videos": videos,
    }
    with args.out.open("w", encoding="utf-8") as fh:
        json.dump(result, fh, indent=2)
        fh.write("\n")

    print(f"Synced {len(videos)} videos for {channel_id} -> {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
