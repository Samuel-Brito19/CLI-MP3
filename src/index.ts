#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

import { Command } from "commander";
import ffmpegPath from "ffmpeg-static";
import sanitize from "sanitize-filename";
import ytdlp from "yt-dlp-exec";

type CliOptions = {
  output: string;
  filename?: string;
  quality: string;
};

const program = new Command();

program
  .name("cli-mp3")
  .description("Extract and compress MP3 audio from a YouTube video.")
  .argument("<url>", "YouTube video URL")
  .option("-o, --output <dir>", "directory for the generated MP3", "downloads")
  .option("-f, --filename <name>", "custom output filename without extension")
  .option("-q, --quality <kbps>", "MP3 audio bitrate", "192")
  .action(async (url: string, options: CliOptions) => {
    try {
      await downloadMp3(url, options);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Error: ${message}`);
      process.exitCode = 1;
    }
  });

program.parse();

async function downloadMp3(url: string, options: CliOptions): Promise<void> {
  if (!ffmpegPath) {
    throw new Error("ffmpeg-static did not provide an ffmpeg binary for this platform.");
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("Invalid video URL.");
  }

  if (!parsedUrl.hostname.includes("youtube.com") && !parsedUrl.hostname.includes("youtu.be")) {
    throw new Error("Only YouTube URLs are supported right now.");
  }

  const outputDir = path.resolve(options.output);
  await fs.promises.mkdir(outputDir, { recursive: true });

  const baseName = options.filename ? sanitize(options.filename) : "%(title).200B";
  const safeBaseName = baseName || "youtube-audio";
  const outputTemplate = path.join(outputDir, `${safeBaseName}.%(ext)s`);
  const audioQuality = normalizeAudioQuality(options.quality);

  console.log("Downloading and converting audio...");

  await ytdlp.exec(
    url,
    {
      extractAudio: true,
      audioFormat: "mp3",
      audioQuality,
      ffmpegLocation: ffmpegPath,
      output: outputTemplate,
      noPlaylist: true,
      noWarnings: true,
    },
    { stdio: "inherit" },
  );

  console.log(`Saved MP3 in: ${outputDir}`);
}

function normalizeAudioQuality(value: string): string {
  return /^\d+$/.test(value) ? `${value}K` : value;
}
