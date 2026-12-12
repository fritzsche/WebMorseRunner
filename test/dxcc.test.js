import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
    normalizeZone,
    zoneToContinent,
    normalizeCallForDxcc,
    resolveCallsign,
    resolveOperator,
    calcCqwwPoints,
    CqwwScorer,
} from '../dxcc.js'
import { Station, _setContestRef } from '../station.js'
import { DxStation } from '../dxstation.js'
import { Tst } from '../contest.js'

// ── normalizeZone ─────────────────────────────────────────────────────────────

test('normalizeZone: accepts 1-digit and 2-digit zones 1..40', () => {
    assert.strictEqual(normalizeZone('1'), '01')
    assert.strictEqual(normalizeZone('5'), '05')
    assert.strictEqual(normalizeZone('05'), '05')
    assert.strictEqual(normalizeZone(5), '05')
    assert.strictEqual(normalizeZone('14'), '14')
    assert.strictEqual(normalizeZone('40'), '40')
    assert.strictEqual(normalizeZone(' 9 '), '09')
})

test('normalizeZone: rejects out-of-range and non-numeric inputs', () => {
    assert.strictEqual(normalizeZone('0'), null)
    assert.strictEqual(normalizeZone('00'), null)
    assert.strictEqual(normalizeZone('41'), null)
    assert.strictEqual(normalizeZone('99'), null)
    assert.strictEqual(normalizeZone(''), null)
    assert.strictEqual(normalizeZone('TOM'), null)
    assert.strictEqual(normalizeZone('JN58TD'), null)
    assert.strictEqual(normalizeZone(null), null)
    assert.strictEqual(normalizeZone(undefined), null)
})

// ── resolveCallsign: core DXCC, Continent & Multi-Zone rules ──────────────────

test('resolveCallsign: standard worldwide prefixes', () => {
    assert.deepStrictEqual(resolveCallsign('DJ1TF'),  { dxcc: 'DL', cont: 'EU', zone: '14', known: true })
    assert.deepStrictEqual(resolveCallsign('G3PQA'),  { dxcc: 'G',  cont: 'EU', zone: '14', known: true })
    assert.deepStrictEqual(resolveCallsign('GM3WOJ'), { dxcc: 'GM', cont: 'EU', zone: '14', known: true })
    assert.deepStrictEqual(resolveCallsign('SP5ELA'), { dxcc: 'SP', cont: 'EU', zone: '15', known: true })
    assert.deepStrictEqual(resolveCallsign('JA1YVT'), { dxcc: 'JA', cont: 'AS', zone: '25', known: true })
    assert.deepStrictEqual(resolveCallsign('PY1AA'),  { dxcc: 'PY', cont: 'SA', zone: '11', known: true })
    assert.deepStrictEqual(resolveCallsign('ZS6AA'),  { dxcc: 'ZS', cont: 'AF', zone: '38', known: true })
    assert.deepStrictEqual(resolveCallsign('ZL1AA'),  { dxcc: 'ZL', cont: 'OC', zone: '32', known: true })
})

test('resolveCallsign: US multi-zone and territories', () => {
    assert.deepStrictEqual(resolveCallsign('W1AW'),   { dxcc: 'K',   cont: 'NA', zone: '05', known: true })
    assert.deepStrictEqual(resolveCallsign('K4BAI'),  { dxcc: 'K',   cont: 'NA', zone: '05', known: true })
    assert.deepStrictEqual(resolveCallsign('K5TR'),   { dxcc: 'K',   cont: 'NA', zone: '04', known: true })
    assert.deepStrictEqual(resolveCallsign('W9RE'),   { dxcc: 'K',   cont: 'NA', zone: '04', known: true })
    assert.deepStrictEqual(resolveCallsign('N6RO'),   { dxcc: 'K',   cont: 'NA', zone: '03', known: true })
    assert.deepStrictEqual(resolveCallsign('W7RN'),   { dxcc: 'K',   cont: 'NA', zone: '03', known: true })
    assert.deepStrictEqual(resolveCallsign('KL7AA'),  { dxcc: 'KL',  cont: 'NA', zone: '01', known: true })
    assert.deepStrictEqual(resolveCallsign('KH6LC'),  { dxcc: 'KH6', cont: 'OC', zone: '31', known: true })
    assert.deepStrictEqual(resolveCallsign('KP4AA'),  { dxcc: 'KP4', cont: 'NA', zone: '08', known: true })
    assert.deepStrictEqual(resolveCallsign('KG4AB'),  { dxcc: 'KG4', cont: 'NA', zone: '08', known: true })
    assert.deepStrictEqual(resolveCallsign('KG4ABC'), { dxcc: 'K',   cont: 'NA', zone: '05', known: true })
})

