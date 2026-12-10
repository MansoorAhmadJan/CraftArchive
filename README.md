# CraftArchive

[Live CraftArchive on Vercel](https://craft-archive.vercel.app/)

CraftArchive turns traditional craft footage into an editable, multilingual archive record. Gemini identifies techniques and explains why steps matter. Each step distinguishes footage evidence from inference, and the guide flags gaps, common mistakes, and safety precautions. The browser captures a real frame at each step timestamp.

## MLH × CNP Hackathon

CraftArchive was built for the MLH × CNP Hackathon (Hack Day Peshawar), hosted with Cloud Native Peshawar (CNP). The team was Mansoor Ahmad Jan, Awais Khan, and Kashan Nisar.

![CraftArchive showing the pottery sample video, language controls, and an English guide](docs/pottery-demo.jpg)

## Local setup

Use Node.js 24 and npm. Keep the existing `.env.local` if it already has a Gemini API key. Otherwise copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`. Leave the key server-side and out of Git. The default is `gemini-3.5-flash-lite`. To use another model with video and structured JSON support, set `GEMINI_MODEL` in the same file.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. If PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

1. Choose or drop an MP4 or WebM clip, or select **Try the pottery sample**. Preview the footage and select **Generate guide**.
2. Switch between English, Urdu, and Pashto. Use **Edit guide** to correct the technique, evidence labels, and translations, and add verified artisan name, region, craft tradition, cultural context, and source attribution. Mark the guide **Human-reviewed** after review. Editing a reviewed guide returns it to draft until you mark it reviewed again.
3. Select **Save to library**. Search the library by title in any supported language, region, or tradition. Open an entry to edit, save again, or export it. The library also lets you delete an entry and its keyframes.
4. Choose **Current language** (the default) or **All three languages** in **Export scope**. Both **Export HTML** and **Print / Save PDF** use that selection and preserve archive metadata, review status, evidence labels, safety information, translations, and embedded keyframes. The print layout targets A4 with page margins and page numbers where the browser supports them. **Print / Save PDF** opens the browser print dialog; select **Save as PDF** as the destination.

Save before refreshing or leaving the page. The library uses IndexedDB in the current browser profile and site origin. Saved guides include keyframes but do not include the original video. While the original clip is open, selecting a step image seeks to its timestamp. Clearing site data removes the local archive. Export records you need to keep or move between devices.

Use a clip with clear, visible changes in technique. Clips can be up to 60 seconds. For the broadest playback support, use H.264 MP4. When you generate a guide from a clip over 4 MB, the browser compresses a copy for Gemini and keeps the original for preview and keyframes. Keep the tab visible during compression, which runs at playback speed and may take a second pass. If your browser cannot compress the clip, try a lower-resolution export or a clip under 4 MB.

## Project structure

```text
src/
  app/                          Next.js App Router, homepage, and POST /api/analyze
  features/
    video-upload/                Video upload
    craft-guides/                Generated craft guides
    library/                     IndexedDB records and searchable summaries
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
4. Configure the analysis rate limit for the Vercel project as described below.
5. Deploy and generate a guide from the built-in sample. Add archive metadata, save, refresh, and reopen the saved entry. Check the saved keyframes, RTL language views, offline HTML, and browser print preview. Test an original video over 4 MB and under 60 seconds to exercise browser compression.

The browser uploads binary video directly to the Next.js route. The 4 MB API cap fits within Vercel’s default 4.5 MB request limit. The server sends the uploaded copy inline to Gemini and returns validated guide JSON. The browser extracts and embeds the keyframes locally from the original video.

### Vercel analysis rate limit

In the CraftArchive project’s Firewall settings, add a custom rule with **Request Path equals `/api/analyze`** and **HTTP Method equals `POST`** in the same condition group. Use **Rate Limit**, a fixed window of **60 seconds**, **5 requests** keyed by **IP**, and **429** when exceeded. Publish the rule. Vercel counts requests before they reach the function, so the limit applies across serverless instances without an application database. This is a project setting and needs to be published separately from the Git deployment. [Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

See [Architecture](ARCHITECTURE.md) for the analysis contract, storage model, and export flow.

The built-in sample includes English visual descriptions. Footage by [khanhhoangminh on Pexels](https://www.pexels.com/video/a-person-is-making-a-pottery-wheel-with-their-hands-15875085/) under the [Pexels license](https://www.pexels.com/license/). The credit identifies the footage creator. Enter the artisan and the craft’s origin only when you can verify them.

[Gemini model capabilities](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) · [Gemini video input](https://ai.google.dev/gemini-api/docs/video-understanding) · [Vercel function limits](https://vercel.com/docs/functions/limitations) · [Vercel environment variables](https://vercel.com/docs/environment-variables)

Homepage photograph by [Earl Wilcox on Unsplash](https://unsplash.com/photos/person-holding-round-clay-pot--aebrWVmr80).
