import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function loadCleanBeauCore() {
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  const match = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match, 'Expected inline <script> inside index.html');
  const sandbox: { window: Record<string, any> } = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(match[1], sandbox);
  return sandbox.window.CleanBeauCore;
}

test('cart calculations apply uniform 450 DZD shipping regardless of order total', () => {
  const core = loadCleanBeauCore();
  const soap = core.PRODUCTS.find((p: any) => p.id === 'hand-soap-verbena');
  const serum = core.PRODUCTS.find((p: any) => p.id === 'face-serum-vit-c');

  let emptyTotals = core.calculateCartTotals([]);
  assert.equal(emptyTotals.itemCount, 0);
  assert.equal(emptyTotals.shipping, 0);
  assert.equal(emptyTotals.total, 0);

  let cart = core.addCartItem([], soap);
  let totals = core.calculateCartTotals(cart);
  assert.equal(totals.itemCount, 1);
  assert.equal(totals.subtotal, 1450);
  assert.equal(totals.shipping, 450);
  assert.equal(totals.total, 1900);

  cart = core.addCartItem(cart, serum);
  cart = core.setCartItemQty(cart, serum.id, 1); // 1450 + 6800 = 8250 DZD
  totals = core.calculateCartTotals(cart);
  assert.equal(totals.itemCount, 3);
  assert.equal(totals.subtotal, 8250);
  assert.equal(totals.shipping, 450);
  assert.equal(totals.total, 8700);
});

test('WhatsApp checkout URL targets +213542500170 with itemized DZD and COD text', () => {
  const core = loadCleanBeauCore();
  const mist = core.PRODUCTS.find((p: any) => p.id === 'sanitizer-aloe-mist');
  const cart = core.addCartItem([], mist);
  const url = core.buildWhatsAppOrderUrl(cart);

  assert.ok(url.startsWith('https://wa.me/213542500170?text='));
  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.match(decoded, /Clean & Beautiful/);
  assert.match(decoded, /1× بخاخ معقم اليدين المرطب بالألوفيرا/);
  assert.match(decoded, /الإجمالي: 1,300 دج/);
  assert.match(decoded, /عند التوصيل/);
});

test('contact form validation catches empty/invalid fields and accepts valid Algerian inputs', () => {
  const core = loadCleanBeauCore();

  const invalid = core.validateContactPayload({
    name: 'أ',
    phone: '123',
    wilaya: '',
    message: 'مرحبا'
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.wilaya);
  assert.ok(invalid.errors.message);

  const valid = core.validateContactPayload({
    name: 'سارة منصوري',
    phone: '0542 50 01 70',
    wilaya: '16 - الجزائر العاصمة',
    message: 'أريد طلب عبوتين من غسول اليدين النباتي.'
  });
  assert.equal(valid.valid, true);
  assert.equal(Object.keys(valid.errors).length, 0);
});
