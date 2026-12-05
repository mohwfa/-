/**
 * مكونات موحدة لكل المطبوعات (فواتير، سندات، كشوف حساب، تقارير).
 * التنسيق في ملف index.css تحت الصنف .sf-doc ويعتمد على اللون الأساسي --doc-accent
 * حتى يمكن تغيير هوية المطبوعات من الإعدادات.
 */
import React from 'react';
import { CompanySettings } from '../../types';
import { amountToArabicWords, defaultCurrencyWords } from '../../utils/tafqit';

export const DEFAULT_BRAND_COLOR = '#047857';

/** ألوان جاهزة للهوية */
export const BRAND_PRESETS: Array<{ color: string; name: string }> = [
  { color: '#047857', name: 'زمردي' },
  { color: '#1d4ed8', name: 'أزرق' },
  { color: '#0f766e', name: 'فيروزي' },
  { color: '#7c3aed', name: 'بنفسجي' },
  { color: '#b91c1c', name: 'أحمر' },
  { color: '#c2410c', name: 'برتقالي' },
  { color: '#a16207', name: 'ذهبي' },
  { color: '#1f2937', name: 'رمادي داكن' },
];

export const DEFAULT_INVOICE_CLOSING = 'نرجو التكرم بسداد المبلغ المتبقي خلال 30 يوماً من تاريخ الفاتورة.';

// نصوص افتراضية قديمة تخص البضائع، كانت تُحفظ دون أن تُطبع؛ نستبدلها بالجملة الجديدة
const LEGACY_FOOTER_TERMS = ['البضاعة المباعة لا ترد'];

/** الجملة الختامية للفاتورة (أو فارغ إذا كانت معطلة) */
export function invoiceClosingText(settings: CompanySettings): string {
  if (settings.showInvoiceFooterTerms === false) return '';
  const text = (settings.invoiceFooterTerms || '').trim();
  if (settings.showInvoiceFooterTerms === undefined && LEGACY_FOOTER_TERMS.some((t) => text.startsWith(t))) {
    return DEFAULT_INVOICE_CLOSING;
  }
  return text;
}

/** تنسيق المبالغ دائماً بخانتين عشريتين: 1,500.00 */
export function formatMoney(value: number | string | undefined): string {
  const n = Number(value) || 0;
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** المبلغ بالحروف حسب إعدادات العملة */
export function amountInWords(amount: number, settings: CompanySettings): string {
  const defaults = defaultCurrencyWords(settings.currency);
  return amountToArabicWords(amount, {
    currencyName: settings.currencyName?.trim() || defaults.currencyName,
    fractionName: settings.currencyFractionName?.trim() || defaults.fractionName,
    fractionUnits: settings.currencyFractionUnits || defaults.fractionUnits,
  });
}

/** رقم بمحاذاة صحيحة داخل النص العربي */
export const Num: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <span className={`sf-num ${className || ''}`}>{children}</span>
);

/** مبلغ مع العملة: 1,500.00 د.ل */
export const Money: React.FC<{ value: number | string | undefined; currency?: string; className?: string }> = ({
  value,
  currency,
  className,
}) => (
  <span className={className}>
    <Num>{formatMoney(value)}</Num>
    {currency ? <span className="sf-cur"> {currency}</span> : null}
  </span>
);

/**
 * رصيد بصيغة واضحة بدل الإشارة السالبة: "2,550.00 عليه" أو "300.00 له"
 * positiveMeans: ماذا يعني الرصيد الموجب (مدين = عليه في حساب العميل، له في حساب الموظف)
 */
export const BalanceText: React.FC<{
  value: number;
  positiveMeans?: 'عليه' | 'له';
  currency?: string;
  className?: string;
}> = ({ value, positiveMeans = 'عليه', currency, className }) => {
  const abs = Math.abs(value);
  if (abs < 0.005) {
    return (
      <span className={className}>
        <Num>0.00</Num> <span className="sf-muted">متوازن</span>
      </span>
    );
  }
  const negativeMeans = positiveMeans === 'عليه' ? 'له' : 'عليه';
  const label = value > 0 ? positiveMeans : negativeMeans;
  return (
    <span className={className}>
      <Num>{formatMoney(abs)}</Num>
      {currency ? <span className="sf-cur"> {currency}</span> : null} <span className="sf-tag">{label}</span>
    </span>
  );
};

const LOGO_SIZES: Record<string, number> = { xs: 32, sm: 40, md: 52, lg: 68 };
const FONT_SIZES: Record<string, string> = { compact: '11px', normal: '12.5px', comfortable: '13.5px' };

/** غلاف الصفحة: يضبط اللون الأساسي وحجم الخط ومقاس الورق */
export const DocPage: React.FC<{
  settings: CompanySettings;
  paper?: 'A4' | 'A5_landscape';
  className?: string;
  children: React.ReactNode;
}> = ({ settings, paper = 'A4', className, children }) => {
  const style = {
    '--doc-accent': settings.brandColor || DEFAULT_BRAND_COLOR,
    fontSize: FONT_SIZES[settings.printFontSize || 'normal'],
  } as React.CSSProperties;
  return (
    <div className={`sf-doc sf-paper-${paper === 'A5_landscape' ? 'a5' : 'a4'} ${className || ''}`} style={style}>
      {children}
    </div>
  );
};

export interface DocMetaItem {
  label: string;
  value: React.ReactNode;
}

