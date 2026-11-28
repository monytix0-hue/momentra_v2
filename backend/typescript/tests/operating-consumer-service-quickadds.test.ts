import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  consumerServiceQuickAddHub,
  type OperatingEventRow,
} from '../src/modules/business/operating-catalog';
import {
  CONSUMER_UTILITIES,
  consumerDocumentKindCheck,
  isHeldAppointmentSlot,
  parseOperatingContract,
  retailFieldErrors,
  stockPositions,
  validateRetailWrite,
  type RetailEvent,
  type RetailWrite,
} from '../src/modules/business/operating-retail-contract';
import {
  CONSUMER_CORE_WIDGET_IDS,
  CONSUMER_WIDGET_TITLES,
  consumerWidgetTitle,
  RETAIL_WIDGET_TITLES,
  retailWidgetTitle,
  RESTAURANT_WIDGET_TITLES,
} from '../src/modules/business/operating-widget-catalog';
import {
  manufacturingWidgetsForProjection,
  projectWidgetsFromProjection,
} from '../src/modules/business/operating-widget-service';
import { isEffectiveForAnalytics } from '../src/modules/business/operating-widget-engine';
import {
  composeConsumerServiceStoryPages,
  CONSUMER_STORY_MODE,
  CONSUMER_STORY_SHARE_TEXT,
  CONSUMER_STORY_TITLES,
  CONSUMER_STORY_WATERMARK_PREFIX,
  isConsumerServiceStorySubtype,
} from '../src/modules/story/consumer-story-v3';
import { composeRestaurantFoodStoryPages } from '../src/modules/story/restaurant-story-v3';
import { composeRetailStoreStoryPages, RETAIL_STORY_WATERMARK_PREFIX } from '../src/modules/story/retail-story-v3';
import {
  composeTradingStoryPages,
  CONSUMER_SERVICE_STORY_PERIODS,
  storyWatermarkPrefix,
} from '../src/modules/story/trading-story-v3';
import { composeMarketingOwnStoryPages } from '../src/modules/story/marketing-story-v3';
import {
  composeMadeToOrderStoryPages,
  composeStandardProductionStoryPages,
} from '../src/modules/story/manufacturing-story-v3';
import { parseOperatingDocumentKind, recordOperatingEventSchema } from '../src/modules/business/operating-service';
import { computeTradingFacts } from '../src/modules/business/trading-facts';
import { storySalesLabel } from '../src/modules/story/profiles';

const when = '2026-10-10T10:00:00.000Z';

function event(id: string, eventType: string, fields: Partial<OperatingEventRow> = {}): OperatingEventRow {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    note: fields.note ?? null,
    amount: fields.amount ?? null,
    currencyCode: fields.currencyCode ?? 'INR',
    counterpartyName: fields.counterpartyName ?? null,
    channelName: fields.channelName ?? 'Walk-in',
    paymentRelevance: fields.paymentRelevance ?? 'NONE',
    paymentStatus: fields.paymentStatus ?? 'NONE',
    approvalStatus: fields.approvalStatus ?? 'NONE',
    submittedByUserId: fields.submittedByUserId ?? 'u',
    decidedByUserId: fields.decidedByUserId ?? null,
    occurredAt: fields.occurredAt ?? when,
    parentEventId: fields.parentEventId ?? null,
    quantity: fields.quantity ?? null,
    unit: fields.unit ?? null,
    lines: fields.lines,
    dueAt: fields.dueAt ?? null,
    master: fields.master ?? null,
    contract: fields.contract ?? null,
    ledgerStatus: fields.ledgerStatus ?? null,
    idempotencyKey: fields.idempotencyKey ?? null,
  };
}

function asRetail(rows: OperatingEventRow[]): RetailEvent[] {
  return rows.map((row) => ({
    operatingEventId: row.operatingEventId,
    eventType: row.eventType,
    title: row.title,
    amount: row.amount,
    paymentStatus: row.paymentStatus,
    approvalStatus: row.approvalStatus,
    occurredAt: row.occurredAt,
    parentEventId: row.parentEventId ?? null,
    quantity: row.quantity ?? null,
    unit: row.unit ?? null,
    counterpartyName: row.counterpartyName ?? null,
    channelName: row.channelName ?? null,
    dueAt: row.dueAt ?? null,
    lines: row.lines ?? [],
    contract: row.contract ?? null,
    note: row.note,
    master: row.master ?? null,
  }));
}

