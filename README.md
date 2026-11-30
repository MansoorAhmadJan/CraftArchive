# CraftArchive

CraftArchive turns traditional craft footage into a multilingual guide. Gemini reads the clip to identify tools, materials, steps, and safety precautions. The browser captures a real frame at each step timestamp. The guide can be edited in English, Urdu, or Pashto and exported as a self-contained HTML file with all three languages and the captured images.

## Local setup

Use Node.js 24 and npm. Keep the existing `.env.local` if it already has a Gemini API key. Otherwise copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`. Leave the key server-side and out of Git. The default is `gemini-3.5-flash-lite`. To use another model with video and structured JSON support, set `GEMINI_MODEL` in the same file.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. If PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

Choose or drop a short MP4 or WebM clip, preview it, then select **Generate guide**. Use the language buttons to review translations, **Edit guide** to make changes, and **Export guide** to download the result. Selecting a step image seeks the source clip to its timestamp. Export before refreshing or starting a new video, as edits live in the current browser session.

Use a clip with clear, visible changes in technique. Clips can be up to 60 seconds. For the broadest playback support, use H.264 MP4. When you generate a guide from a clip over 4 MB, the browser compresses a copy for Gemini and keeps the original for preview and keyframes. Keep the tab visible during compression, which runs at playback speed and may take a second pass. If your browser cannot compress the clip, try a lower-resolution export or a clip under 4 MB.

## Project structure

```text
src/
  app/                          Next.js App Router, homepage, and POST /api/analyze
  features/
    video-upload/                Video upload
    craft-guides/                Generated craft guides
    keyframes/                   Video keyframe display
    instruction-editor/          Editable instructions
    export/                      Guide export
  server/
    gemini/                      Server-side Gemini integration
```

## Checks and deployment

Run `npm run lint` and `npm run build`. Use `npm start` to run the production build locally.

1. Import the CraftArchive repository into Vercel and select the Next.js preset and Node.js 24.x.
2. Add `GEMINI_API_KEY` to the intended Vercel environments and optionally set `GEMINI_MODEL`.
3. Keep Fluid Compute enabled so the Node.js function can run with its configured 120-second maximum. The Gemini call times out after 100 seconds so the route can return a helpful error before the function deadline.
4. Deploy and generate a guide from a short clip. Confirm the frames appear, switch between all three languages, make an edit, and reopen the exported HTML.

The browser uploads binary video directly to the Next.js route. The 4 MB API cap fits within Vercel’s default 4.5 MB request limit. The server sends the uploaded copy inline to Gemini and returns validated guide JSON. The browser extracts and embeds the keyframes locally from the original video.

For a smoke test, use this [18-second pottery clip by khanhhoangminh on Pexels](https://videos.pexels.com/video-files/15875085/15875085-sd_640_360_24fps.mp4).

[Gemini model capabilities](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) · [Gemini video input](https://ai.google.dev/gemini-api/docs/video-understanding) · [Vercel function limits](https://vercel.com/docs/functions/limitations) · [Vercel environment variables](https://vercel.com/docs/environment-variables)

Homepage photograph by [Earl Wilcox on Unsplash](https://unsplash.com/photos/person-holding-round-clay-pot--aebrWVmr80).
