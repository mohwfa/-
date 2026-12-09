import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import {
  formatDeviceCode,
  isValidDeviceCode,
  licenseMessage,
  normalizeDeviceCode,
  toBase64Url,
  fromBase64Url,
} from '../../electron/licenseCore';

declare const __PRIVATE_KEY__: string;
declare const __PUBLIC_KEY__: string;

ed.hashes.sha512 = sha512;

const SECRET = fromBase64Url(__PRIVATE_KEY__);
const PUBLIC = fromBase64Url(__PUBLIC_KEY__);
const LOG_KEY = 'sanad_license_log_v1';

interface LogEntry {
  date: string;
  name: string;
  phone: string;
  device: string;
  key: string;
  notes: string;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function loadLog(): LogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
  } catch {
    return [];
  }
}
function saveLog(log: LogEntry[]) {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(log));
  } catch {
    /* ignore */
  }
}

function issueKey(device: string): string {
  const msg = new TextEncoder().encode(licenseMessage(device));
  const sig = ed.sign(msg, SECRET);
  if (!ed.verify(sig, msg, PUBLIC)) throw new Error('self-check failed');
  return toBase64Url(sig);
}

function whatsappPhone(p: string): string {
  let d = p.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '218' + d.slice(1); // رقم ليبي محلي
  return d;
}

function customerMessage(name: string, key: string) {
  return `مرحباً${name ? ' ' + name : ''}،\nهذا مفتاح تفعيل برنامج سند الخاص بجهازك:\n\n${key}\n\nافتح البرنامج ← الإعدادات ← تفعيل البرنامج، ثم الصق المفتاح واضغط «تفعيل».`;
}

function copy(text: string, btn: HTMLElement) {
  navigator.clipboard.writeText(text).then(() => {
    const old = btn.textContent;
    btn.textContent = 'تم النسخ ✓';
    setTimeout(() => (btn.textContent = old), 1500);
  });
}

function renderLog() {
  const q = ($<HTMLInputElement>('search').value || '').trim();
  const nq = normalizeDeviceCode(q);
  const log = loadLog().filter(
    (e) => !q || e.name.includes(q) || e.phone.includes(q) || (nq && normalizeDeviceCode(e.device).includes(nq))
  );
  $('logCount').textContent = String(loadLog().length);
  $('logBody').innerHTML = log.length
    ? log
        .map(
          (e, i) => `<tr>
        <td>${esc(e.date.substring(0, 10))}</td>
        <td><b>${esc(e.name)}</b>${e.notes ? `<div class="muted">${esc(e.notes)}</div>` : ''}</td>
        <td dir="ltr">${esc(e.phone)}</td>
        <td dir="ltr" class="mono">${esc(e.device)}</td>
        <td><button class="link" data-copy="${i}">نسخ المفتاح</button></td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="5" class="muted center">لا توجد سجلات.</td></tr>`;
  $('logBody')
    .querySelectorAll<HTMLButtonElement>('[data-copy]')
    .forEach((b) => b.addEventListener('click', () => copy(log[Number(b.dataset.copy)].key, b)));
}

function updateDeviceHint() {
  const v = $<HTMLInputElement>('device').value;
  const hint = $('deviceHint');
  if (!v.trim()) {
    hint.textContent = 'يظهر للزبون في البرنامج: الإعدادات ← تفعيل البرنامج.';
    hint.className = 'hint';
    return;
  }
  if (isValidDeviceCode(v)) {
    const prev = loadLog().find((e) => normalizeDeviceCode(e.device) === normalizeDeviceCode(v));
    hint.textContent = prev ? `✓ رمز صحيح — سبق إصدار مفتاح لهذا الجهاز باسم «${prev.name}» بتاريخ ${prev.date.substring(0, 10)}` : '✓ رمز صحيح';
    hint.className = prev ? 'hint warn' : 'hint ok';
  } else {
    hint.textContent = 'الرمز غير صحيح — تأكد من نسخه كاملاً (16 حرفاً ورقماً).';
    hint.className = 'hint err';
  }
}

function onIssue(e: Event) {
  e.preventDefault();
  const name = $<HTMLInputElement>('name').value.trim();
  const phone = $<HTMLInputElement>('phone').value.trim();
  const notes = $<HTMLInputElement>('notes').value.trim();
  const deviceRaw = $<HTMLInputElement>('device').value;
  if (!name) return alert('اكتب اسم الزبون أو المنشأة.');
  if (!isValidDeviceCode(deviceRaw)) return alert('رمز الجهاز غير صحيح. اطلب من الزبون نسخه مرة أخرى.');
  const device = formatDeviceCode(deviceRaw);
  const key = issueKey(device);

  const log = loadLog();
  log.unshift({ date: new Date().toISOString(), name, phone, device, key, notes });
  saveLog(log);
  renderLog();

  $('result').hidden = false;
  $('resultFor').textContent = `${name} — ${device}`;
  $<HTMLTextAreaElement>('keyOut').value = key;
  const msg = customerMessage(name, key);
  const wa = phone ? `https://wa.me/${whatsappPhone(phone)}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  $<HTMLAnchorElement>('waBtn').href = wa;
  $('copyMsgBtn').onclick = () => copy(msg, $('copyMsgBtn'));
  $('result').scrollIntoView({ behavior: 'smooth' });
}

function download(name: string, content: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function exportCsv() {
  const rows = loadLog().map((e) =>
    [e.date.substring(0, 10), e.name, e.phone, e.device, e.key, e.notes].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')
  );
  download(
    `سجل-تراخيص-سند-${new Date().toISOString().substring(0, 10)}.csv`,
    '﻿' + ['التاريخ,الزبون,الهاتف,رمز الجهاز,المفتاح,ملاحظات', ...rows].join('\n'),
    'text/csv;charset=utf-8'
  );
}

function exportJson() {
  download(`سجل-تراخيص-سند-${new Date().toISOString().substring(0, 10)}.json`, JSON.stringify(loadLog(), null, 2), 'application/json');
}

function importJson(file: File) {
  file.text().then((t) => {
    try {
      const incoming = JSON.parse(t) as LogEntry[];
      if (!Array.isArray(incoming)) throw new Error();
      const log = loadLog();
      const seen = new Set(log.map((e) => e.key));
      const merged = [...log, ...incoming.filter((e) => e && e.key && !seen.has(e.key))].sort((a, b) =>
        b.date.localeCompare(a.date)
      );
      saveLog(merged);
      renderLog();
      alert(`تم استيراد السجل (${merged.length} سجل).`);
    } catch {
      alert('الملف غير صالح.');
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  $('form').addEventListener('submit', onIssue);
  $('device').addEventListener('input', updateDeviceHint);
  $('search').addEventListener('input', renderLog);
  $('copyKeyBtn').addEventListener('click', () => copy($<HTMLTextAreaElement>('keyOut').value, $('copyKeyBtn')));
  $('newBtn').addEventListener('click', () => {
    ($('form') as HTMLFormElement).reset();
    $('result').hidden = true;
    updateDeviceHint();
    $('name').focus();
  });
  $('csvBtn').addEventListener('click', exportCsv);
  $('jsonBtn').addEventListener('click', exportJson);
  $<HTMLInputElement>('importFile').addEventListener('change', (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) importJson(f);
  });
  updateDeviceHint();
  renderLog();
});