function write(partial: Partial<RetailWrite> & Pick<RetailWrite, 'eventType' | 'title'>): RetailWrite {
  return { amount: null, ...partial };
}

function ok(input: RetailWrite, existing: RetailEvent[] = []) {
  const checked = validateRetailWrite(input, existing);
  assert.equal(checked.ok, true, !checked.ok ? checked.message : '');
  if (!checked.ok) throw new Error('unreachable');
  return checked;
}

function fail(input: RetailWrite, existing: RetailEvent[] = []) {
  const checked = validateRetailWrite(input, existing);
  assert.equal(checked.ok, false);
  if (checked.ok) throw new Error('unreachable');
  return checked;
}

describe('Consumer Services utilities, JSON contract, and appointment vs financial independence', () => {
  it('maps HOLD to APPOINTMENT and TRANSFER to UPDATE, and keeps reprint as a GET of a posted SERVICE invoice', () => {
    assert.equal(CONSUMER_UTILITIES.HOLD.eventType, 'APPOINTMENT');
    assert.equal(CONSUMER_UTILITIES.TRANSFER.eventType, 'UPDATE');
    assert.equal((CONSUMER_UTILITIES as { REPRINT?: unknown }).REPRINT, undefined);
    const hub = consumerServiceQuickAddHub();
    const utilities = hub.groups.find((group) => group.id === 'UTILITIES')?.tiles ?? [];
    assert.deepEqual(utilities.map((tile) => tile.code), ['HOLD', 'TRANSFER', 'REPRINT']);
    const hold = utilities.find((tile) => tile.code === 'HOLD');
    const transfer = utilities.find((tile) => tile.code === 'TRANSFER');
    const reprint = utilities.find((tile) => tile.code === 'REPRINT');
    assert.equal(hold?.chromeOnly, false);
    assert.equal(hold?.kind, 'WRITE');
    assert.equal(hold?.mapsTo, 'APPOINTMENT');
    assert.equal(transfer?.chromeOnly, false);
    assert.equal(transfer?.kind, 'WRITE');
    assert.equal(transfer?.mapsTo, 'UPDATE');
    assert.equal(reprint?.chromeOnly, false);
    assert.equal(reprint?.kind, 'NAV');
    assert.equal(reprint?.mapsTo, 'INVOICE');
  });

  it('persists optional room, staff master, and location JSON fields without a migration', () => {
    const contract = parseOperatingContract({
      roomName: 'Chair 2',
      roomMasterId: 'room-2',
      staffName: 'Nisha',
      staffMasterId: 'staff-1',
      locationName: 'Indiranagar',
      appointmentAction: 'CONFIRM',
    });
    assert.equal(contract?.roomName, 'Chair 2');
    assert.equal(contract?.roomMasterId, 'room-2');
    assert.equal(contract?.staffName, 'Nisha');
    assert.equal(contract?.staffMasterId, 'staff-1');
    assert.equal(contract?.locationName, 'Indiranagar');
    assert.equal(contract?.appointmentAction, 'CONFIRM');
    const parsed = recordOperatingEventSchema.safeParse({
      eventType: 'APPOINTMENT',
      title: 'Hold slot',
      contract: {
        roomName: 'Chair 2',
        roomMasterId: 'room-2',
        staffMasterId: 'staff-1',
        locationName: 'Indiranagar',
        appointmentAction: 'RELEASE',
        holdStatus: 'HELD',
      },
    });
    assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues));
  });

  it('requires a named client for a booking, posts no amount or GST, and rejects an anonymous booking', () => {
    const anonymous = fail(
      write({
        eventType: 'APPOINTMENT',
        title: 'Haircut',
        occurredAt: '2026-10-20T10:30:00.000Z',
        amount: '500',
      })
    );
    assert.match(anonymous.message, /named client/i);
    assert.deepEqual(retailFieldErrors(anonymous.message), { counterpartyName: anonymous.message });

    const booked = ok(
      write({
        eventType: 'APPOINTMENT',
        title: 'Haircut',
        occurredAt: '2026-10-20T10:30:00.000Z',
        amount: '500',
        counterpartyName: 'Maya',
        contract: { staffName: 'Nisha', estimatedAmount: '500' },
      })
    );
    assert.equal(booked.amount, null);
    assert.equal(booked.paymentStatus, 'NONE');
    assert.equal(booked.settleChild, null);
    assert.equal(booked.contract.appointmentStatus, 'BOOKED');
    assert.equal(booked.contract.estimatedAmount, '500');
    assert.equal(booked.contract.gst ?? null, null);
  });

  it('lets start, complete, no-show, and cancel change status without posting revenue', () => {
    const booking = event('book', 'APPOINTMENT', {
      title: 'Facial',
      counterpartyName: 'Maya',
      contract: { appointmentStatus: 'BOOKED', staffName: 'Nisha' },
    });
    for (const [action, status] of [
      ['START', 'IN_PROGRESS'],
      ['COMPLETE', 'COMPLETED'],
      ['NO_SHOW', 'NO_SHOW'],
      ['CANCEL', 'CANCELLED'],
    ] as const) {
      const prior = action === 'COMPLETE' || action === 'START' ? 'BOOKED' : 'BOOKED';
      const current = event('book', 'APPOINTMENT', {
        title: 'Facial',
        counterpartyName: 'Maya',
        contract: { appointmentStatus: prior, staffName: 'Nisha' },
      });
      const revised = ok(
        write({
          eventType: 'APPOINTMENT',
          title: 'Facial',
          revisingId: 'book',
          occurredAt: '2026-10-20T12:00:00.000Z',
          contract: { appointmentAction: action },
        }),
        asRetail([current])
      );
      assert.equal(revised.amount, null);
      assert.equal(revised.paymentStatus, 'NONE');
      assert.equal(revised.contract.appointmentStatus, status);
      assert.equal(revised.contract.gst ?? null, null);
      void booking;
    }
  });

  it('finalizes an itemized or quick SERVICE charge, allows a fully received walk-in, and requires a named client for credit', () => {
    const itemized = ok(
      write({
        eventType: 'SERVICE',
        title: 'Color',
        channelName: 'Walk-in',
        counterpartyName: 'Maya',
        lines: [{ itemName: 'Root color', quantity: '1', unit: 'job', unitPrice: '1200' }],
        contract: { entryMode: 'ITEMIZED', paymentState: 'PAY_LATER' },
      })
    );
    assert.equal(itemized.amount, '1200.0000');
    assert.equal(itemized.paymentStatus, 'PENDING');

    const quick = ok(
      write({
        eventType: 'SERVICE',
        title: 'Trim',
        channelName: 'Walk-in',
        amount: '400',
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
      })
    );
    assert.equal(quick.amount, '400.0000');
    assert.equal(quick.paymentStatus, 'COLLECTED');

    const creditWalkIn = fail(
      write({
        eventType: 'SERVICE',
        title: 'Spa',
        channelName: 'Walk-in',
        amount: '800',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      })
    );
    assert.match(creditWalkIn.message, /named customer is required/i);
  });

  it('accepts a COLLECTION deposit against a booking (not revenue) and allocates it on Finalize Charge via advanceApplied', () => {
    const booking = event('book', 'APPOINTMENT', {
      title: 'Bridal package',
      counterpartyName: 'Asha',
      contract: { appointmentStatus: 'BOOKED', estimatedAmount: '5000' },
    });
    const deposit = ok(
      write({
        eventType: 'COLLECTION',
        title: 'Booking deposit',
        amount: '1500',
        parentEventId: 'book',
      }),
      asRetail([booking])
    );
    assert.equal(deposit.amount, '1500.0000');
    assert.equal(deposit.paymentStatus, 'COLLECTED');
    assert.equal(deposit.parentEventId, 'book');
    assert.equal(deposit.contract.gst ?? null, null);

    const held = event('hold', 'APPOINTMENT', {
      title: 'Held slot',
      contract: { holdStatus: 'HELD' },
    });
    const heldDeposit = fail(
      write({
        eventType: 'COLLECTION',
        title: 'Deposit',
        amount: '200',
        parentEventId: 'hold',
      }),
      asRetail([held])
    );
    assert.match(heldDeposit.message, /held slot cannot take a deposit/i);

    const charged = ok(
      write({
        eventType: 'SERVICE',
        title: 'Bridal package',
        channelName: 'Walk-in',
        counterpartyName: 'Asha',
        parentEventId: 'book',
        amount: '5000',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      }),
      asRetail([
        booking,
        event('dep', 'COLLECTION', {
          title: 'Booking deposit',
          amount: '1500',
          paymentStatus: 'COLLECTED',
          parentEventId: 'book',
        }),
      ])
    );
    assert.equal(charged.amount, '5000.0000');
    assert.equal(charged.contract.advanceApplied, true);
    assert.equal(charged.contract.receivedAmount, '1500.0000');
    assert.equal(charged.paymentStatus, 'PENDING');
    assert.equal(charged.settleChild, null);
  });

  it('never infers consumable stock from a SERVICE charge', () => {
    const charged = ok(
      write({
        eventType: 'SERVICE',
        title: 'Color',
        channelName: 'Walk-in',
        counterpartyName: 'Maya',
        lines: [{ itemName: 'Color tube', quantity: '1', unit: 'pc', unitPrice: '800', tracked: true }],
        contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
      })
    );
    const positions = stockPositions([
      {
        operatingEventId: 'svc',
        eventType: 'SERVICE',
        title: 'Color',
        amount: charged.amount,
        paymentStatus: charged.paymentStatus,
        approvalStatus: 'NONE',
        occurredAt: when,
        parentEventId: null,
        quantity: charged.quantity,
        counterpartyName: 'Maya',
        channelName: 'Walk-in',
        lines: [{ itemName: 'Color tube', quantity: '1', unit: 'pc', unitPrice: '800', tracked: true }],
        contract: charged.contract,
      },
    ]);
    assert.equal(positions.length, 0);
  });
});

