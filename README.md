# cli-mp3

TypeScript CLI that extracts and compresses MP3 audio from a YouTube video.

## Setup

```bash
npm install
```

## Development

```bash
npm run dev -- "https://www.youtube.com/watch?v=VIDEO_ID"
```

By default, files are saved directly to your system Downloads folder.

## Build

```bash
npm run build
npm start -- "https://www.youtube.com/watch?v=VIDEO_ID"
```

## Options

```bash
cli-mp3 <url> --output ~/Downloads --filename my-song --quality 192
```
