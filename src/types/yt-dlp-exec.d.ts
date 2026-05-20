declare module "yt-dlp-exec" {
  type Flags = Record<string, string | number | boolean | undefined>;
  type ProcessOptions = Record<string, unknown>;

  type YtDlpExec = {
    (url: string | string[], flags?: Flags, options?: ProcessOptions): Promise<unknown>;
    exec(url: string | string[], flags?: Flags, options?: ProcessOptions): Promise<unknown>;
  };

  const ytdlp: YtDlpExec;
  export = ytdlp;
}
