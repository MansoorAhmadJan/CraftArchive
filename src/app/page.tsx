import { BookOpen, Clapperboard, Languages, LibraryBig, ScanLine, Sparkles, Upload } from "lucide-react";
import { Workspace } from "@/features/video-upload/workspace";

const workflow = [
  { title: "Upload a clip", description: "Choose a short video that shows a craft in action.", icon: Clapperboard },
  { title: "Extract the technique", description: "Gemini identifies the steps, tools, and moments worth keeping.", icon: ScanLine },
  { title: "Share the guide", description: "Refine the guide in English, Urdu, or Pashto and export it.", icon: BookOpen },
];

export default function Home() {
  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <a href="#" className="brand" aria-label="CraftArchive home"><span className="brand-mark"><LibraryBig size={20} /></span>Craft<span>Archive</span></a>
          <nav aria-label="Main navigation">
            <a href="#library" className="nav-library"><LibraryBig size={17} /><span>Library</span></a>
            <a href="#how-it-works" className="nav-about">How it works</a>
            <a href="#studio" className="button header-button"><Upload size={16} />Open studio</a>
          </nav>
        </div>
      </header>
      <main>
        <section className="hero shell" aria-labelledby="hero-heading">
          <div className="hero-copy">
            <p className="eyebrow"><span className="ornament" aria-hidden="true">✦</span> THE CRAFT DOCUMENTATION STUDIO</p>
            <h1 id="hero-heading">Keep the craft <em>alive.</em></h1>
            <p className="hero-description">Turn a short video of a traditional craft into an illustrated, step-by-step guide in three languages.</p>
            <div className="hero-languages"><Languages size={19} aria-hidden="true" /><span>English</span><span lang="ur" dir="rtl">اردو</span><span lang="ps" dir="rtl">پښتو</span></div>
          </div>
          <figure className="hero-photo" aria-label="Clay-covered hands shaping a vessel on a pottery wheel">
            <figcaption><span className="photo-line" /> WHEEL-THROWN POTTERY</figcaption>
          </figure>
        </section>
        <Workspace />
        <section className="workflow" id="how-it-works" aria-labelledby="workflow-heading">
          <div className="shell">
            <h2 id="workflow-heading">From video to guide</h2>
            <div className="workflow-grid">
              {workflow.map(({ icon: Icon, title, description }) => (
                <div className="workflow-item" key={title}>
                  <span className="workflow-icon"><Icon size={22} /></span>
                  <div><h3>{title}</h3><p>{description}</p></div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer shell">
        <a href="#" className="brand"><LibraryBig size={17} />Craft<span>Archive</span></a>
        <p><Sparkles size={14} /> Analysis powered by Gemini</p>
      </footer>
    </>
  );
}
