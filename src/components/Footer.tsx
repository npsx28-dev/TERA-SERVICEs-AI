import React from 'react';

interface FooterProps {
  onOpenPolicies: () => void;
}

const Footer: React.FC<FooterProps> = ({ onOpenPolicies }) => {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <footer className="w-full py-10 border-t border-border glass-navbar mt-auto px-4 sm:px-8 text-xs text-muted">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex items-center gap-2">
          <span className="font-bold text-ink">TERA SERVICEs AI</span>
          <span aria-hidden="true">·</span>
          <span>&copy; {new Date().getFullYear()}</span>
        </div>

        <nav aria-label="Footer Navigation" className="flex flex-wrap items-center justify-center gap-5">
          <button
            type="button"
            onClick={() => scrollTo('platform')}
            className="hover:text-ink transition-colors cursor-pointer"
          >
            AI Platform
          </button>
          <button
            type="button"
            onClick={() => scrollTo('capabilities')}
            className="hover:text-ink transition-colors cursor-pointer"
          >
            Products
          </button>
          <button
            type="button"
            onClick={() => scrollTo('workspace')}
            className="hover:text-ink transition-colors cursor-pointer"
          >
            Workspace
          </button>
          <button
            type="button"
            onClick={() => scrollTo('ecosystem')}
            className="hover:text-ink transition-colors cursor-pointer"
          >
            Ecosystem
          </button>
        </nav>

        <div className="flex gap-4 items-center flex-wrap justify-center">
          <button
            type="button"
            onClick={onOpenPolicies}
            className="hover:text-ink transition-colors underline decoration-dotted underline-offset-4 cursor-pointer"
          >
            Service Policies
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onOpenPolicies}
            className="hover:text-ink transition-colors underline decoration-dotted underline-offset-4 cursor-pointer"
          >
            Terms of Use
          </button>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