test('resolveCallsign: Canada, Russia, China, Australia multi-zone', () => {
    assert.deepStrictEqual(resolveCallsign('VE1AA'), { dxcc: 'VE',  cont: 'NA', zone: '05', known: true })
    assert.deepStrictEqual(resolveCallsign('VE3EJ'), { dxcc: 'VE',  cont: 'NA', zone: '04', known: true })
    assert.deepStrictEqual(resolveCallsign('VE7CC'), { dxcc: 'VE',  cont: 'NA', zone: '03', known: true })
    assert.deepStrictEqual(resolveCallsign('VY1JA'), { dxcc: 'VE',  cont: 'NA', zone: '01', known: true })
    assert.deepStrictEqual(resolveCallsign('UA1FA'), { dxcc: 'UA',  cont: 'EU', zone: '16', known: true })
    assert.deepStrictEqual(resolveCallsign('UA2FB'), { dxcc: 'UA2', cont: 'EU', zone: '15', known: true })
    assert.deepStrictEqual(resolveCallsign('UA9BA'), { dxcc: 'UA9', cont: 'AS', zone: '17', known: true })
    assert.deepStrictEqual(resolveCallsign('UA0C'),  { dxcc: 'UA9', cont: 'AS', zone: '19', known: true })
    assert.deepStrictEqual(resolveCallsign('BY1AA'), { dxcc: 'BY',  cont: 'AS', zone: '24', known: true })
    assert.deepStrictEqual(resolveCallsign('B9AA'),  { dxcc: 'BY',  cont: 'AS', zone: '23', known: true })
    assert.deepStrictEqual(resolveCallsign('VK2IA'), { dxcc: 'VK',  cont: 'OC', zone: '30', known: true })
    assert.deepStrictEqual(resolveCallsign('VK6LW'), { dxcc: 'VK',  cont: 'OC', zone: '29', known: true })
})

test('resolveCallsign: portable, stroke, and special calls', () => {
    assert.deepStrictEqual(resolveCallsign('F/DJ1TF'),     { dxcc: 'F',    cont: 'EU', zone: '14', known: true })
    assert.deepStrictEqual(resolveCallsign('4X/OK1FIA/P'), { dxcc: '4X',   cont: 'AS', zone: '20', known: true })
    assert.deepStrictEqual(resolveCallsign('EA8/DL1ABC'),  { dxcc: 'EA8',  cont: 'AF', zone: '33', known: true })
    assert.deepStrictEqual(resolveCallsign('W6ABC/1'),     { dxcc: 'K',    cont: 'NA', zone: '05', known: true })
    assert.deepStrictEqual(resolveCallsign('7J1AQU/2'),    { dxcc: 'JA',   cont: 'AS', zone: '25', known: true })
    assert.deepStrictEqual(resolveCallsign('LU2DVI/H'),    { dxcc: 'LU',   cont: 'SA', zone: '13', known: true })
    assert.deepStrictEqual(resolveCallsign('4U1UN'),       { dxcc: '4U1U', cont: 'NA', zone: '05', known: true })
    assert.deepStrictEqual(resolveCallsign('4U1VIC'),      { dxcc: '4U1V', cont: 'EU', zone: '15', known: true })
    assert.deepStrictEqual(resolveCallsign('TA1A'),        { dxcc: 'TA1',  cont: 'EU', zone: '20', known: true })
    assert.deepStrictEqual(resolveCallsign('TA3D'),        { dxcc: 'TA',   cont: 'AS', zone: '20', known: true })
})

test('resolveCallsign: resolves all callsigns in built-in calls.txt', () => {
    const raw = fs.readFileSync(new URL('../calls.txt', import.meta.url), 'utf8')
    const calls = raw.split(/\r?\n/).filter(l => l && !l.startsWith('#'))
    assert.ok(calls.length > 30000)
    let unknownCount = 0
    for (const call of calls) {
        const res = resolveCallsign(call)
        if (!res.known) unknownCount++
        assert.ok(normalizeZone(res.zone) !== null, `invalid zone for ${call}: ${res.zone}`)
    }
    assert.strictEqual(unknownCount, 0, `${unknownCount} callsigns in calls.txt did not resolve`)
})

// ── resolveOperator & fallback ────────────────────────────────────────────────

test('resolveOperator: applies valid zone override on known callsign', () => {
    const op = resolveOperator('K6XX', '5')
    assert.deepStrictEqual(op, { dxcc: 'K', cont: 'NA', zone: '05', known: true })
})

