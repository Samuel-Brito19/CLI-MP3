#!/usr/bin/env node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Readable } from "node:stream";

import { Command } from "commander";
import ffmpegPath from "ffmpeg-static";
import sanitize from "sanitize-filename";
import ytdlp from "yt-dlp-exec";

type CliOptions = {
  output: string;
  filename?: string;
  quality: string;
};

type YtDlpProcess = Promise<unknown> & {
  stdout?: Readable;
  stderr?: Readable;
};

const defaultOutputDir = path.join(os.homedir(), "Downloads");

const program = new Command();

program
  .name("cli-mp3")
  .description("Extract and compress MP3 audio from a YouTube video.")
  .argument("<url>", "YouTube video URL")
  .option(
    "-o, --output <dir>",
    "directory for the generated MP3",
    defaultOutputDir,
  )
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
    throw new Error(
      "ffmpeg-static did not provide an ffmpeg binary for this platform.",
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("Invalid video URL.");
  }

  if (
    !parsedUrl.hostname.includes("youtube.com") &&
    !parsedUrl.hostname.includes("youtu.be")
  ) {
    throw new Error("Only YouTube URLs are supported right now.");
  }

  const outputDir = resolveOutputDir(options.output);
  await fs.promises.mkdir(outputDir, { recursive: true });

  const baseName = options.filename
    ? sanitize(options.filename)
    : "%(title).200B";
  const safeBaseName = baseName || "youtube-audio";
  const outputTemplate = path.join(outputDir, `${safeBaseName}.%(ext)s`);
  const audioQuality = normalizeAudioQuality(options.quality);
  const progress = createProgressBar();
  const errorOutput: string[] = [];

  console.log(`Saving MP3 to: ${outputDir}`);

  const download = ytdlp.exec(
    url,
    {
      extractAudio: true,
      audioFormat: "mp3",
      audioQuality,
      ffmpegLocation: ffmpegPath,
      output: outputTemplate,
      noPlaylist: true,
      noWarnings: true,
      noColor: true,
      newline: true,
      progress: true,
      quiet: true,
      progressTemplate:
        "download:%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s",
    },
    { stdio: "pipe" },
  ) as YtDlpProcess;

  download.stdout?.setEncoding("utf8");
  download.stderr?.setEncoding("utf8");

  download.stdout?.on("data", (chunk: string) => {
    for (const line of chunk.split(/\r?\n/)) {
      progress.update(line);
    }
  });

  download.stderr?.on("data", (chunk: string) => {
    errorOutput.push(chunk);
    for (const line of chunk.split(/\r?\n/)) {
      progress.update(line);
    }
  });

  try {
    await download;
    progress.complete();
  } catch (error) {
    progress.clear();
    const details = errorOutput.join("").trim();
    if (details) {
      throw new Error(details);
    }
    throw error;
  }

  console.log(`Saved MP3 in: ${outputDir}`);
}

function resolveOutputDir(value: string): string {
  if (value === "~") {
    return os.homedir();
  }

  if (value.startsWith("~/")) {
    return path.join(os.homedir(), value.slice(2));
  }

  return path.resolve(value);
}

function normalizeAudioQuality(value: string): string {
  return /^\d+$/.test(value) ? `${value}K` : value;
}

function createProgressBar() {
  const width = 28;
  let lastPercent = -1;
  let rendered = false;

  return {
    update(line: string): void {
      const progress = parseProgress(line);
      if (!progress || progress.percent === lastPercent) {
        return;
      }

      lastPercent = progress.percent;
      rendered = true;
      const filled = Math.round((progress.percent / 100) * width);
      const bar = `${"#".repeat(filled)}${"-".repeat(width - filled)}`;
      const details = [
        progress.speed,
        progress.eta ? `ETA ${progress.eta}` : undefined,
      ]
        .filter(Boolean)
        .join(" | ");
      const suffix = details ? ` ${details}` : "";

      process.stderr.write(
        `\rDownloading [${bar}] ${progress.percent.toFixed(1).padStart(5)}%${suffix}`,
      );
    },
    complete(): void {
      const bar = "#".repeat(width);
      process.stderr.write(`\rDownloading [${bar}] 100.0%\n`);
    },
    clear(): void {
      if (rendered) {
        process.stderr.write("\n");
      }
    },
  };
}

function parseProgress(
  line: string,
): { percent: number; speed?: string; eta?: string } | null {
  const templateMatch = line.match(
    /download:\s*(\d+(?:\.\d+)?)%\|([^|]*)\|([^|]*)/,
  );
  if (templateMatch) {
    return {
      percent: clampPercent(Number(templateMatch[1])),
      speed: cleanProgressValue(templateMatch[2]),
      eta: cleanProgressValue(templateMatch[3]),
    };
  }

  const percentMatch = line.match(/(\d{1,3}(?:\.\d+)?)%/);
  if (!percentMatch) {
    return null;
  }

  return { percent: clampPercent(Number(percentMatch[1])) };
}

function cleanProgressValue(value: string): string | undefined {
  const cleaned = value.trim();
  return cleaned && cleaned !== "N/A" ? cleaned : undefined;
}

function clampPercent(value: number): number {
  if (Number.isNaN(value)) {
    return 0;
  }

  return Math.max(0, Math.min(100, value));
}
