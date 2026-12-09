import { test } from 'node:test';
import assert from 'node:assert';
import { amountToArabicWords, numberToArabicWords, defaultCurrencyWords } from './tafqit';

test('numberToArabicWords basic numbers', () => {
  assert.strictEqual(numberToArabicWords(0), 'صفر');
  assert.strictEqual(numberToArabicWords(7), 'سبعة');
  assert.strictEqual(numberToArabicWords(11), 'أحد عشر');
  assert.strictEqual(numberToArabicWords(25), 'خمسة وعشرون');
  assert.strictEqual(numberToArabicWords(100), 'مائة');
  assert.strictEqual(numberToArabicWords(250), 'مائتان وخمسون');
  assert.strictEqual(numberToArabicWords(999), 'تسعمائة وتسعة وتسعون');
});

test('numberToArabicWords thousands and millions', () => {
  assert.strictEqual(numberToArabicWords(1000), 'ألف');
  assert.strictEqual(numberToArabicWords(1500), 'ألف وخمسمائة');
  assert.strictEqual(numberToArabicWords(2000), 'ألفان');
  assert.strictEqual(numberToArabicWords(3000), 'ثلاثة آلاف');
  assert.strictEqual(numberToArabicWords(4800), 'أربعة آلاف وثمانمائة');
  assert.strictEqual(numberToArabicWords(11000), 'أحد عشر ألف');
  assert.strictEqual(numberToArabicWords(103000), 'مائة وثلاثة آلاف');
  assert.strictEqual(numberToArabicWords(250000), 'مائتان وخمسون ألف');
  assert.strictEqual(numberToArabicWords(1_000_000), 'مليون');
  assert.strictEqual(numberToArabicWords(2_500_000), 'مليونان وخمسمائة ألف');
  assert.strictEqual(numberToArabicWords(5_000_000), 'خمسة ملايين');
});

test('amountToArabicWords with Libyan dinar fractions', () => {
  const lyd = defaultCurrencyWords('د.ل');
  assert.strictEqual(amountToArabicWords(1500, lyd), 'فقط ألف وخمسمائة دينار ليبي لا غير');
  assert.strictEqual(amountToArabicWords(1500.5, lyd), 'فقط ألف وخمسمائة دينار ليبي وخمسمائة درهم لا غير');
  assert.strictEqual(amountToArabicWords(0.25, lyd), 'فقط صفر دينار ليبي ومائتان وخمسون درهم لا غير');
});

test('amountToArabicWords rounds fractions safely', () => {
  const usd = defaultCurrencyWords('USD');
  assert.strictEqual(amountToArabicWords(10.999, usd), 'فقط أحد عشر دولار أمريكي لا غير');
  assert.strictEqual(amountToArabicWords(10.05, usd), 'فقط عشرة دولار أمريكي وخمسة سنت لا غير');
});
