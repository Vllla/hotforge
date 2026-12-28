# HotForge

Windows app that turns long streams (Twitch, YouTube, Kick) into vertical 9:16 clips with subtitles. Runs on an ordinary laptop, no graphics card needed.

**[Website and download](https://vllla.github.io/hotforge/)** · [Українською](https://vllla.github.io/hotforge/) · [По-русски](https://vllla.github.io/hotforge/ru/) · [In English](https://vllla.github.io/hotforge/en/)

## Install

1. Download [HotForge-0.9.10-setup.exe](https://github.com/Vllla/hotforge/releases/download/v0.9.10/HotForge-0.9.10-setup.exe) (about 9 MB) and run it.
2. It downloads the remaining 10 GB by itself. If the connection drops, run it again: the download continues.
3. Windows 10 or 11, 64-bit, 8 GB of RAM, about 22 GB free during the installation.

Already have HotForge? Run the same file: it only updates the program, without downloading 10 GB. From version 0.9.10 on, the program also offers updates itself.

The `.bin` files in the 0.9.9 release are parts of the program. You do not need to download them by hand.

Only cut streams whose authors allow clips.

## Third-party components

HotForge is free. The installer includes components with their own licenses, among them:

- [Piper](https://github.com/OHF-Voice/piper1-gpl) (GPL-3.0), [Mutagen](https://github.com/quodlibet/mutagen) (GPL-2.0-or-later), [FFmpeg](https://ffmpeg.org) ([gyan.dev](https://www.gyan.dev/ffmpeg/builds/) build, GPL-3.0), [Qt for Python](https://www.qt.io/qt-for-python) (LGPL-3.0)
- [NLLB-200](https://huggingface.co/facebook/nllb-200-distilled-600M) translation model by Meta AI (CC BY-NC 4.0, non-commercial use only)
- [Whisper](https://github.com/openai/whisper) / [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (MIT), [Qwen3](https://huggingface.co/Qwen) (Apache-2.0), [yt-dlp](https://github.com/yt-dlp/yt-dlp) (Unlicense), [Deno](https://deno.com) (MIT)
- Voice "natasha": SOVA.ai (CC BY 4.0)
- Gameplay videos (CC BY): [GameplaysForFree](https://www.youtube.com/watch?v=XBIaqOm0RKQ), [Rephyr](https://www.youtube.com/watch?v=7ZzBSTWf_ik)

The Python source code of HotForge is included in the installed program folder.