describe('Consumer appointment hold, staff/room transfer, and invoice reprint', () => {
  it('creates a non-posting held slot, confirms it into a booking, and releases it without revenue', () => {
    const held = ok(
      write({
        eventType: 'APPOINTMENT',
        title: 'Chair 2 afternoon',
        occurredAt: '2026-10-20T14:00:00.000Z',
        contract: { holdStatus: 'HELD', roomName: 'Chair 2', endsAt: '2026-10-20T15:00:00.000Z' },
      })
    );
    assert.equal(held.amount, null);
    assert.equal(held.paymentStatus, 'NONE');
    assert.equal(held.contract.holdStatus, 'HELD');
    assert.equal(held.contract.appointmentStatus, null);
    assert.equal(isHeldAppointmentSlot({ eventType: 'APPOINTMENT', contract: held.contract }), true);
    assert.equal(isEffectiveForAnalytics(event('hold', 'APPOINTMENT', { contract: held.contract })), false);

    const heldRow = event('hold', 'APPOINTMENT', {
      title: 'Chair 2 afternoon',
      occurredAt: '2026-10-20T14:00:00.000Z',
      contract: held.contract,
    });
    const confirmed = ok(
      write({
        eventType: 'APPOINTMENT',
        title: 'Chair 2 afternoon',
        revisingId: 'hold',
        occurredAt: '2026-10-20T14:00:00.000Z',
        counterpartyName: 'Maya',
        contract: { appointmentAction: 'CONFIRM' },
      }),
      asRetail([heldRow])
    );
    assert.equal(confirmed.contract.appointmentStatus, 'BOOKED');
    assert.equal(confirmed.contract.holdStatus, 'RELEASED');
    assert.equal(confirmed.amount, null);
    assert.equal(isHeldAppointmentSlot({ eventType: 'APPOINTMENT', contract: confirmed.contract }), false);

    const released = ok(
      write({
        eventType: 'APPOINTMENT',
        title: 'Chair 2 afternoon',
        revisingId: 'hold',
        contract: { appointmentAction: 'RELEASE' },
      }),
      asRetail([heldRow])
    );
    assert.equal(released.contract.appointmentStatus, 'CANCELLED');
    assert.equal(released.contract.holdStatus, 'RELEASED');
    assert.equal(released.amount, null);
  });

  it('reassigns staff or room on an open booking, blocks CS06 overlap with fieldErrors, and never posts stock or revenue', () => {
    const open = event('book', 'APPOINTMENT', {
      title: 'Haircut',
      occurredAt: '2026-10-20T10:00:00.000Z',
      counterpartyName: 'Maya',
      contract: {
        appointmentStatus: 'BOOKED',
        staffName: 'Nisha',
        staffMasterId: 'staff-nisha',
        roomName: 'Chair 1',
        endsAt: '2026-10-20T11:00:00.000Z',
      },
    });
    const moved = ok(
      write({
        eventType: 'UPDATE',
        title: 'Reassign',
        parentEventId: 'book',
        contract: { updateType: 'STAFF_ROOM', staffName: 'Ravi', staffMasterId: 'staff-ravi', roomName: 'Chair 3', roomMasterId: 'room-3' },
      }),
      asRetail([open])
    );
    assert.equal(moved.amount, null);
    assert.equal(moved.paymentStatus, 'NONE');
    assert.equal(moved.parentEventId, 'book');
    assert.equal(moved.contract.staffName, 'Ravi');
    assert.equal(moved.contract.staffMasterId, 'staff-ravi');
    assert.equal(moved.contract.roomName, 'Chair 3');
    assert.equal(moved.contract.roomMasterId, 'room-3');
    assert.equal(moved.contract.updateType, 'STAFF_ROOM');
    assert.equal(moved.contract.stockAction ?? null, null);

    const other = event('other', 'APPOINTMENT', {
      title: 'Color',
      occurredAt: '2026-10-20T10:30:00.000Z',
      counterpartyName: 'Asha',
      contract: {
        appointmentStatus: 'BOOKED',
        staffName: 'Ravi',
        staffMasterId: 'staff-ravi',
        endsAt: '2026-10-20T11:30:00.000Z',
      },
    });
    const overlap = fail(
      write({
        eventType: 'UPDATE',
        title: 'Reassign',
        parentEventId: 'book',
        contract: { updateType: 'STAFF_ROOM', staffName: 'Ravi', staffMasterId: 'staff-ravi' },
      }),
      asRetail([open, other])
    );
    assert.match(overlap.message, /overlapping appointment/i);
    assert.deepEqual(retailFieldErrors(overlap.message), {
      staffName: overlap.message,
      staffMasterId: overlap.message,
    });

    const closed = event('done', 'APPOINTMENT', {
      title: 'Done',
      contract: { appointmentStatus: 'COMPLETED', staffName: 'Nisha' },
    });
    const closedMove = fail(
      write({
        eventType: 'UPDATE',
        title: 'Reassign',
        parentEventId: 'done',
        contract: { updateType: 'STAFF_ROOM', staffName: 'Ravi' },
      }),
      asRetail([closed])
    );
    assert.match(closedMove.message, /only an open booking/i);
  });

  it('reprints a posted SERVICE invoice with the same number and rejects bookings or holds', () => {
    assert.equal(parseOperatingDocumentKind('INVOICE'), 'INVOICE');
    const posted = consumerDocumentKindCheck('SERVICE', 'INVOICE', { entryMode: 'QUICK', paymentState: 'RECEIVED' });
    assert.equal(posted.ok, true);
    const booking = consumerDocumentKindCheck('APPOINTMENT', 'INVOICE', { appointmentStatus: 'BOOKED' });
    assert.equal(booking.ok, false);
    const wrongKind = consumerDocumentKindCheck('SERVICE', 'KOT', { entryMode: 'QUICK' });
    assert.equal(wrongKind.ok, false);
  });
});

