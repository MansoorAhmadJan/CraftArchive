"use client";

import { LibraryBig, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import type { LibrarySummary } from "./storage";

function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase();
}

export function Library({ entries, loading, busy, error, onOpen, onDelete }: {
  entries: LibrarySummary[]; loading: boolean; busy: boolean; error: string;
  onOpen: (entry: LibrarySummary) => void; onDelete: (entry: LibrarySummary) => void;
}) {
  const [query, setQuery] = useState("");
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const matches = entries.filter((entry) => {
    const searchable = normalize([...Object.values(entry.title), entry.region, entry.tradition].join(" "));
    return terms.every((term) => searchable.includes(term));
  });

  return (
    <section className="shell archive" id="library" aria-labelledby="library-heading">
      <div className="studio-card">
        <div className="studio-heading">
          <div className="studio-icon"><LibraryBig size={22} /></div>
          <div><h2 id="library-heading">Craft library</h2><p>Saved guides and keyframes are stored in this browser.</p></div>
        </div>
        <label className="archive-search"><Search size={18} /><input type="search" dir="auto" placeholder="Search by title, region, or tradition" aria-label="Search saved crafts" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        {error && <p className="error-message" role="alert">{error}</p>}
        {loading ? <p role="status" className="archive-status">Opening the library…</p>
          : matches.length === 0 ? <p role="status" className="archive-status">{entries.length ? "No saved crafts match your search." : "Save a guide from the video studio to start your archive."}</p>
            : <ul className="archive-list">
              {matches.map((entry) => {
                const title = entry.title.en.trim() || entry.title.ur.trim() || entry.title.ps.trim() || "Untitled craft";
                return (
                  <li className="archive-entry" key={entry.id}>
                    <div><h3 dir="auto">{title}</h3>
                      <p><bdi>{entry.region}</bdi>{entry.region && entry.tradition && " · "}<bdi>{entry.tradition}</bdi></p>
                      <span className="evidence-tag">{entry.reviewStatus === "reviewed" ? "Human-reviewed" : "AI-generated draft"}</span>
                    </div>
                    <div className="archive-actions">
                      <button type="button" className="button secondary" onClick={() => onOpen(entry)} disabled={busy}>Open guide<span className="sr-only"> {title}</span></button>
                      <button type="button" className="remove-button" onClick={() => onDelete(entry)} disabled={busy} aria-label={`Delete ${title}`}><Trash2 size={18} /></button>
                    </div>
                  </li>
                );
              })}
            </ul>}
      </div>
    </section>
  );
}
