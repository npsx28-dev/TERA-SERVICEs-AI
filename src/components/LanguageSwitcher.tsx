import React from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';

const LanguageSwitcher: React.FC = () => {
  const { i18n } = useTranslation();

  const changeLanguage = (lng: string) => {
    i18n.changeLanguage(lng);
  };

  return (
    <div className="flex gap-2">
      <motion.button 
        initial={{ opacity: 0.5 }}
        animate={{ opacity: i18n.language === 'en' ? 1 : 0.5 }}
        onClick={() => changeLanguage('en')}
        className={`text-xs font-bold uppercase ${i18n.language === 'en' ? 'text-ink' : 'text-muted'}`}
      >
        EN
      </motion.button>
      <span className="text-muted">|</span>
      <motion.button 
        initial={{ opacity: 0.5 }}
        animate={{ opacity: i18n.language === 'th' ? 1 : 0.5 }}
        onClick={() => changeLanguage('th')}
        className={`text-xs font-bold uppercase ${i18n.language === 'th' ? 'text-ink' : 'text-muted'}`}
      >
        TH
      </motion.button>
    </div>
  );
};

export default LanguageSwitcher;
