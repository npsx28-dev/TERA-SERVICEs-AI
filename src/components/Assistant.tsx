import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  Send,
  Brain,
  Globe,
  ArrowUpRight,
  X,
} from 'lucide-react';

interface AssistantProps {
  response: string;
  isListening: boolean;
  isProcessing: boolean;
  isHighThinking: boolean;
  setIsHighThinking: (val: boolean) => void;
  language: { code: string; label: string; name: string };
  startListening: () => void;
  toggleVoiceChat: () => void;
  isVoiceActive: boolean;
  toggleLang: (e: React.MouseEvent) => void;
  onRefine: (type: 'shorter' | 'details' | 'explain') => void;
  onSubmitQuery?: (query: string) => void;
  onClearResponse?: () => void;
  voiceError: string | null;
  setVoiceError: (val: string | null) => void;
}

const QUICK_PROMPTS = [
  'แนะนำวิลล่าภูเก็ตพร้อมสระว่ายน้ำ',
  'จองแม่บ้านทำความสะอาด 4 ชั่วโมง',
  'จัดรถรับส่งสนามบินสุวรรณภูมิ',
  'แนะนำที่พักสงบๆ ในเชียงใหม่',
];

const Assistant: React.FC<AssistantProps> = ({
  response,
  isProcessing,
  isHighThinking,
  setIsHighThinking,
  language,
  isVoiceActive,
  toggleLang,
  onRefine,
  onSubmitQuery,
  onClearResponse,
}) => {
  const { t } = useTranslation();
  const [promptInput, setPromptInput] = useState('');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed || isProcessing || !onSubmitQuery) return;
    setPromptInput('');
    onSubmitQuery(trimmed);
  };

  return (
    <section className="w-full max-w-4xl mx-auto flex flex-col gap-6">
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-muted font-medium">
          <span>TERA Concierge</span>
          <span aria-hidden="true">·</span>
          <span>ผู้ช่วย AI ส่วนตัวและระบบจองอัจฉริยะ</span>
        </div>
        <h1
          className="text-3xl sm:text-5xl font-extrabold tracking-tight text-ink leading-[1.12]"
          style={{ textWrap: 'balance' } as React.CSSProperties}
        >
          Lifestyle Services,{' '}
          <span className="text-accent">Simplified.</span>
        </h1>
        <p className="text-sm sm:text-base text-muted leading-relaxed max-w-2xl">
          พิมพ์สอบถามหรือแตะเพื่อสนทนาด้วยเสียงแบบเรียลไทม์ ให้ TERA AI ช่วยค้นหาที่พัก จองแม่บ้าน รถรับส่ง และวางแผนไลฟ์สไตล์ครบจบในที่เดียว
        </p>
      </div>

      {/* Interactive Text Prompt Bar */}
      <form onSubmit={handleFormSubmit} className="space-y-3">
        <div className="flex items-center gap-2 glass-card border focus-within:border-accent rounded-2xl p-2 transition-colors">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="พิมพ์สิ่งที่ต้องการ เช่น แนะนำพูลวิลล่าภูเก็ต หรือจองแม่บ้าน..."
            className="flex-1 bg-transparent px-3 py-2.5 text-sm text-ink placeholder:text-muted outline-none min-w-0"
            disabled={isProcessing}
          />
          <button
            type="submit"
            disabled={!promptInput.trim() || isProcessing || !onSubmitQuery}
            className="px-4 py-2.5 bg-accent hover:opacity-90 disabled:opacity-45 text-white text-xs sm:text-sm font-semibold rounded-xl transition-opacity flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send size={15} />
            <span>{isProcessing ? 'กำลังคิด...' : 'ส่งคำถาม'}</span>
          </button>
        </div>

        {/* Quick Suggested Prompts */}
        <div className="flex flex-wrap items-center gap-2">
          {QUICK_PROMPTS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={isProcessing || !onSubmitQuery}
              onClick={() => onSubmitQuery?.(suggestion)}
              className="px-3 py-1.5 glass-card hover:bg-pastel-pink/50 border text-xs font-medium text-ink rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-1"
            >
              <span>{suggestion}</span>
              <ArrowUpRight size={12} className="text-muted" />
            </button>
          ))}
        </div>
      </form>

      {/* Controls Bar: Deep Thinking & Language */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => setIsHighThinking(!isHighThinking)}
          aria-pressed={isHighThinking}
          className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isHighThinking
              ? 'bg-accent/15 backdrop-blur-[12px] border-accent text-accent'
              : 'glass-card text-muted hover:text-ink'
          }`}
        >
          <Brain size={14} />
          <span>High Thinking: {isHighThinking ? 'เปิดอยู่' : 'ปิด'}</span>
        </button>

        <button
          type="button"
          onClick={toggleLang}
          className="px-3.5 py-2 rounded-xl glass-card border text-xs font-semibold text-ink hover:border-accent/50 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Globe size={14} className="text-accent" />
          <span>ภาษา: {language.label} ({language.name})</span>
        </button>
      </div>

      {/* AI Response Display */}
      <AnimatePresence mode="wait">
        {response && (
          <motion.div
            key="assistant-response"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="glass-card border p-6 rounded-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <div className="flex items-center gap-2 font-medium">
                <span className="text-ink font-semibold">TERA AI Concierge</span>
                <span aria-hidden="true">·</span>
                <span>
                  {isProcessing
                    ? t('assistant.processing') || 'กำลังประมวลผล'
                    : isVoiceActive
                      ? t('assistant.listening', { label: language.label }) || 'กำลังรับฟังเสียง'
                      : t('assistant.ready') || 'พร้อมให้บริการ'}
                </span>
              </div>
              {onClearResponse && (
                <button
                  type="button"
                  onClick={onClearResponse}
                  className="p-1 rounded-lg text-muted hover:text-ink hover:bg-bg/70 transition-colors cursor-pointer"
                  aria-label="ปิดข้อความตอบกลับ"
                  title="ปิดข้อความ"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <p className="text-ink text-base leading-relaxed whitespace-pre-line">
              {response}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/70">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => onRefine('shorter')}
                className="text-xs font-medium text-muted hover:text-accent bg-bg border border-border px-3 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                สรุปให้สั้นลง
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => onRefine('details')}
                className="text-xs font-medium text-muted hover:text-accent bg-bg border border-border px-3 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                ขอรายละเอียดเพิ่ม
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => onRefine('explain')}
                className="text-xs font-medium text-muted hover:text-accent bg-bg border border-border px-3 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                อธิบายเพิ่มเติม
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default Assistant;
