import React from 'react';
import teraLogo from '../assets/images/tera_services_ai_logo.png';

interface FooterProps {
  onOpenPolicies: () => void;
}

const Footer: React.FC<FooterProps> = ({ onOpenPolicies }) => {
  return (
    <footer className="w-full py-8 border-t glass-navbar mt-auto px-6 md:px-12 text-xs text-muted">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md overflow-hidden bg-pastel-pink/60 border border-border p-0.5 flex items-center justify-center shrink-0">
            <img
              src={teraLogo}
              alt="TERA SERVICES AI"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <span>&copy; {new Date().getFullYear()} TERA SERVICES AI</span>
        </div>
        <div className="flex gap-5 items-center flex-wrap justify-center">
          <button
            type="button"
            onClick={onOpenPolicies}
            className="hover:text-ink transition-colors underline decoration-dotted underline-offset-4 cursor-pointer"
          >
            นโยบายการให้บริการ (Service Policies)
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onOpenPolicies}
            className="hover:text-ink transition-colors underline decoration-dotted underline-offset-4 cursor-pointer"
          >
            ข้อกำหนดทั่วไป (Terms of Use)
          </button>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
