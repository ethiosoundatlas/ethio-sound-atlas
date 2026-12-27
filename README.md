# ETHIO SOUND ATLAS

**Tagline:** Songs, stories & instruments across Ethiopia.

A starter website and editorial catalog structure for Ethiopian music across languages, regions, traditions and generations.

## Included
- `index.html`: responsive searchable catalog page.
- `data/songs.json`: song-record schema and clearly marked placeholder.
- `data/artists.json`: starter artist profile records with source links.
- Song and artist cards include outbound search shortcuts for Spotify, Pandora, Instagram, TikTok, Facebook, X and YouTube. These open platform search results; they are not account integrations and do not guarantee a match.
- `data/categories.json`: agreed content taxonomy.
- `scripts/update-youtube.mjs`: weekly discovery candidate collector.
- `.github/workflows/refresh.yml`: GitHub Actions schedule.

## Music coverage
Traditional and folk; classical and heritage; instrumental; contemporary and popular; religious and spiritual; historical recordings; music education.

Religious subcategories include Ethiopian Orthodox mezmur and liturgical chant; Protestant/Evangelical gospel, praise and worship; Catholic hymns and liturgical music; Islamic devotional music and nasheeds; and other documented faith/community traditions.

## Important editorial distinctions
- Genre/tradition, content type and performance format are separate dimensions.
- "Instrumental" is a content type, not automatically a genre.
- Distinguish Ethiopian traditional/classical forms from Western classical compositions performed by Ethiopian musicians.
- Attribute instruments to a specific recording only when track-specific evidence exists. Otherwise label them as artist-associated or ensemble-associated.
- Do not infer a religious tradition from an artist's name, language or song title.
- Do not reproduce copyrighted lyrics or audio without permission. Link to authorized sources or accept rights-cleared contributions.
- YouTube discovery produces candidates only. A human editor must verify every entry before adding it to the public catalog.

## Run locally
Open `index.html` in a browser. For best results, serve the folder with a local static server.

## Publish with GitHub Pages
1. Create a public GitHub repository named `ethio-sound-atlas`.
2. Upload the contents of this folder to the repository root.
3. In repository Settings -> Pages, choose deploy from branch, select `main` and `/ (root)`.
4. Save and wait for GitHub Pages to publish.

## Enable YouTube candidate discovery
1. Create a project in Google Cloud Console.
2. Enable YouTube Data API v3.
3. Create an API key and restrict it to YouTube Data API v3.
4. In GitHub repository Settings -> Secrets and variables -> Actions, add secret `YOUTUBE_API_KEY`.
5. Run Actions -> Discover new Ethiopian music -> Run workflow.
6. Review `data/youtube-candidates.json`; do not publish automatically.

The workflow runs weekly on Monday at 09:00 UTC. GitHub Actions schedules may start with some delay.

## Platform search links
The site builds search URLs from each song title plus artist, or each artist name. These are convenience links only. Confirm official artist accounts and verified recording URLs separately before presenting them as official.

## Before public launch
- Replace the sample song record with verified entries.
- Review artist biographies and sources.
- Add rights and permission records where needed.
- Add privacy, contact, corrections and submission pages.
- Check the proposed domain and trademark availability before registration. Domain availability is not confirmed.