describe('Consumer 18 widget sources and GST toggle', () => {
  function consumerProjection(gstTracking: 'YES' | 'NO') {
    return {
      momentId: 'm',
      familyCode: 'RETAIL_CONSUMER' as const,
      subtype: 'CONSUMER_SERVICE',
      currency: 'INR',
      role: 'OWNER_ADMIN' as const,
      financeVisible: true,
      gstTracking,
      gstRegistration: gstTracking === 'YES' ? 'REGULAR' : null,
      gstState: gstTracking === 'YES' ? 'Karnataka' : null,
      gstPosition: gstTracking === 'YES' ? { outputGst: '18.00', inputGst: '0.00', difference: '18.00' } : null,
      budget: { configured: true, amount: '100000', spent: '0' },
      target: { configured: true, value: '100000', progress: '1200', metric: 'REVENUE' },
      finance: { sales: '1200', received: '1200', outstanding: '0', payable: '0' },
      paymentReadiness: [],
      attention: [],
      activity: [],
      participants: [],
      life: { channels: [] },
    };
  }

  it('exposes BrightCare titles for all 18 core widgets, includes and hides P06, and never fabricates sources', () => {
    const gstOn = manufacturingWidgetsForProjection('RETAIL_CONSUMER', 'CONSUMER_SERVICE', 'YES');
    const ids = gstOn.map((w) => w.widgetId);
    for (const id of CONSUMER_CORE_WIDGET_IDS) {
      assert.ok(ids.includes(id), `missing ${id}`);
    }
    assert.equal(consumerWidgetTitle('M01', 'CONSUMER_SERVICE'), 'My Services Business');
    assert.equal(consumerWidgetTitle('M02', 'CONSUMER_SERVICE'), 'People');
    assert.equal(consumerWidgetTitle('M03', 'CONSUMER_SERVICE'), 'Business Network');
    assert.equal(consumerWidgetTitle('M04', 'CONSUMER_SERVICE'), 'Open Commitments');
    assert.equal(consumerWidgetTitle('L01', 'CONSUMER_SERVICE'), 'Current Studio');
    assert.equal(consumerWidgetTitle('L02', 'CONSUMER_SERVICE'), 'Bookings & Charges');
    assert.equal(consumerWidgetTitle('L03', 'CONSUMER_SERVICE'), 'Money Moving');
    assert.equal(consumerWidgetTitle('L04', 'CONSUMER_SERVICE'), 'Operations');
    assert.equal(consumerWidgetTitle('P06', 'CONSUMER_SERVICE'), 'GST Position');
    assert.equal(consumerWidgetTitle('ME01', 'CONSUMER_SERVICE'), 'Monthly Memory');
    assert.equal(consumerWidgetTitle('ME02', 'CONSUMER_SERVICE'), 'Money Memory');
    assert.equal(consumerWidgetTitle('ME03', 'CONSUMER_SERVICE'), 'People & Activity');
    assert.equal(consumerWidgetTitle('ME04', 'CONSUMER_SERVICE'), 'Patterns & Decisions');
    for (const id of CONSUMER_CORE_WIDGET_IDS) {
      assert.equal(gstOn.find((w) => w.widgetId === id)?.title, CONSUMER_WIDGET_TITLES[id]);
    }
    assert.equal(retailWidgetTitle('M01', 'RETAIL_STORE'), RETAIL_WIDGET_TITLES.M01);
    assert.notEqual(CONSUMER_WIDGET_TITLES.M01, RETAIL_WIDGET_TITLES.M01);
    assert.notEqual(CONSUMER_WIDGET_TITLES.L01, RESTAURANT_WIDGET_TITLES.L01);
    assert.equal(gstOn.some((w) => w.title.includes('My Retail Business') || w.title.includes('My Restaurant')), false);

    const hidden = manufacturingWidgetsForProjection('RETAIL_CONSUMER', 'CONSUMER_SERVICE', 'NO');
    assert.equal(hidden.some((w) => w.widgetId === 'P06'), false);
    assert.equal(hidden.length, gstOn.length - 1);

    const charge = event('svc', 'SERVICE', { title: 'Color', amount: '1200', paymentStatus: 'COLLECTED' });
    const held = event('hold', 'APPOINTMENT', {
      title: 'Held chair',
      amount: null,
      contract: { holdStatus: 'HELD', roomName: 'Chair 2' },
    });
    assert.equal(isEffectiveForAnalytics(charge), true);
    assert.equal(isEffectiveForAnalytics(held), false);
    const bundle = projectWidgetsFromProjection({
      projection: consumerProjection('YES') as never,
      events: [charge, held],
    });
    const p02 = bundle.widgets.find((w) => w.widgetId === 'P02');
    assert.ok(p02);
    assert.ok(p02!.sourceEventIds.includes('svc'));
    assert.equal(p02!.sourceEventIds.includes('hold'), false);
    const empty = projectWidgetsFromProjection({
      projection: consumerProjection('YES') as never,
      events: [],
    });
    const finance = empty.widgets.find((w) => w.widgetId === 'P02');
    assert.equal(finance?.sourceEventIds.length, 0);
    assert.equal(bundle.consumerContract?.count, 18);
    const gstOff = projectWidgetsFromProjection({
      projection: consumerProjection('NO') as never,
      events: [charge],
    });
    assert.equal(gstOff.consumerContract?.count, 17);
    assert.equal(gstOff.widgets.some((w) => w.widgetId === 'P06'), false);
  });
});

