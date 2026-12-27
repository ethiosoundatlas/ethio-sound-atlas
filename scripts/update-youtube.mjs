// Candidate discovery scaffold. Requires YOUTUBE_API_KEY in GitHub Actions secrets.
// This intentionally discovers candidates only. It does not auto-publish unverified metadata.
import fs from "node:fs/promises";

const apiKey = process.env.YOUTUBE_API_KEY;
if (!apiKey) throw new Error("Missing YOUTUBE_API_KEY");
const queries = [
  "Ethiopian traditional music",
  "Ethiopian classical music instrumental",
  "Ethiopian instrumental music krar masenqo begena",
  "Ethiopian Orthodox mezmur",
  "Ethiopian gospel worship music",
  "Ethiopian Catholic hymn",
  "Ethiopian Islamic devotional nasheed",
  "Ethiopian jazz orchestra",
  "Afaan Oromo traditional music",
  "Tigrigna traditional music",
  "Somali Ethiopian music"
];

const candidates = [];
for (const q of queries) {
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.search = new URLSearchParams({
    key: apiKey, part: "snippet", type: "video", maxResults: "10",
    q, videoEmbeddable: "true", safeSearch: "strict"
  });
  const response = await fetch(url);
  if (!response.ok) throw new Error(`YouTube API error ${response.status}: ${await response.text()}`);
  const data = await response.json();
  for (const item of data.items ?? []) {
    candidates.push({
      video_id: item.id.videoId,
      title_candidate: item.snippet.title,
      channel_candidate: item.snippet.channelTitle,
      published_at_candidate: item.snippet.publishedAt,
      query: q,
      url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
      review_status: "needs-human-review"
    });
  }
}
const unique = [...new Map(candidates.map(x => [x.video_id, x])).values()];
await fs.mkdir("data", { recursive: true });
await fs.writeFile("data/youtube-candidates.json", JSON.stringify({
  generated_at: new Date().toISOString(),
  editorial_note: "Discovery candidates only. Verify title, artist, language, tradition, year, instruments and rights before adding to songs.json.",
  candidates: unique
}, null, 2));
console.log(`Saved ${unique.length} unique candidates for editorial review.`);