test('resolveOperator: falls back to zoneToContinent when callsign is unknown', () => {
    const op = resolveOperator('Q1TEST', '05')
    assert.strictEqual(op.known, false)
    assert.strictEqual(op.zone, '05')
    assert.strictEqual(op.cont, 'NA')
    assert.strictEqual(zoneToContinent('25'), 'AS')
    assert.strictEqual(zoneToContinent('30'), 'OC')
})

// ── calcCqwwPoints: Official CQ WW Single-Band point rules ───────────────────

test('calcCqwwPoints: non-NA operator (EU)', () => {
    const me = resolveOperator('DJ1TF', '14')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('DL1ABC')), 0, 'same country = 0 pts')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('G3PQA')),  1, 'diff country, same EU cont = 1 pt')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('W1AW')),   3, 'diff continent = 3 pts')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('EA8AA')),  3, 'EU to AF (Canary Is) = 3 pts')
})

test('calcCqwwPoints: North America operator gets 2 pts for diff-country NA QSOs', () => {
    const me = resolveOperator('W1AW', '05')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('K6XX')),   0, 'same country US = 0 pts')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('VE3EJ')),  2, 'US to Canada (NA) = 2 pts')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('XE1AA')),  2, 'US to Mexico (NA) = 2 pts')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('KL7AA')),  2, 'US to Alaska (diff DXCC, NA) = 2 pts')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('KP4AA')),  2, 'US to Puerto Rico (diff DXCC, NA) = 2 pts')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('DJ1TF')),  3, 'US to EU = 3 pts')
    assert.strictEqual(calcCqwwPoints(me, resolveCallsign('KH6LC')),  3, 'US to Hawaii (OC) = 3 pts')
})

// ── CqwwScorer: full scoring, 0-pt mult credit, DUPs, Raw vs Verified ────────

test('CqwwScorer: EU operator — same-country 0 pts still earns Zone + Country mults', () => {
    const scorer = new CqwwScorer('DJ1TF', '14')

    // 1. Same country (DL, Zone 14): 0 pts, +1 zone (14), +1 country (DL)
    const r1 = scorer.logRaw('DL1ABC', '14')
    assert.strictEqual(r1.isDup, false)
    assert.strictEqual(r1.qsoPts, 0)
    assert.strictEqual(r1.dxcc, 'DL')

    let s = scorer.getSummary()
    assert.strictEqual(s.rawPts, 0)
    assert.strictEqual(s.rawZones, 1)
    assert.strictEqual(s.rawCountries, 1)
    assert.strictEqual(s.rawScore, 0)

    // 2. Different EU country (G, Zone 14): 1 pt, same zone (14), +1 country (G)
    const r2 = scorer.logRaw('G3PQA', '14')
    assert.strictEqual(r2.qsoPts, 1)

    // 3. Different continent (W1AW, Zone 5 -> normalized '05'): 3 pts, +1 zone (05), +1 country (K)
    const r3 = scorer.logRaw('W1AW', '5')
    assert.strictEqual(r3.qsoPts, 3)
    assert.strictEqual(r3.zone, '05')

    // 4. Another US station in Zone 05 (K4BAI logged as '05'): 3 pts, same zone, same country
    const r4 = scorer.logRaw('K4BAI', '05')
    assert.strictEqual(r4.qsoPts, 3)

    // 5. Duplicate W1AW: 0 pts, flagged isDup, does not add to score
    const r5 = scorer.logRaw('W1AW', '05')
    assert.strictEqual(r5.isDup, true)
    assert.strictEqual(r5.qsoPts, 0)

    s = scorer.getSummary()
    // Raw Pts = 0 + 1 + 3 + 3 = 7; Zones = {14, 05} = 2; Countries = {DL, G, K} = 3
    // Raw Score = 7 * (2 + 3) = 35
    assert.strictEqual(s.rawPts, 7)
    assert.strictEqual(s.rawZones, 2)
    assert.strictEqual(s.rawCountries, 3)
    assert.strictEqual(s.rawScore, 35)
    assert.strictEqual(s.confScore, 0)

    // Confirm DL1ABC (0 pts), W1AW (3 pts), and try confirming DUP W1AW (ignored)
    scorer.confirmQso('DL1ABC', '14', r1.qsoPts, r1.dxcc, r1.isDup)
    scorer.confirmQso('W1AW', '05', r3.qsoPts, r3.dxcc, r3.isDup)
    scorer.confirmQso('W1AW', '05', r5.qsoPts, r5.dxcc, r5.isDup)

    s = scorer.getSummary()
    // Verified Pts = 0 + 3 = 3; Zones = {14, 05} = 2; Countries = {DL, K} = 2; Score = 3 * 4 = 12
    assert.strictEqual(s.confPts, 3)
    assert.strictEqual(s.confZones, 2)
    assert.strictEqual(s.confCountries, 2)
    assert.strictEqual(s.confScore, 12)
})

