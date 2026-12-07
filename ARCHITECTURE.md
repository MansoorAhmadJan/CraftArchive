# CraftArchive architecture

## Video and analysis

The Next.js App Router serves the studio and sample media. The browser retains an object URL for the original video while it is open. For clips over 4 MB, browser-native canvas, Web Audio, and MediaRecorder produce a smaller copy before upload. The API accepts raw MP4 or WebM up to 4,000,000 bytes, checks the browser-supplied duration against the 60-second limit, and runs as a Vercel-compatible Node.js function. The Gemini timeout is 100 seconds within the function’s 120-second limit.

The server alone uses `GEMINI_API_KEY`. It sends the video inline to Gemini and validates the JSON schema and application constraints, including translations, evidence classifications, chronology, and timestamp range. A model failure returns an error to the studio. The browser seeks through the original video and uses canvas to capture the validated step timestamps.

Each step carries a title, technique, evidence description, rationale, and an observed or inferred classification. The guide displays footage-supported safety measures separately from craft-specific precautions Gemini recommends. Common mistakes are labeled as AI guidance. Gaps record ambiguities or stages the footage omits. The archivist enters cultural and source metadata. New guides are drafts, and editing a reviewed guide returns it to draft so the review label reflects the current revision.

On Vercel, the project Firewall rate-limits `POST /api/analyze` before the function reads an upload or calls Gemini. The rule is configured separately from the Git deployment. The upload UI handles both firewall and Gemini 429 responses.

## Browser archive

IndexedDB database `craftarchive` version 1 has two object stores keyed by guide ID.

- `guides` holds the editable multilingual guide, cultural metadata, timestamps, and JPEG keyframes.
- `summaries` holds translated titles, region, tradition, review status, and dates. Search reads summaries and loads the full guide only when opened.

Saving or deleting writes both stores in one transaction. Existing entries are updated only if the saved revision still matches the version opened in the studio. **Save to library** commits the current edits. The archive belongs to one browser profile and site origin. It has no server sync, and the original video is retained only while open in the studio. IndexedDB storage can be cleared by the browser or user.

Earlier guides keep their existing translations, safety recommendations, review status, and keyframes. The separate safety evidence list is optional when reading those records, so the release needs no IndexedDB schema migration.

## Export

Offline HTML and browser printing use the same escaped document renderer. The export scope is either the currently selected language (the default) or all three translations; all-language exports place the selected language first and include navigation. Both scopes retain RTL direction for Urdu and Pashto, embedded keyframes, archive metadata, review status, evidence labels, and safety information.

The print stylesheet targets A4, declares page margins, and adds centered page numbers in browsers that support page-margin boxes. Content flows naturally between language sections without forced page breaks. Print rules keep headings with following content, allow long steps to flow across pages, enlarge keyframes while preserving their aspect ratios, and give Urdu and Pashto wider text flow and increased line spacing. The browser supplies PDF generation and printer selection, so final print behavior can still vary by browser and print-dialog settings.
