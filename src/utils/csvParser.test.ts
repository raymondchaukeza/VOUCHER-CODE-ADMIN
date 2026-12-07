import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  chunkIntoBooklets,
  filterTickets,
  formatVoucherSerial,
  paginateTickets,
  parseVoucherCsv,
} from './csvParser';

test('parseVoucherCsv parses pfSense Roll 30 CSV with metadata and 1000 tickets', () => {
  const csvPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/vouchers_interza_roll30_d40945bd.csv'
  );
  const raw = fs.readFileSync(csvPath, 'utf8');
  const roll = parseVoucherCsv(raw, {
    filename: 'vouchers_interza_roll30_d40945bd.csv',
    sourceType: 'builtin',
  });

  assert.equal(roll.rollNumber, '30');
  assert.equal(roll.displayPrefix, '030');
  assert.equal(roll.planText, 'R2.00 · 30 MINUTES ACCESS');
  assert.equal(roll.totalTickets, 1000);
  assert.equal(roll.rollBits, 16);
  assert.equal(roll.ticketBits, 10);
  assert.equal(roll.checksumBits, 5);
  assert.equal(roll.tickets[0]?.code, 'Au7JL8LSC4w');
  assert.equal(roll.tickets[0]?.formattedTicketNumber, '0001');
  assert.equal(roll.tickets[999]?.code, 'yZdJtwTDPZC');
  assert.equal(roll.tickets[999]?.formattedTicketNumber, '1000');
});

test('parseVoucherCsv parses pfSense Roll 31 CSV with 1000 tickets', () => {
  const csvPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/vouchers_interza_roll31_c07ce365.csv'
  );
  const raw = fs.readFileSync(csvPath, 'utf8');
  const roll = parseVoucherCsv(raw, {
    filename: 'vouchers_interza_roll31_c07ce365.csv',
    sourceType: 'builtin',
  });

  assert.equal(roll.rollNumber, '31');
  assert.equal(roll.totalTickets, 1000);
  assert.equal(roll.tickets[0]?.code, 'Z6qbp42ufFK');
  assert.equal(roll.tickets[999]?.code, 'sFZTsEwcRfH');
});

test('parseVoucherCsv handles generic headered CSV and throws on empty CSV', () => {
  const generic = parseVoucherCsv('code\nABC-123\nDEF-456\n', {
    filename: 'custom_roll_996.csv',
  });
  assert.equal(generic.rollNumber, '996');
  assert.equal(generic.totalTickets, 2);
  assert.equal(generic.tickets[0]?.code, 'ABC-123');

  assert.throws(
    () => parseVoucherCsv('# only comments\n\n', { filename: 'empty.csv' }),
    /No voucher codes found/
  );
});

test('formatVoucherSerial uses either roll prefix or custom override', () => {
  const sampleTicket = {
    id: 'roll-30-1',
    rollId: 'roll-30',
    rollNumber: '30',
    ticketNumber: 1,
    formattedTicketNumber: '0001',
    code: 'Au7JL8LSC4w',
  };

  assert.equal(
    formatVoucherSerial(sampleTicket, {
      useRollAsPrefix: true,
      prefixOverride: '996',
      rollDisplayPrefix: '030',
    }),
    '030-0001'
  );

  assert.equal(
    formatVoucherSerial(sampleTicket, {
      useRollAsPrefix: false,
      prefixOverride: '996',
      rollDisplayPrefix: '030',
    }),
    '996-0001'
  );
});

test('filterTickets, paginateTickets, and chunkIntoBooklets work deterministically', () => {
  const roll = parseVoucherCsv('"AAA111"\n"BBB222"\n"CCC333"\n"DDD444"\n"EEE555"\n', {
    filename: 'roll5.csv',
  });

  const ranged = filterTickets(roll.tickets, { searchQuery: '', rangeStart: 2, rangeEnd: 4 });
  assert.deepEqual(
    ranged.map((t) => t.code),
    ['BBB222', 'CCC333', 'DDD444']
  );

  const searched = filterTickets(roll.tickets, { searchQuery: 'ccc' });
  assert.deepEqual(
    searched.map((t) => t.code),
    ['CCC333']
  );

  const page1 = paginateTickets(roll.tickets, 1, 2);
  assert.equal(page1.totalPages, 3);
  assert.equal(page1.currentPage, 1);
  assert.deepEqual(
    page1.items.map((t) => t.code),
    ['CCC333', 'DDD444']
  );

  const booklets = chunkIntoBooklets(roll.tickets, 2);
  assert.equal(booklets.length, 3);
  assert.equal(booklets[2]?.length, 1);
});
