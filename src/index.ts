#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

import ytdl from "@distube/ytdl-core";
import { Command } from "commander";
import ffmpeg from "fluent-ffmpeg";
import ffmpegPath from "ffmpeg-static";
import sanitize from "sanitize-filename";

type CliOptions = {
  output: string;
  filename?: string;
  quality: string;
};

const program = new Command();

program
  .name("cli-mp3")
  .description("Extract MP3 audio from a YouTube video.")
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

  if (!ytdl.validateURL(url)) {
    throw new Error("Invalid YouTube URL.");
  }

  ffmpeg.setFfmpegPath(ffmpegPath);

  const info = await ytdl.getInfo(url);
  const videoTitle = info.videoDetails.title || "youtube-audio";
  const baseName = sanitize(options.filename || videoTitle) || "youtube-audio";
  const outputDir = path.resolve(options.output);
  const outputPath = path.join(outputDir, `${baseName}.mp3`);

  await fs.promises.mkdir(outputDir, { recursive: true });

  const audioStream = ytdl.downloadFromInfo(info, {
    filter: "audioonly",
    quality: "highestaudio",
  });

  console.log(`Downloading: ${videoTitle}`);

  await new Promise<void>((resolve, reject) => {
    ffmpeg(audioStream)
      .audioBitrate(options.quality)
      .format("mp3")
      .save(outputPath)
      .on("error", reject)
      .on("end", () => resolve());
  });

  console.log(`Saved: ${outputPath}`);
}
