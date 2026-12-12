import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RunMode } from '../defaults.js'

// ── Minimal DOM stub ──────────────────────────────────────────────────────────
// The Log class pulls in ContestDefinition, whose constructor builds the mode
// <select> and touches the DOM. The stub has to be installed *before* log.js is
// imported, so log.js is loaded dynamically below.

const _els = new Map()
function makeEl(tag = 'div') {
    const el = {
        tagName: tag,
        innerHTML: '',
        innerText: '',
        value: '',
        rows: [],
        cells: [],
        style: {},
        classList: { add() { }, remove() { }, contains() { return false } },
        appendChild(child) { return child },
        append(child) { return child },
        addEventListener() { },
        removeEventListener() { },
        insertRow() { const r = makeEl('tr'); el.rows.push(r); return r },
        insertCell() { const c = makeEl('td'); el.cells.push(c); return c },
        deleteRow(i) { el.rows.splice(i, 1) },
        querySelector() { return makeEl() },
        querySelectorAll() { return [] },
        setAttribute() { },
        getAttribute() { return null },
        focus() { },
    }
    return el
}
globalThis.document = {
    querySelector(sel) {
        if (!_els.has(sel)) _els.set(sel, makeEl())
        return _els.get(sel)
    },
    querySelectorAll() { return [] },
    getElementById(id) { return this.querySelector('#' + id) },
    createElement(tag) { return makeEl(tag) },
    createTextNode(text) { return { text } },
}
globalThis.localStorage = { getItem: () => null, setItem() { }, removeItem() { } }

const { Log } = await import('../log.js')

const hdr = () => document.querySelector('#log_hdr')

// ── Regression: Log.wipe() must not throw ────────────────────────────────────
// Log never had a _config property. The branch under test called
// ContestDefinition.getRunMode(this._config.contest_id), which threw
// "TypeError: Cannot read properties of undefined (reading 'contest_id')".
// Log.wipe() is called from View.startContest(), so the TypeError killed every
// contest start (and left the app in a state where Run could not be pressed again).

test('regression: Log.wipe() does not throw', () => {
    const log = new Log()
    assert.doesNotThrow(() => log.wipe('single'))
})

test('regression: Log.wipe() without a contest id falls back to single', () => {
    const log = new Log()
    assert.doesNotThrow(() => log.wipe())
    assert.strictEqual(log.runmode, RunMode.Single)
})

// ── Regression: wipe() must use the runmode of the selected contest ──────────
// getRunMode() used to be called without an argument, so it always returned
// RunMode.Single and HST mode never got the HST log header / HST scoring.

test('regression: Log.wipe(contest_id) applies the runmode of that contest', () => {
    const log = new Log()

    log.wipe('single')
    assert.strictEqual(log.runmode, RunMode.Single)

    log.wipe('hst')
    assert.strictEqual(log.runmode, RunMode.Hst)

    log.wipe('pileup')
    assert.strictEqual(log.runmode, RunMode.Pileup)

    log.wipe('cwt')
    assert.strictEqual(log.runmode, RunMode.Pileup)
})

test('regression: Log.wipe("hst") writes the HST log header', () => {
    const log = new Log()

    log.wipe('single')
    assert.match(hdr().innerHTML, /Pref/, 'standard mode must show the "Pref" column')

    log.wipe('hst')
    assert.match(hdr().innerHTML, /Score/, 'HST mode must show the "Score" column')
    assert.doesNotMatch(hdr().innerHTML, /Pref/, 'HST mode must not show the "Pref" column')
})

test('regression: Log.wipe() resets the log state', () => {
    const log = new Log()
    log.data = [{ Call: 'W1AW' }]
    log.NR = 42
    log.wipe('single')
    assert.deepStrictEqual(log.data, [])
    assert.strictEqual(log.NR, 1)
})