test('CqwwScorer: NA operator scoring with 2-pt NA QSOs', () => {
    const scorer = new CqwwScorer('W1AW', '05')
    scorer.logRaw('VE3EJ', '4')   // 2 pts, Z04, VE
    scorer.logRaw('DL1ABC', '14') // 3 pts, Z14, DL
    scorer.logRaw('K6XX', '3')    // 0 pts, Z03, K
    const s = scorer.getSummary()
    // Pts = 2 + 3 + 0 = 5; Zones = 3 (04, 14, 03); Countries = 3 (VE, DL, K); Score = 5 * 6 = 30
    assert.strictEqual(s.rawPts, 5)
    assert.strictEqual(s.rawZones, 3)
    assert.strictEqual(s.rawCountries, 3)
    assert.strictEqual(s.rawScore, 30)
})

// ── Station CW formatting & DxStation integration for CQ WW ──────────────────

test('Station.ZoneAsText: clean 2-digit vs CW cut numbers', () => {
    assert.strictEqual(Station.ZoneAsText('5', false), '05')
    assert.strictEqual(Station.ZoneAsText('14', false), '14')
    assert.strictEqual(Station.ZoneAsText('19', false), '19')

    for (let i = 0; i < 30; i++) {
        const z05 = Station.ZoneAsText('5', true)
        assert.ok(/^[0OT]5$/.test(z05), `unexpected cut zone for 05: ${z05}`)
        const z19 = Station.ZoneAsText('19', true)
        assert.ok(/^1[9N]$/.test(z19), `unexpected cut zone for 19: ${z19}`)
        const z14 = Station.ZoneAsText('14', true)
        assert.strictEqual(z14, '14')
    }
})

test('DxStation in cqww mode: resolves zone from callsign and ignores non-zone CSV column', () => {
    const prevConf = Tst._conf
    _setContestRef(Tst.constructor, Tst)
    Tst._conf = {
        contest_id: 'cqww',
        active_contest: {
            id: 'cqww',
            exchange: [{ id: 'rst' }, { id: 'exchange1', zone: true }],
            exchange_msg: '<rst> <1>',
        },
    }
    try {
        // Plain callsign from calls.txt
        const dx1 = new DxStation(['W1AW'])
        assert.strictEqual(dx1.exchange1, '05')
        assert.deepStrictEqual(dx1.getExchange(), [String(dx1.RST), '05'])
        const sent1 = dx1.composeExchange()
        assert.ok(/^5[N5-9]{2} [0OT]5$/.test(sent1), `unexpected CQ WW DX exchange: ${sent1}`)

        // Leftover AWT/IARU column ('TOM' or 'JN58TD') is ignored in favor of dxcc.js
        const dx2 = new DxStation(['JA1YVT', 'TOM'])
        assert.strictEqual(dx2.exchange1, '25')

        // Explicit valid zone column in custom CSV overrides prefix default
        const dx3 = new DxStation(['W1AW', '4'])
        assert.strictEqual(dx3.exchange1, '04')
    } finally {
        Tst._conf = prevConf
    }
})

test('Contest.updateConfig: resets Station.Messages when switching modes', () => {
    Tst.updateConfig({
        my_call: 'DJ1TF',
        wpm: 25,
        pitch: 500,
        rx_bandwidth: 300,
        volume: 0.75,
        qsk: false,
        rit: 0,
        runmode: 1,
        activity: 2,
        contest_id: 'cqww',
        contest: { cqww: { exchange1: '5' } },
        active_contest: {
            id: 'cqww',
            exchange: [{ id: 'rst' }, { id: 'exchange1', zone: true }],
            exchange_msg: '<rst> <1>',
            contest_messages: { CQ: 'CQ <my> TEST', NrQm: 'ZN?' },
        },
    })
    assert.strictEqual(Station.Messages.NrQm, 'ZN?')
    assert.strictEqual(Tst._MyStation.exchange1, '05')

    // Switch to WPX (no contest_messages) -> NrQm must reset back to default 'NR?'
    Tst.updateConfig({
        my_call: 'DJ1TF',
        wpm: 25,
        pitch: 500,
        rx_bandwidth: 300,
        volume: 0.75,
        qsk: false,
        rit: 0,
        runmode: 1,
        activity: 2,
        contest_id: 'wpx',
        contest: {},
        active_contest: {
            id: 'wpx',
            exchange: [{ id: 'rst' }, { id: 'nr' }],
        },
    })
    assert.strictEqual(Station.Messages.NrQm, 'NR?')
    assert.strictEqual(Station.Messages.CQ, 'CQ <my> TEST')
})