describe('Consumer Story P1–P8 (mode consumer, real facts only)', () => {
  it('keeps mode consumer, watermark svc-v3, Net sales hero, P3 RING, bookings not revenue, and P4/P7 wording', () => {
    assert.equal(isConsumerServiceStorySubtype('CONSUMER_SERVICE'), true);
    assert.equal(isConsumerServiceStorySubtype('RETAIL_STORE'), false);
    assert.equal(storyWatermarkPrefix(CONSUMER_STORY_MODE), 'svc-v3');
    assert.equal(storyWatermarkPrefix('consumer'), CONSUMER_STORY_WATERMARK_PREFIX);
    assert.deepEqual(CONSUMER_SERVICE_STORY_PERIODS, ['THIS_WEEK', 'THIS_MONTH', 'LAST_MONTH', 'QUARTER', 'YEAR', 'CUSTOM']);
    assert.equal(CONSUMER_SERVICE_STORY_PERIODS.includes('SINCE_BEGINNING' as never), false);

    const billed = event('svc-1', 'SERVICE', {
      title: 'Color',
      amount: '1000',
      paymentStatus: 'PENDING',
      counterpartyName: 'Maya',
      contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
    });
    const collected = event('col-1', 'COLLECTION', {
      title: 'Part collection',
      amount: '200',
      paymentStatus: 'COLLECTED',
      parentEventId: 'svc-1',
    });
    const overdue = event('svc-2', 'SERVICE', {
      title: 'Spa',
      amount: '500',
      paymentStatus: 'PENDING',
      dueAt: '2026-10-01',
      counterpartyName: 'Asha',
      contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
    });
    const booking = event('book-1', 'APPOINTMENT', {
      title: 'Haircut',
      amount: null,
      counterpartyName: 'Maya',
      contract: { appointmentStatus: 'BOOKED', estimatedAmount: '400' },
    });
    const unbilled = event('book-2', 'APPOINTMENT', {
      title: 'Keratin',
      amount: null,
      counterpartyName: 'Riya',
      contract: { appointmentStatus: 'COMPLETED', estimatedAmount: '800' },
    });
    const rescheduled = event('book-3', 'APPOINTMENT', {
      title: 'Facial',
      amount: null,
      counterpartyName: 'Leela',
      contract: { appointmentStatus: 'BOOKED', priorTimes: ['2026-10-05'], estimatedAmount: '600' },
    });
    const held = event('hold-1', 'APPOINTMENT', {
      title: 'Held chair',
      amount: null,
      contract: { holdStatus: 'HELD', estimatedAmount: '9999' },
    });
    const pages = composeConsumerServiceStoryPages({
      events: [billed, collected, overdue, booking, unbilled, rescheduled, held],
      businessName: 'BrightCare',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
      monthlyTarget: 3000,
    });
    assert.deepEqual(pages.map((p) => p.pageId), ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']);
    assert.equal(pages[0]!.hero.label, CONSUMER_STORY_SHARE_TEXT);
    assert.equal(pages[0]!.hero.label, 'Net sales');
    assert.equal(pages[0]!.hero.value, 1500);
    assert.ok(pages[0]!.narrative.some((line) => line === 'Bookings are commitments, completion alone is not billed.'));
    assert.equal(pages[2]!.chart?.kind, 'RING');
    assert.equal(pages[2]!.chart?.value, 50);
    assert.ok(pages[3]!.narrative.some((line) => line === 'Collections − payments. Not profit, not bank balance.'));
    const p7 = pages[6]!;
    assert.ok(p7.cards.some((card) => card.label === 'Completed work not billed' && String(card.value).includes('1 job')));
    assert.ok(p7.cards.some((card) => card.label === 'Rescheduled bookings' && String(card.value).includes('rescheduled')));
    assert.ok(p7.cards.some((card) => card.label === 'Overdue' && card.value.includes('500')));
    assert.ok(p7.cards.some((card) => card.label === 'Open, no due date' && card.value.includes('800')));
    assert.ok(p7.narrative.some((line) => /completion alone is not revenue/i.test(line)));
    assert.notEqual(pages[0]!.hero.value, 9999);
    assert.equal(pages[0]!.title, CONSUMER_STORY_TITLES.P1);

    const noTarget = composeConsumerServiceStoryPages({
      events: [billed],
      businessName: 'BrightCare',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
      monthlyTarget: null,
    });
    assert.equal(noTarget[2]!.chart?.kind, 'RING');
    assert.equal(noTarget[2]!.chart?.value, null);
  });

  it('does not treat bookings, completions, or holds as net sales, and leaves other vertical stories untouched', () => {
    const commitmentsOnly = composeConsumerServiceStoryPages({
      events: [
        event('book-open', 'APPOINTMENT', {
          title: 'Open booking',
          amount: null,
          contract: { appointmentStatus: 'BOOKED', estimatedAmount: '4000' },
        }),
        event('done', 'APPOINTMENT', {
          title: 'Completed unpaid',
          amount: null,
          contract: { appointmentStatus: 'COMPLETED', estimatedAmount: '2000' },
        }),
        event('hold', 'APPOINTMENT', {
          title: 'Held',
          contract: { holdStatus: 'HELD', estimatedAmount: '9000' },
        }),
      ],
      businessName: 'BrightCare',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(commitmentsOnly[0]!.hero.value, null);

    const retail = composeRetailStoreStoryPages({
      events: [],
      businessName: 'Harbor Mart',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    const restaurant = composeRestaurantFoodStoryPages({
      events: [],
      businessName: 'Spice Route',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    const trading = composeTradingStoryPages({
      bundle: computeTradingFacts({
        events: [],
        currency: 'INR',
        asOf: new Date('2026-10-31T23:59:59.999Z'),
        mode: 'trading',
        financeVisible: true,
      }),
      businessName: 'Wholesale',
      periodLabel: 'October 2026',
      mode: 'trading',
      includeGst: false,
      events: [],
      salesLabel: storySalesLabel('TRADING_WHOLESALE'),
    });
    const distribution = composeTradingStoryPages({
      bundle: computeTradingFacts({
        events: [],
        currency: 'INR',
        asOf: new Date('2026-10-31T23:59:59.999Z'),
        mode: 'distribution',
        financeVisible: true,
      }),
      businessName: 'Dealership',
      periodLabel: 'October 2026',
      mode: 'distribution',
      includeGst: false,
      events: [],
      salesLabel: storySalesLabel('DISTRIBUTION_DEALERSHIP'),
    });
    const own = composeMarketingOwnStoryPages({
      events: [],
      businessName: 'Own Campaign',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    const standard = composeStandardProductionStoryPages({
      events: [],
      businessName: 'Plant',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    const mto = composeMadeToOrderStoryPages({
      events: [],
      businessName: 'Job shop',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(storyWatermarkPrefix('trading'), 'trd-v3');
    assert.equal(storyWatermarkPrefix('distribution'), 'trd-v3');
    assert.equal(storyWatermarkPrefix('marketing_own'), 'mko-v3');
    assert.equal(storyWatermarkPrefix('manufacturing_standard'), 'mfgs-v3');
    assert.equal(storyWatermarkPrefix('manufacturing_mto'), 'mto-v3');
    assert.equal(storyWatermarkPrefix('retail'), RETAIL_STORY_WATERMARK_PREFIX);
    assert.equal(storyWatermarkPrefix('restaurant'), 'rst-v3');
    assert.notEqual(storyWatermarkPrefix('consumer'), storyWatermarkPrefix('retail'));
    assert.notEqual(storyWatermarkPrefix('consumer'), storyWatermarkPrefix('restaurant'));
    assert.ok(trading[3]!.narrative.every((line) => !/Bookings are commitments, completion alone is not billed/i.test(line)));
    assert.ok(restaurant[0]!.narrative.every((line) => !/Bookings are commitments, completion alone is not billed/i.test(line)));
    assert.ok(retail);
    assert.ok(own[3]!.narrative.every((line) => !/Bookings are commitments, completion alone is not billed/i.test(line)));
    assert.notEqual(standard[2]!.title, undefined);
    assert.notEqual(mto[2]!.title, undefined);
    assert.ok(distribution);
    assert.equal(CONSUMER_STORY_MODE, 'consumer');
  });
});
