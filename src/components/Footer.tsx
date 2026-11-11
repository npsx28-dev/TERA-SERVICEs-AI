import React from 'react';

interface FooterProps {
  onOpenPolicies: () => void;
}

const Footer: React.FC<FooterProps> = ({ onOpenPolicies }) => {
  return (
    <footer className="w-full py-10 border-t border-border mt-auto bg-surface flex flex-col md:flex-row justify-between items-center gap-4 px-8 md:px-16 text-xs text-muted font-medium">
      <div className="flex items-center gap-2.5">
        <div className="w-6 h-6 rounded-lg overflow-hidden bg-[#fae4e7] border border-pink-200/60 p-0.5 flex items-center justify-center shrink-0">
          <img
            src="/assets/aistudio/LOgo________13f1ca64.png"
            alt="TERA SERVICES AI"
            className="w-full h-full object-contain"
          />
        </div>
        <span>&copy; {new Date().getFullYear()} TERA SERVICES AI. All rights reserved.</span>
      </div>
      <div className="flex gap-6 items-center flex-wrap justify-center">
        <button 
          onClick={onOpenPolicies} 
          className="hover:text-accent transition-colors underline decoration-dotted underline-offset-4"
        >
          นโยบายการให้บริการ (Service Policies)
        </button>
        <span>•</span>
        <button 
          onClick={onOpenPolicies} 
          className="hover:text-accent transition-colors underline decoration-dotted underline-offset-4"
        >
          ข้อกำหนดทั่วไป (Terms of Use)
        </button>
      </div>
    </footer>
  );
};

export default Footer;
