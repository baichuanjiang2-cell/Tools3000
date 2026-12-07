/* ─────────────────────────────────────────────────────────────────────────────
 * TranslatePage — 翻译页（输入文字 → 翻译成目标语言）
 *
 * 复用核心 TranslationService（宿主级 translate.pageTranslate / pageGetSettings），
 * 独立于 capture 插件生命周期。翻译服务商沿用全局配置，本页只负责选目标语言。
 * ───────────────────────────────────────────────────────────────────────────── */

import { useState, useEffect, useMemo, useCallback, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Button, Select, type SelectOption } from '../components/UIKit';
import { bridgeRequest } from '../hooks/useBridge';
import { Languages, Copy, Check, AlertTriangle, Loader2 } from 'lucide-react';
import './TranslatePage.css';

interface TranslateResultPayload {
  success: boolean;
  translation: string;
  detectedSourceLang?: string;
  resolvedTargetLang?: string;
  providerUsed?: string;
  elapsedMs?: number;
  errorCode?: string;
  errorMessage?: string;
}

export const TranslatePage: FC = () => {
  const { t } = useTranslation();
  const [sourceText, setSourceText] = useState('');
  const [targetLang, setTargetLang] = useState('auto');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TranslateResultPayload | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // 进入页面时读取已保存的目标语言作为默认值（复用现有翻译设置）
  useEffect(() => {
    let cancelled = false;
    bridgeRequest<{ targetLang?: string }>('translate.pageGetSettings', undefined, { silent: true })
      .then((res) => {
        if (!cancelled && res && typeof res.targetLang === 'string' && res.targetLang) {
          setTargetLang(res.targetLang);
        }
      })
      .catch(() => {
        // 读取失败时保持默认 'auto'
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const languageOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'auto', label: t('translatePage.langAuto', 'Auto (Smart Detect)') },
      { value: 'zh-Hans', label: t('translate.langZhHans') },
      { value: 'zh-Hant', label: t('translate.langZhHant') },
      { value: 'en', label: t('translate.langEn') },
      { value: 'ja', label: t('translate.langJa') },
      { value: 'ko', label: t('translate.langKo') },
      { value: 'fr', label: t('translate.langFr') },
      { value: 'de', label: t('translate.langDe') },
      { value: 'es', label: t('translate.langEs') },
      { value: 'ru', label: t('translate.langRu') },
      { value: 'pt', label: t('translate.langPt') },
      { value: 'pl', label: t('translate.langPl') },
      { value: 'tr', label: t('translate.langTr') },
      { value: 'vi', label: t('translate.langVi') },
      { value: 'it', label: t('translate.langIt') },
      { value: 'id', label: t('translate.langId') },
      { value: 'ar', label: t('translate.langAr') },
    ],
    [t],
  );

  const handleTranslate = useCallback(async () => {
    const text = sourceText.trim();
    if (!text || loading) return;
    setLoading(true);
    setErrorText(null);
    setResult(null);
    try {
      const res = await bridgeRequest<TranslateResultPayload>('translate.pageTranslate', { text, targetLang });
      if (res && res.success) {
        setResult(res);
      } else {
        setErrorText(res?.errorMessage || res?.errorCode || t('translatePage.translateFailed', 'Translation failed'));
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [sourceText, targetLang, loading, t]);

  const handleCopy = useCallback(async () => {
    if (!result?.translation) return;
    try {
      await navigator.clipboard.writeText(result.translation);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // 剪贴板不可用时静默忽略
    }
  }, [result]);

  const canTranslate = sourceText.trim().length > 0 && !loading;
  const placeholderText = t('translatePage.placeholder', 'Type or paste the text you want to translate...');

  return (
    <div className="translate-page" style={{ animation: 'fadeIn 0.3s ease' }}>
      <Card className="translate-page__card">
        <textarea
          className="translate-page__textarea"
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          placeholder={placeholderText}
          rows={7}
          disabled={loading}
          aria-label={placeholderText}
        />
        <div className="translate-page__controls">
          <div className="translate-page__lang">
            <span className="translate-page__lang-label">{t('translatePage.targetLang', 'Target Language')}</span>
            <Select
              id="translate-page-target-lang"
              value={targetLang}
              onChange={(v) => setTargetLang(v)}
              options={languageOptions}
              maxHeight={340}
            />
          </div>
          <Button variant="primary" onClick={() => void handleTranslate()} disabled={!canTranslate}>
            {loading
              ? <Loader2 size={15} className="uikit-spin-icon" aria-hidden="true" />
              : <Languages size={15} aria-hidden="true" />}
            <span>{loading ? t('common.loading', 'Loading...') : t('translatePage.translateBtn', 'Translate')}</span>
          </Button>
        </div>
      </Card>

      <Card className="translate-page__card translate-page__result-card">
        {loading && (
          <div className="translate-page__status" role="status">
            <Loader2 size={16} className="uikit-spin-icon" aria-hidden="true" />
            <span>{t('common.loading', 'Loading...')}</span>
          </div>
        )}

        {!loading && errorText && (
          <div className="translate-page__error" role="alert">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>
              {t('translatePage.translateFailed', 'Translation failed')}
              {errorText ? `: ${errorText}` : ''}
            </span>
          </div>
        )}

        {!loading && !errorText && result && (
          <div className="translate-page__result">
            <div className="translate-page__result-bar">
              {result.detectedSourceLang ? (
                <span className="translate-page__detected">
                  {t('translatePage.detected', 'Detected: {{lang}}', { lang: result.detectedSourceLang })}
                </span>
              ) : (
                <span />
              )}
              <Button variant="secondary" onClick={() => void handleCopy()}>
                {copied
                  ? <Check size={14} aria-hidden="true" />
                  : <Copy size={14} aria-hidden="true" />}
                <span>{copied ? t('translatePage.copied', 'Copied') : t('common.copy', 'Copy')}</span>
              </Button>
            </div>
            <div className="translate-page__result-text">{result.translation}</div>
          </div>
        )}

        {!loading && !errorText && !result && (
          <div className="translate-page__hint">{t('translatePage.resultHint', 'Translation will appear here')}</div>
        )}
      </Card>
    </div>
  );
};

export default TranslatePage;