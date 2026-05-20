declare module "yt-dlp-exec" {
  import type { Options } from "node:child_process";

  type Flags = Record<string, string | number | boolean | undefined>;

  type YtDlpExec = {
    (url: string | string[], flags?: Flags, options?: Options): Promise<unknown>;
    exec(url: string | string[], flags?: Flags, options?: Options): Promise<unknown>;
  };

  const ytdlp: YtDlpExec;
  export = ytdlp;
}