/** ترويسة المستند: هوية المنشأة + نوع المستند ورقمه وتاريخه */
export const DocHeader: React.FC<{
  settings: CompanySettings;
  title: string;
  meta?: DocMetaItem[];
  compact?: boolean;
}> = ({ settings, title, meta = [], compact }) => {
  const headerStyle = settings.docHeaderStyle || 'line';
  const logoSize = settings.printLogoSize || 'sm';
  const showLogo = settings.showLogoInPrint !== false && logoSize !== 'hidden';
  const px = LOGO_SIZES[logoSize] || 40;
  const showContact = settings.showAddressPhoneInPrint !== false;
  const showLegal = settings.showTaxAndCRInPrint !== false;
  const showEmail = settings.showEmailInPrint !== false;

  const contactParts = [
    showContact && settings.address ? settings.address : '',
    showContact && settings.phone ? `هاتف ${settings.phone}` : '',
    showEmail && settings.email ? settings.email : '',
  ].filter(Boolean);
  const legalParts = [
    showLegal && settings.commercialRegister ? `س.ت ${settings.commercialRegister}` : '',
    showLegal && settings.taxNumber ? `ر.ض ${settings.taxNumber}` : '',
  ].filter(Boolean);

  const initial = (settings.companyName || '').trim().charAt(0) || '•';

  return (
    <div className={`sf-header sf-header-${headerStyle} ${compact ? 'sf-header-compact' : ''}`}>
      <div className="sf-co">
        {showLogo &&
          (settings.logoUrl ? (
            <img className="sf-logo-img" src={settings.logoUrl} alt="" style={{ width: px, height: px }} />
          ) : (
            <div className="sf-logo" style={{ width: px, height: px, fontSize: Math.round(px * 0.45) }}>
              {initial}
            </div>
          ))}
        <div className="sf-co-text">
          <div className="sf-co-name">{settings.companyName}</div>
          {contactParts.length > 0 && <div className="sf-co-line">{contactParts.join(' · ')}</div>}
          {legalParts.length > 0 && <div className="sf-co-line">{legalParts.join(' · ')}</div>}
        </div>
      </div>
      <div className="sf-doctitle">
        <div className="sf-doctitle-t">{title}</div>
        {meta.map((m, i) => (
          <div key={i} className="sf-doctitle-m">
            {m.label}: <b>{m.value}</b>
          </div>
        ))}
      </div>
    </div>
  );
};

/** بيانات المستند في عمودين بنظام العنوان: القيمة */
export const DocInfo: React.FC<{ items: Array<DocMetaItem | null | false | undefined> }> = ({ items }) => {
  const rows = items.filter(Boolean) as DocMetaItem[];
  if (rows.length === 0) return null;
  return (
    <div className="sf-info">
      {rows.map((r, i) => (
        <div key={i} className="sf-info-row">
          <span className="sf-info-l">{r.label}</span>
          <span className="sf-info-v">{r.value}</span>
        </div>
      ))}
    </div>
  );
};

/** بطاقات ملخص (مثل: إجمالي المدين، الدائن، الرصيد) */
export const DocSummary: React.FC<{
  items: Array<{ label: string; value: React.ReactNode; tone?: 'accent' | 'danger' | 'success' }>;
}> = ({ items }) => (
  <div className="sf-summary" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
    {items.map((it, i) => (
      <div key={i} className={`sf-summary-item ${it.tone ? `sf-tone-${it.tone}` : ''}`}>
        <span className="sf-summary-l">{it.label}</span>
        <span className="sf-summary-v">{it.value}</span>
      </div>
    ))}
  </div>
);

export const DocSectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="sf-section">{children}</div>
);

/** المبلغ بالحروف */
export const DocWords: React.FC<{ amount: number; settings: CompanySettings }> = ({ amount, settings }) => {
  if (settings.showAmountInWords === false) return null;
  return <div className="sf-words">{amountInWords(amount, settings)}</div>;
};

/** ملاحظة نصية (تدعم الأسطر المتعددة) */
export const DocNote: React.FC<{ label?: string; text?: string; variant?: 'plain' | 'boxed' }> = ({
  label,
  text,
  variant = 'plain',
}) => {
  if (!text || !text.trim()) return null;
  return (
    <div className={`sf-note ${variant === 'boxed' ? 'sf-note-boxed' : ''}`}>
      {label && <span className="sf-note-l">{label}: </span>}
      <span className="sf-note-t">{text.trim()}</span>
    </div>
  );
};

/** خانات التوقيع في أسفل المستند */
export const DocSignatures: React.FC<{ labels: string[]; names?: Array<string | undefined> }> = ({ labels, names }) => (
  <div className="sf-sign">
    {labels.map((l, i) => (
      <div key={i} className="sf-sign-box">
        <div className="sf-sign-line" />
        <div className="sf-sign-l">{l}</div>
        {names?.[i] && <div className="sf-sign-n">{names[i]}</div>}
      </div>
    ))}
  </div>
);

/** تذييل: ملاحظة ووقت الطباعة */
export const DocFooter: React.FC<{ note?: string }> = ({ note }) => {
  const now = new Date();
  const stamp = `${now.toISOString().substring(0, 10)} ${now.toTimeString().substring(0, 5)}`;
  return (
    <div className="sf-foot">
      <span>{note || ''}</span>
      <span>
        طُبع في <Num>{stamp}</Num>
      </span>
    </div>
  );
};
