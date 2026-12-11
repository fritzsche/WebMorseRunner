// Self-contained DXCC / Continent / CQ Zone resolution and CQ WW DX scoring helpers.
// Pure ES module (no DOM dependencies) — safe to import from both main thread and AudioWorklet.

// CQ Zone (01..40) -> primary continent fallback when operator callsign is unknown
const ZONE_CONTINENT = {
    1: 'NA', 2: 'NA', 3: 'NA', 4: 'NA', 5: 'NA', 6: 'NA', 7: 'NA', 8: 'NA',
    9: 'SA', 10: 'SA', 11: 'SA', 12: 'SA', 13: 'SA',
    14: 'EU', 15: 'EU', 16: 'EU',
    17: 'AS', 18: 'AS', 19: 'AS',
    20: 'EU',
    21: 'AS', 22: 'AS', 23: 'AS', 24: 'AS', 25: 'AS', 26: 'AS',
    27: 'OC', 28: 'OC', 29: 'OC', 30: 'OC', 31: 'OC', 32: 'OC',
    33: 'AF', 34: 'AF', 35: 'AF', 36: 'AF', 37: 'AF', 38: 'AF', 39: 'AF',
    40: 'EU',
}

// Non-locating portable/operating suffixes stripped from the end of callsigns
const TRAILING_SUFFIX_RE = /\/(P|M|MM|AM|QRP|LH|KT|AG|AE|A|B|C|D|E|F|G|H|I|J|K|L|N|O|Q|R|S|T|U|V|W|X|Y|Z|\d{2,})$/

// Exact callsign overrides
const EXACT_CALLS = {
    '4U1UN':  ['4U1U', 'NA', 5],
    '4U1VIC': ['4U1V', 'EU', 15],
    '4U1ITU': ['4U1I', 'EU', 14],
    '4U1WB':  ['K',    'NA', 5],
    '4U1GSC': ['I',    'EU', 15],
    'R1FJ':   ['R1FJ', 'EU', 40],
    'RI1FJ':  ['R1FJ', 'EU', 40],
    'R1MV':   ['R1MV', 'EU', 16],
    'RI1AN':  ['CE9',  'SA', 13],
}

// Longest-prefix table: prefix -> [dxccEntityCode, continent, defaultCqZone]
// Covers all active ARRL DXCC / CQ WW WAE entities.
const PREFIX_TABLE = {
    // --- North America (NA) ---
    'K': ['K', 'NA', 5], 'W': ['K', 'NA', 5], 'N': ['K', 'NA', 5],
    'AA': ['K', 'NA', 5], 'AB': ['K', 'NA', 5], 'AC': ['K', 'NA', 5], 'AD': ['K', 'NA', 5],
    'AE': ['K', 'NA', 5], 'AF': ['K', 'NA', 5], 'AG': ['K', 'NA', 5], 'AI': ['K', 'NA', 5],
    'AJ': ['K', 'NA', 5], 'AK': ['K', 'NA', 5],
    'AL': ['KL', 'NA', 1], 'KL': ['KL', 'NA', 1], 'NL': ['KL', 'NA', 1], 'WL': ['KL', 'NA', 1],
    'KP1': ['KP1', 'NA', 8], 'NP1': ['KP1', 'NA', 8], 'WP1': ['KP1', 'NA', 8],
    'KP2': ['KP2', 'NA', 8], 'NP2': ['KP2', 'NA', 8], 'WP2': ['KP2', 'NA', 8],
    'KV4': ['KP2', 'NA', 8],
    'KP3': ['KP4', 'NA', 8], 'KP4': ['KP4', 'NA', 8], 'NP3': ['KP4', 'NA', 8], 'NP4': ['KP4', 'NA', 8],
    'WP3': ['KP4', 'NA', 8], 'WP4': ['KP4', 'NA', 8],
    'KP5': ['KP5', 'NA', 8], 'NP5': ['KP5', 'NA', 8], 'WP5': ['KP5', 'NA', 8],
    'AH0': ['KH0', 'OC', 27], 'KH0': ['KH0', 'OC', 27], 'NH0': ['KH0', 'OC', 27], 'WH0': ['KH0', 'OC', 27],
    'AH1': ['KH1', 'OC', 31], 'KH1': ['KH1', 'OC', 31], 'NH1': ['KH1', 'OC', 31], 'WH1': ['KH1', 'OC', 31],
    'AH2': ['KH2', 'OC', 27], 'KH2': ['KH2', 'OC', 27], 'NH2': ['KH2', 'OC', 27], 'WH2': ['KH2', 'OC', 27],
    'AH3': ['KH3', 'OC', 31], 'KH3': ['KH3', 'OC', 31], 'NH3': ['KH3', 'OC', 31], 'WH3': ['KH3', 'OC', 31],
    'AH4': ['KH4', 'OC', 31], 'KH4': ['KH4', 'OC', 31], 'NH4': ['KH4', 'OC', 31], 'WH4': ['KH4', 'OC', 31],
    'AH5': ['KH5', 'OC', 31], 'KH5': ['KH5', 'OC', 31], 'NH5': ['KH5', 'OC', 31], 'WH5': ['KH5', 'OC', 31],
    'AH6': ['KH6', 'OC', 31], 'KH6': ['KH6', 'OC', 31], 'NH6': ['KH6', 'OC', 31], 'WH6': ['KH6', 'OC', 31],
    'AH7': ['KH6', 'OC', 31], 'KH7': ['KH6', 'OC', 31], 'NH7': ['KH6', 'OC', 31], 'WH7': ['KH6', 'OC', 31],
    'KH7K': ['KH7K', 'OC', 31],
    'AH8': ['KH8', 'OC', 32], 'KH8': ['KH8', 'OC', 32], 'NH8': ['KH8', 'OC', 32], 'WH8': ['KH8', 'OC', 32],
    'AH9': ['KH9', 'OC', 31], 'KH9': ['KH9', 'OC', 31], 'NH9': ['KH9', 'OC', 31], 'WH9': ['KH9', 'OC', 31],

    // Canada & nearby NA
    'VA': ['VE', 'NA', 4], 'VB': ['VE', 'NA', 4], 'VC': ['VE', 'NA', 4], 'VD': ['VE', 'NA', 4],
    'VE': ['VE', 'NA', 4], 'VF': ['VE', 'NA', 4], 'VG': ['VE', 'NA', 4], 'VO': ['VE', 'NA', 5],
    'VX': ['VE', 'NA', 4], 'VY': ['VE', 'NA', 4],
    'CF': ['VE', 'NA', 4], 'CG': ['VE', 'NA', 4], 'CH': ['VE', 'NA', 4], 'CI': ['VE', 'NA', 4],
    'CJ': ['VE', 'NA', 4], 'CK': ['VE', 'NA', 4], 'CY': ['VE', 'NA', 4], 'CZ': ['VE', 'NA', 4],
    'XJ': ['VE', 'NA', 4], 'XK': ['VE', 'NA', 4], 'XL': ['VE', 'NA', 4], 'XM': ['VE', 'NA', 4],
    'XN': ['VE', 'NA', 4], 'XO': ['VE', 'NA', 4],
    'CY0': ['CY0', 'NA', 5], 'CY9': ['CY9', 'NA', 5],
    'FP': ['FP', 'NA', 5],
    'OX': ['OX', 'NA', 40], 'XP': ['OX', 'NA', 40],

    // Mexico, Central America & Caribbean
    'XA': ['XE', 'NA', 6], 'XB': ['XE', 'NA', 6], 'XC': ['XE', 'NA', 6], 'XD': ['XE', 'NA', 6],
    'XE': ['XE', 'NA', 6], 'XF': ['XE', 'NA', 6], 'XG': ['XE', 'NA', 6], 'XH': ['XE', 'NA', 6],
    'XI': ['XE', 'NA', 6],
    '4A': ['XE', 'NA', 6], '4B': ['XE', 'NA', 6], '4C': ['XE', 'NA', 6], '6D': ['XE', 'NA', 6],
    '6E': ['XE', 'NA', 6], '6F': ['XE', 'NA', 6], '6G': ['XE', 'NA', 6], '6H': ['XE', 'NA', 6],
    '6I': ['XE', 'NA', 6], '6J': ['XE', 'NA', 6],
    'XF4': ['XF4', 'NA', 6],
    'TI': ['TI', 'NA', 7], 'TE': ['TI', 'NA', 7], 'TI9': ['TI9', 'NA', 7],
    'TG': ['TG', 'NA', 7], 'TD': ['TG', 'NA', 7],
    'HP': ['HP', 'NA', 7], 'HO': ['HP', 'NA', 7], 'H3': ['HP', 'NA', 7], 'H8': ['HP', 'NA', 7],
    'H9': ['HP', 'NA', 7], '3E': ['HP', 'NA', 7], '3F': ['HP', 'NA', 7],
    'HR': ['HR', 'NA', 7], 'HQ': ['HR', 'NA', 7],
    'YN': ['YN', 'NA', 7], 'H6': ['YN', 'NA', 7], 'H7': ['YN', 'NA', 7], 'HT': ['YN', 'NA', 7],
    'YS': ['YS', 'NA', 7], 'HU': ['YS', 'NA', 7],
    'V3': ['V3', 'NA', 7],
    'HK0': ['HK0', 'NA', 7], '5J0': ['HK0', 'NA', 7], '5K0': ['HK0', 'NA', 7],
    'C6': ['C6', 'NA', 8],
    'CM': ['CM', 'NA', 8], 'CL': ['CM', 'NA', 8], 'CO': ['CM', 'NA', 8], 'T4': ['CM', 'NA', 8],
    'FG': ['FG', 'NA', 8], 'FJ': ['FJ', 'NA', 8], 'FM': ['FM', 'NA', 8], 'FS': ['FS', 'NA', 8],
    'HH': ['HH', 'NA', 8], '4V': ['HH', 'NA', 8],
    'HI': ['HI', 'NA', 8],
    'J3': ['J3', 'NA', 8], 'J6': ['J6', 'NA', 8], 'J7': ['J7', 'NA', 8], 'J8': ['J8', 'NA', 8],
    'PJ5': ['PJ5', 'NA', 8], 'PJ6': ['PJ5', 'NA', 8], 'PJ7': ['PJ7', 'NA', 8],
    'PJ8': ['PJ7', 'NA', 8],
    'V2': ['V2', 'NA', 8], 'V4': ['V4', 'NA', 8],
    'VP2E': ['VP2E', 'NA', 8], 'VP2M': ['VP2M', 'NA', 8], 'VP2V': ['VP2V', 'NA', 8],
    'VP5': ['VP5', 'NA', 8], 'VQ5': ['VP5', 'NA', 8], 'VP9': ['VP9', 'NA', 5],
    'ZF': ['ZF', 'NA', 8], '6Y': ['6Y', 'NA', 8], '8P': ['8P', 'NA', 8],
    'FO0': ['FO', 'OC', 32],

    // --- South America (SA) ---
    'FY': ['FY', 'SA', 9],
    'HK': ['HK', 'SA', 9], 'HJ': ['HK', 'SA', 9], '5J': ['HK', 'SA', 9], '5K': ['HK', 'SA', 9],
    'P4': ['P4', 'SA', 9],
    'PJ2': ['PJ2', 'SA', 9], 'PJ4': ['PJ4', 'SA', 9], 'PJ9': ['PJ2', 'SA', 9],
    'PZ': ['PZ', 'SA', 9],
    'YV': ['YV', 'SA', 9], 'YW': ['YV', 'SA', 9], 'YX': ['YV', 'SA', 9], 'YY': ['YV', 'SA', 9],
    '4M': ['YV', 'SA', 9], 'YV0': ['YV0', 'SA', 9],
    '8R': ['8R', 'SA', 9], '9Y': ['9Y', 'SA', 9], '9Z': ['9Y', 'SA', 9],
    'CP': ['CP', 'SA', 10],
    'HC': ['HC', 'SA', 10], 'HD': ['HC', 'SA', 10], 'HC8': ['HC8', 'SA', 10], 'HD8': ['HC8', 'SA', 10],
    'OA': ['OA', 'SA', 10], 'OB': ['OA', 'SA', 10], 'OC': ['OA', 'SA', 10], '4T': ['OA', 'SA', 10],
    'PP': ['PY', 'SA', 11], 'PQ': ['PY', 'SA', 11], 'PR': ['PY', 'SA', 11], 'PS': ['PY', 'SA', 11],
    'PT': ['PY', 'SA', 11], 'PU': ['PY', 'SA', 11], 'PV': ['PY', 'SA', 11], 'PW': ['PY', 'SA', 11],
    'PX': ['PY', 'SA', 11], 'PY': ['PY', 'SA', 11], 'ZV': ['PY', 'SA', 11], 'ZW': ['PY', 'SA', 11],
    'ZX': ['PY', 'SA', 11], 'ZY': ['PY', 'SA', 11], 'ZZ': ['PY', 'SA', 11],
    'PY0F': ['PY0F', 'SA', 11], 'PP0F': ['PY0F', 'SA', 11], 'PY0S': ['PY0S', 'SA', 11], 'PY0T': ['PY0T', 'SA', 11],
    'ZP': ['ZP', 'SA', 11],
    'CA': ['CE', 'SA', 12], 'CB': ['CE', 'SA', 12], 'CC': ['CE', 'SA', 12], 'CD': ['CE', 'SA', 12],
    'CE': ['CE', 'SA', 12], 'XQ': ['CE', 'SA', 12], 'XR': ['CE', 'SA', 12], '3G': ['CE', 'SA', 12],
    'CE0Y': ['CE0Y', 'SA', 12], 'CE0Z': ['CE0Z', 'SA', 12], 'CE0X': ['CE0X', 'SA', 12],
    'CE9': ['CE9', 'SA', 13], 'KC4': ['CE9', 'SA', 13], 'DP0': ['CE9', 'SA', 13], 'VP8': ['VP8', 'SA', 13],
    'CX': ['CX', 'SA', 13], 'CV': ['CX', 'SA', 13], 'CW': ['CX', 'SA', 13],
    'LO': ['LU', 'SA', 13], 'LP': ['LU', 'SA', 13], 'LQ': ['LU', 'SA', 13], 'LR': ['LU', 'SA', 13],
    'LS': ['LU', 'SA', 13], 'LT': ['LU', 'SA', 13], 'LU': ['LU', 'SA', 13], 'LV': ['LU', 'SA', 13],
    'LW': ['LU', 'SA', 13], 'AY': ['LU', 'SA', 13], 'AZ': ['LU', 'SA', 13],
    'L2': ['LU', 'SA', 13], 'L3': ['LU', 'SA', 13], 'L4': ['LU', 'SA', 13], 'L5': ['LU', 'SA', 13],
    'L6': ['LU', 'SA', 13], 'L7': ['LU', 'SA', 13], 'L8': ['LU', 'SA', 13], 'L9': ['LU', 'SA', 13],

    // --- Europe (EU) ---
    'C3': ['C3', 'EU', 14],
    'CT': ['CT', 'EU', 14], 'CQ': ['CT', 'EU', 14], 'CR': ['CT', 'EU', 14], 'CS': ['CT', 'EU', 14],
    'CT3': ['CT3', 'AF', 33], 'CQ3': ['CT3', 'AF', 33], 'CR3': ['CT3', 'AF', 33], 'CS3': ['CT3', 'AF', 33],
    'CT9': ['CT3', 'AF', 33], 'CQ9': ['CT3', 'AF', 33], 'CR9': ['CT3', 'AF', 33],
    'CU': ['CU', 'EU', 14],
    'DA': ['DL', 'EU', 14], 'DB': ['DL', 'EU', 14], 'DC': ['DL', 'EU', 14], 'DD': ['DL', 'EU', 14],
    'DE': ['DL', 'EU', 14], 'DF': ['DL', 'EU', 14], 'DG': ['DL', 'EU', 14], 'DH': ['DL', 'EU', 14],
    'DI': ['DL', 'EU', 14], 'DJ': ['DL', 'EU', 14], 'DK': ['DL', 'EU', 14], 'DL': ['DL', 'EU', 14],
    'DM': ['DL', 'EU', 14], 'DN': ['DL', 'EU', 14], 'DO': ['DL', 'EU', 14], 'DP': ['DL', 'EU', 14],
    'DQ': ['DL', 'EU', 14], 'DR': ['DL', 'EU', 14],
    'EA': ['EA', 'EU', 14], 'EB': ['EA', 'EU', 14], 'EC': ['EA', 'EU', 14], 'ED': ['EA', 'EU', 14],
    'EE': ['EA', 'EU', 14], 'EF': ['EA', 'EU', 14], 'EG': ['EA', 'EU', 14], 'EH': ['EA', 'EU', 14],
    'AM': ['EA', 'EU', 14], 'AN': ['EA', 'EU', 14], 'AO': ['EA', 'EU', 14],
    'EA6': ['EA6', 'EU', 14], 'EB6': ['EA6', 'EU', 14], 'EC6': ['EA6', 'EU', 14], 'ED6': ['EA6', 'EU', 14],
    'EE6': ['EA6', 'EU', 14], 'EF6': ['EA6', 'EU', 14], 'EG6': ['EA6', 'EU', 14], 'EH6': ['EA6', 'EU', 14],
    'EA8': ['EA8', 'AF', 33], 'EB8': ['EA8', 'AF', 33], 'EC8': ['EA8', 'AF', 33], 'ED8': ['EA8', 'AF', 33],
    'EE8': ['EA8', 'AF', 33], 'EF8': ['EA8', 'AF', 33], 'EG8': ['EA8', 'AF', 33], 'EH8': ['EA8', 'AF', 33],
    'AM8': ['EA8', 'AF', 33], 'AN8': ['EA8', 'AF', 33], 'AO8': ['EA8', 'AF', 33],
    'EA9': ['EA9', 'AF', 33], 'EB9': ['EA9', 'AF', 33], 'EC9': ['EA9', 'AF', 33], 'ED9': ['EA9', 'AF', 33],
    'EE9': ['EA9', 'AF', 33], 'EF9': ['EA9', 'AF', 33], 'EG9': ['EA9', 'AF', 33], 'EH9': ['EA9', 'AF', 33],
    'EI': ['EI', 'EU', 14], 'EJ': ['EI', 'EU', 14],
    'F': ['F', 'EU', 14], 'HW': ['F', 'EU', 14], 'HX': ['F', 'EU', 14], 'HY': ['F', 'EU', 14],
    'TH': ['F', 'EU', 14], 'TM': ['F', 'EU', 14], 'TO': ['F', 'EU', 14], 'TP': ['F', 'EU', 14],
    'TQ': ['F', 'EU', 14], 'TV': ['F', 'EU', 14], 'TW': ['F', 'EU', 14], 'TX': ['F', 'EU', 14],
    'G': ['G', 'EU', 14], 'M': ['G', 'EU', 14], '2E': ['G', 'EU', 14], '2A': ['G', 'EU', 14],
    'GB': ['G', 'EU', 14], 'GX': ['G', 'EU', 14], 'MX': ['G', 'EU', 14],
    'GD': ['GD', 'EU', 14], 'GT': ['GD', 'EU', 14], 'MD': ['GD', 'EU', 14], 'MT': ['GD', 'EU', 14], '2D': ['GD', 'EU', 14],
    'GI': ['GI', 'EU', 14], 'GN': ['GI', 'EU', 14], 'MI': ['GI', 'EU', 14], 'MN': ['GI', 'EU', 14], '2I': ['GI', 'EU', 14],
    'GJ': ['GJ', 'EU', 14], 'GH': ['GJ', 'EU', 14], 'MJ': ['GJ', 'EU', 14], 'MH': ['GJ', 'EU', 14], '2J': ['GJ', 'EU', 14],
    'GM': ['GM', 'EU', 14], 'GS': ['GM', 'EU', 14], 'MM': ['GM', 'EU', 14], 'MS': ['GM', 'EU', 14], '2M': ['GM', 'EU', 14],
    'GU': ['GU', 'EU', 14], 'GP': ['GU', 'EU', 14], 'MU': ['GU', 'EU', 14], 'MP': ['GU', 'EU', 14], '2U': ['GU', 'EU', 14],
    'GW': ['GW', 'EU', 14], 'GC': ['GW', 'EU', 14], 'MW': ['GW', 'EU', 14], 'MC': ['GW', 'EU', 14], '2W': ['GW', 'EU', 14],
    'HB': ['HB', 'EU', 14], 'HE': ['HB', 'EU', 14], 'HB0': ['HB0', 'EU', 14], 'HE0': ['HB0', 'EU', 14],
    'LA': ['LA', 'EU', 14], 'LB': ['LA', 'EU', 14], 'LC': ['LA', 'EU', 14], 'LD': ['LA', 'EU', 14],
    'LE': ['LA', 'EU', 14], 'LF': ['LA', 'EU', 14], 'LG': ['LA', 'EU', 14], 'LH': ['LA', 'EU', 14],
    'LI': ['LA', 'EU', 14], 'LJ': ['LA', 'EU', 14], 'LK': ['LA', 'EU', 14], 'LL': ['LA', 'EU', 14],
    'LM': ['LA', 'EU', 14], 'LN': ['LA', 'EU', 14],
    'LX': ['LX', 'EU', 14],
    'ON': ['ON', 'EU', 14], 'OO': ['ON', 'EU', 14], 'OP': ['ON', 'EU', 14], 'OQ': ['ON', 'EU', 14],
    'OR': ['ON', 'EU', 14], 'OS': ['ON', 'EU', 14], 'OT': ['ON', 'EU', 14],
    'OU': ['OZ', 'EU', 14], 'OV': ['OZ', 'EU', 14], 'OW': ['OZ', 'EU', 14], 'OZ': ['OZ', 'EU', 14],
    '5P': ['OZ', 'EU', 14], '5Q': ['OZ', 'EU', 14],
    'OY': ['OY', 'EU', 14],
    'PA': ['PA', 'EU', 14], 'PB': ['PA', 'EU', 14], 'PC': ['PA', 'EU', 14], 'PD': ['PA', 'EU', 14],
    'PE': ['PA', 'EU', 14], 'PF': ['PA', 'EU', 14], 'PG': ['PA', 'EU', 14], 'PH': ['PA', 'EU', 14],
    'PI': ['PA', 'EU', 14],
    'SA': ['SM', 'EU', 14], 'SB': ['SM', 'EU', 14], 'SC': ['SM', 'EU', 14], 'SD': ['SM', 'EU', 14],
    'SE': ['SM', 'EU', 14], 'SF': ['SM', 'EU', 14], 'SG': ['SM', 'EU', 14], 'SH': ['SM', 'EU', 14],
    'SI': ['SM', 'EU', 14], 'SJ': ['SM', 'EU', 14], 'SK': ['SM', 'EU', 14], 'SL': ['SM', 'EU', 14],
    'SM': ['SM', 'EU', 14], '7S': ['SM', 'EU', 14], '8S': ['SM', 'EU', 14],
    'ZB': ['ZB', 'EU', 14], 'ZG': ['ZB', 'EU', 14],
    '3A': ['3A', 'EU', 14],

    // Zone 15 EU
    'E7': ['E7', 'EU', 15], 'T9': ['E7', 'EU', 15],
    'ES': ['ES', 'EU', 15],
    'HA': ['HA', 'EU', 15], 'HG': ['HA', 'EU', 15],
    'HV': ['HV', 'EU', 15],
    'I': ['I', 'EU', 15], 'IA': ['I', 'EU', 15], 'IB': ['I', 'EU', 15], 'IC': ['I', 'EU', 15],
    'ID': ['I', 'EU', 15], 'IE': ['I', 'EU', 15], 'IF': ['I', 'EU', 15], 'IG': ['I', 'EU', 15],
    'IH': ['I', 'EU', 15], 'II': ['I', 'EU', 15], 'IJ': ['I', 'EU', 15], 'IK': ['I', 'EU', 15],
    'IL': ['I', 'EU', 15], 'IM': ['I', 'EU', 15], 'IN': ['I', 'EU', 15], 'IO': ['I', 'EU', 15],
    'IP': ['I', 'EU', 15], 'IQ': ['I', 'EU', 15], 'IR': ['I', 'EU', 15], 'IS': ['I', 'EU', 15],
    'IT': ['I', 'EU', 15], 'IU': ['I', 'EU', 15], 'IV': ['I', 'EU', 15], 'IW': ['I', 'EU', 15],
    'IX': ['I', 'EU', 15], 'IY': ['I', 'EU', 15], 'IZ': ['I', 'EU', 15],
    'IS0': ['IS', 'EU', 15], 'IM0': ['IS', 'EU', 15],
    'IT9': ['IT9', 'EU', 15], 'IF9': ['IT9', 'EU', 15], 'IO9': ['IT9', 'EU', 15], 'IR9': ['IT9', 'EU', 15],
    'IG9': ['IG9', 'AF', 33], 'IH9': ['IG9', 'AF', 33],
    'LY': ['LY', 'EU', 15],
    'OE': ['OE', 'EU', 15],
    'OF': ['OH', 'EU', 15], 'OG': ['OH', 'EU', 15], 'OH': ['OH', 'EU', 15], 'OI': ['OH', 'EU', 15],
    'OF0': ['OH0', 'EU', 15], 'OG0': ['OH0', 'EU', 15], 'OH0': ['OH0', 'EU', 15],
    'OJ0': ['OJ0', 'EU', 15],
    'OK': ['OK', 'EU', 15], 'OL': ['OK', 'EU', 15],
    'OM': ['OM', 'EU', 15],
    'S5': ['S5', 'EU', 15],
    'SN': ['SP', 'EU', 15], 'SO': ['SP', 'EU', 15], 'SP': ['SP', 'EU', 15], 'SQ': ['SP', 'EU', 15],
    'SR': ['SP', 'EU', 15], 'HF': ['SP', 'EU', 15], '3Z': ['SP', 'EU', 15],
    'T7': ['T7', 'EU', 15],
    'TK': ['TK', 'EU', 15],
    'YL': ['YL', 'EU', 15],
    'YU': ['YU', 'EU', 15], 'YT': ['YU', 'EU', 15], 'YZ': ['YU', 'EU', 15],
    '4N': ['YU', 'EU', 15], '4O': ['4O', 'EU', 15],
    'Z3': ['Z3', 'EU', 15], 'Z6': ['Z6', 'EU', 15], 'ZA': ['ZA', 'EU', 15],
    '9A': ['9A', 'EU', 15], '9H': ['9H', 'EU', 15], '1A': ['1A', 'EU', 15],

    // Zone 16 EU (Russia EU, Ukraine, Belarus, Moldova)
    'ER': ['ER', 'EU', 16],
    'EU': ['EU', 'EU', 16], 'EV': ['EU', 'EU', 16], 'EW': ['EU', 'EU', 16],
    'EM': ['UR', 'EU', 16], 'EN': ['UR', 'EU', 16], 'EO': ['UR', 'EU', 16],
    'UR': ['UR', 'EU', 16], 'US': ['UR', 'EU', 16], 'UT': ['UR', 'EU', 16], 'UU': ['UR', 'EU', 16],
    'UV': ['UR', 'EU', 16], 'UW': ['UR', 'EU', 16], 'UX': ['UR', 'EU', 16], 'UY': ['UR', 'EU', 16],
    'UZ': ['UR', 'EU', 16], 'U5': ['UR', 'EU', 16],
    // Russia (resolved in detail by resolveRussia, defaults here)
    'R': ['UA', 'EU', 16], 'U': ['UA', 'EU', 16],
    'RA': ['UA', 'EU', 16], 'RB': ['UA', 'EU', 16], 'RC': ['UA', 'EU', 16], 'RD': ['UA', 'EU', 16],
    'RE': ['UA', 'EU', 16], 'RF': ['UA', 'EU', 16], 'RG': ['UA', 'EU', 16], 'RH': ['UA', 'EU', 16],
    'RI': ['UA', 'EU', 16], 'RJ': ['UA', 'EU', 16], 'RK': ['UA', 'EU', 16], 'RL': ['UA', 'EU', 16],
    'RM': ['UA', 'EU', 16], 'RN': ['UA', 'EU', 16], 'RO': ['UA', 'EU', 16], 'RP': ['UA', 'EU', 16],
    'RQ': ['UA', 'EU', 16], 'RR': ['UA', 'EU', 16], 'RS': ['UA', 'EU', 16], 'RT': ['UA', 'EU', 16],
    'RU': ['UA', 'EU', 16], 'RV': ['UA', 'EU', 16], 'RW': ['UA', 'EU', 16], 'RX': ['UA', 'EU', 16],
    'RY': ['UA', 'EU', 16], 'RZ': ['UA', 'EU', 16],
    'UA': ['UA', 'EU', 16], 'UB': ['UA', 'EU', 16], 'UC': ['UA', 'EU', 16], 'UD': ['UA', 'EU', 16],
    'UE': ['UA', 'EU', 16], 'UF': ['UA', 'EU', 16], 'UG': ['UA', 'EU', 16], 'UH': ['UA', 'EU', 16],
    'UI': ['UA', 'EU', 16],
    'UA2': ['UA2', 'EU', 15], 'RA2': ['UA2', 'EU', 15], 'RK2': ['UA2', 'EU', 15], 'RN2': ['UA2', 'EU', 15],
    'RU2': ['UA2', 'EU', 15], 'RV2': ['UA2', 'EU', 15], 'RW2': ['UA2', 'EU', 15], 'RX2': ['UA2', 'EU', 15],
    'RY2': ['UA2', 'EU', 15], 'RZ2': ['UA2', 'EU', 15], 'R2F': ['UA2', 'EU', 15], 'R2K': ['UA2', 'EU', 15],

    // Zone 20 EU (Balkans, Greece, Romania, Bulgaria) & Zone 40 Arctic EU
    'LZ': ['LZ', 'EU', 20],
    'SV': ['SV', 'EU', 20], 'SW': ['SV', 'EU', 20], 'SX': ['SV', 'EU', 20], 'SY': ['SV', 'EU', 20],
    'SZ': ['SV', 'EU', 20], 'J4': ['SV', 'EU', 20],
    'SV5': ['SV5', 'EU', 20], 'SX5': ['SV5', 'EU', 20], 'J45': ['SV5', 'EU', 20],
    'SV9': ['SV9', 'EU', 20], 'SX9': ['SV9', 'EU', 20], 'J49': ['SV9', 'EU', 20],
    'YO': ['YO', 'EU', 20], 'YP': ['YO', 'EU', 20], 'YQ': ['YO', 'EU', 20], 'YR': ['YO', 'EU', 20],
    'TA1': ['TA1', 'EU', 20], 'TB1': ['TA1', 'EU', 20], 'TC1': ['TA1', 'EU', 20], 'YM1': ['TA1', 'EU', 20],
    'JW': ['JW', 'EU', 40], 'JX': ['JX', 'EU', 40], 'TF': ['TF', 'EU', 40],

    // --- Asia (AS) ---
    'EX': ['EX', 'AS', 17], 'EY': ['EY', 'AS', 17], 'EZ': ['EZ', 'AS', 17],
    'UK': ['UK', 'AS', 17], 'UJ': ['UK', 'AS', 17], 'UL': ['UK', 'AS', 17], 'UM': ['UK', 'AS', 17],
    'UN': ['UN', 'AS', 17], 'UO': ['UN', 'AS', 17], 'UP': ['UN', 'AS', 17], 'UQ': ['UN', 'AS', 17],
    'TA': ['TA', 'AS', 20], 'TB': ['TA', 'AS', 20], 'TC': ['TA', 'AS', 20], 'YM': ['TA', 'AS', 20],
    '4X': ['4X', 'AS', 20], '4Z': ['4X', 'AS', 20],
    '5B': ['5B', 'AS', 20], 'C4': ['5B', 'AS', 20], 'H2': ['5B', 'AS', 20], 'P3': ['5B', 'AS', 20],
    'ZC4': ['ZC4', 'AS', 20],
    'JY': ['JY', 'AS', 20], 'OD': ['OD', 'AS', 20], 'YK': ['YK', 'AS', 20], 'E4': ['E4', 'AS', 20],
    '4J': ['4J', 'AS', 21], '4K': ['4J', 'AS', 21], '4L': ['4L', 'AS', 21], 'EK': ['EK', 'AS', 21],
    'A4': ['A4', 'AS', 21], 'A6': ['A6', 'AS', 21], 'A7': ['A7', 'AS', 21], 'A9': ['A9', 'AS', 21],
    'AP': ['AP', 'AS', 21], '6P': ['AP', 'AS', 21], '6Q': ['AP', 'AS', 21], '6R': ['AP', 'AS', 21], '6S': ['AP', 'AS', 21],
    'EP': ['EP', 'AS', 21], 'EQ': ['EP', 'AS', 21], '9B': ['EP', 'AS', 21], '9C': ['EP', 'AS', 21], '9D': ['EP', 'AS', 21],
    'HZ': ['HZ', 'AS', 21], '7Z': ['HZ', 'AS', 21], '8Z': ['HZ', 'AS', 21],
    'YA': ['YA', 'AS', 21], 'T6': ['YA', 'AS', 21],
    'YI': ['YI', 'AS', 21], 'HN': ['YI', 'AS', 21],
    '7O': ['7O', 'AS', 21], '9K': ['9K', 'AS', 21],
    'A5': ['A5', 'AS', 22], 'S2': ['S2', 'AS', 22], '4S': ['4S', 'AS', 22], '4P': ['4S', 'AS', 22],
    '4Q': ['4S', 'AS', 22], '4R': ['4S', 'AS', 22], '8Q': ['8Q', 'AS', 22], '9N': ['9N', 'AS', 22],
    'VU': ['VU', 'AS', 22], 'AT': ['VU', 'AS', 22], 'AU': ['VU', 'AS', 22], 'AV': ['VU', 'AS', 22],
    'AW': ['VU', 'AS', 22], 'VT': ['VU', 'AS', 22], 'VV': ['VU', 'AS', 22], 'VW': ['VU', 'AS', 22],
    '8T': ['VU', 'AS', 22], '8U': ['VU', 'AS', 22], '8V': ['VU', 'AS', 22], '8W': ['VU', 'AS', 22],
    '8X': ['VU', 'AS', 22], '8Y': ['VU', 'AS', 22],
    'VU4': ['VU4', 'AS', 26], 'VU7': ['VU7', 'AS', 22],
    'JT': ['JT', 'AS', 23], 'JU': ['JT', 'AS', 23], 'JV': ['JT', 'AS', 23],
    'B': ['BY', 'AS', 24],
    'BA': ['BY', 'AS', 24], 'BB': ['BY', 'AS', 24], 'BC': ['BY', 'AS', 24], 'BD': ['BY', 'AS', 24],
    'BE': ['BY', 'AS', 24], 'BF': ['BY', 'AS', 24], 'BG': ['BY', 'AS', 24], 'BH': ['BY', 'AS', 24],
    'BI': ['BY', 'AS', 24], 'BJ': ['BY', 'AS', 24], 'BK': ['BY', 'AS', 24], 'BL': ['BY', 'AS', 24],
    'BM': ['BV', 'AS', 24], 'BN': ['BV', 'AS', 24], 'BO': ['BV', 'AS', 24], 'BP': ['BV', 'AS', 24],
    'BQ': ['BV', 'AS', 24], 'BR': ['BY', 'AS', 24], 'BS': ['BY', 'AS', 24], 'BT': ['BY', 'AS', 24],
    'BU': ['BV', 'AS', 24], 'BV': ['BV', 'AS', 24], 'BW': ['BV', 'AS', 24], 'BX': ['BV', 'AS', 24],
    'BY': ['BY', 'AS', 24], 'BZ': ['BY', 'AS', 24], 'XS': ['BY', 'AS', 24], '3H': ['BY', 'AS', 24],
    'BS7': ['BS7', 'AS', 27], 'BV9P': ['BV9P', 'AS', 24],
    'VR': ['VR', 'AS', 24], 'VR2': ['VR', 'AS', 24], 'XX9': ['XX9', 'AS', 24],
    'HL': ['HL', 'AS', 25], 'DS': ['HL', 'AS', 25], 'DT': ['HL', 'AS', 25], '6K': ['HL', 'AS', 25],
    '6L': ['HL', 'AS', 25], '6M': ['HL', 'AS', 25], '6N': ['HL', 'AS', 25], 'D7': ['HL', 'AS', 25],
    'D8': ['HL', 'AS', 25], 'D9': ['HL', 'AS', 25],
    'P5': ['P5', 'AS', 25], 'HM': ['P5', 'AS', 25],
    'JA': ['JA', 'AS', 25], 'JB': ['JA', 'AS', 25], 'JC': ['JA', 'AS', 25], 'JD': ['JA', 'AS', 25],
    'JE': ['JA', 'AS', 25], 'JF': ['JA', 'AS', 25], 'JG': ['JA', 'AS', 25], 'JH': ['JA', 'AS', 25],
    'JI': ['JA', 'AS', 25], 'JJ': ['JA', 'AS', 25], 'JK': ['JA', 'AS', 25], 'JL': ['JA', 'AS', 25],
    'JM': ['JA', 'AS', 25], 'JN': ['JA', 'AS', 25], 'JO': ['JA', 'AS', 25], 'JP': ['JA', 'AS', 25],
    'JQ': ['JA', 'AS', 25], 'JR': ['JA', 'AS', 25], 'JS': ['JA', 'AS', 25],
    '7J': ['JA', 'AS', 25], '7K': ['JA', 'AS', 25], '7L': ['JA', 'AS', 25], '7M': ['JA', 'AS', 25], '7N': ['JA', 'AS', 25],
    '8J': ['JA', 'AS', 25], '8K': ['JA', 'AS', 25], '8L': ['JA', 'AS', 25], '8M': ['JA', 'AS', 25], '8N': ['JA', 'AS', 25],
    'JD1': ['JD/o', 'AS', 27],
    'HS': ['HS', 'AS', 26], 'E2': ['HS', 'AS', 26],
    'XU': ['XU', 'AS', 26], 'XV': ['3W', 'AS', 26], '3W': ['3W', 'AS', 26], 'XW': ['XW', 'AS', 26],
    'XZ': ['XZ', 'AS', 26], 'XY': ['XZ', 'AS', 26],
    '9M2': ['9M2', 'AS', 28], '9M4': ['9M2', 'AS', 28], '9W2': ['9M2', 'AS', 28],
    '9V': ['9V', 'AS', 28], 'S6': ['9V', 'AS', 28],

    // --- Oceania (OC) ---
    'DU': ['DU', 'OC', 27], 'DV': ['DU', 'OC', 27], 'DW': ['DU', 'OC', 27], 'DX': ['DU', 'OC', 27],
    'DY': ['DU', 'OC', 27], 'DZ': ['DU', 'OC', 27],
    '4D': ['DU', 'OC', 27], '4E': ['DU', 'OC', 27], '4F': ['DU', 'OC', 27], '4G': ['DU', 'OC', 27],
    '4H': ['DU', 'OC', 27], '4I': ['DU', 'OC', 27],
    'KC6': ['T8', 'OC', 27], 'T8': ['T8', 'OC', 27], 'V6': ['V6', 'OC', 27],
    '9M6': ['9M6', 'OC', 28], '9M8': ['9M6', 'OC', 28], '9W6': ['9M6', 'OC', 28], '9W8': ['9M6', 'OC', 28],
    'V8': ['V8', 'OC', 28], '4W': ['4W', 'OC', 28], 'P2': ['P2', 'OC', 28],
    'YB': ['YB', 'OC', 28], 'YC': ['YB', 'OC', 28], 'YD': ['YB', 'OC', 28], 'YE': ['YB', 'OC', 28],
    'YF': ['YB', 'OC', 28], 'YG': ['YB', 'OC', 28], 'YH': ['YB', 'OC', 28],
    '7A': ['YB', 'OC', 28], '7B': ['YB', 'OC', 28], '7C': ['YB', 'OC', 28], '7D': ['YB', 'OC', 28],
    '7E': ['YB', 'OC', 28], '7F': ['YB', 'OC', 28], '7G': ['YB', 'OC', 28], '7H': ['YB', 'OC', 28], '7I': ['YB', 'OC', 28],
    '8A': ['YB', 'OC', 28], '8B': ['YB', 'OC', 28], '8C': ['YB', 'OC', 28], '8D': ['YB', 'OC', 28],
    '8E': ['YB', 'OC', 28], '8F': ['YB', 'OC', 28], '8G': ['YB', 'OC', 28], '8H': ['YB', 'OC', 28], '8I': ['YB', 'OC', 28],
    'VK': ['VK', 'OC', 30], 'AX': ['VK', 'OC', 30], 'VH': ['VK', 'OC', 30], 'VI': ['VK', 'OC', 30],
    'VJ': ['VK', 'OC', 30], 'VL': ['VK', 'OC', 30], 'VM': ['VK', 'OC', 30], 'VN': ['VK', 'OC', 30], 'VZ': ['VK', 'OC', 30],
    'VK0': ['VK0M', 'OC', 30], 'VK9C': ['VK9C', 'OC', 29], 'VK9L': ['VK9L', 'OC', 30],
    'VK9M': ['VK9M', 'OC', 30], 'VK9N': ['VK9N', 'OC', 32], 'VK9W': ['VK9W', 'OC', 30], 'VK9X': ['VK9X', 'OC', 29],
    'H4': ['H4', 'OC', 28], 'H40': ['H40', 'OC', 32],
    'C2': ['C2', 'OC', 31], 'T2': ['T2', 'OC', 31], 'T30': ['T30', 'OC', 31], 'T31': ['T31', 'OC', 31],
    'T32': ['T32', 'OC', 31], 'T33': ['T33', 'OC', 31], 'V7': ['V7', 'OC', 31], 'ZK3': ['ZK3', 'OC', 31],
    'A3': ['A3', 'OC', 32], 'E5': ['E5/s', 'OC', 32], 'E6': ['E6', 'OC', 32], 'ZK1': ['E5/s', 'OC', 32],
    'ZK2': ['E6', 'OC', 32], 'FK': ['FK', 'OC', 32], 'FO': ['FO', 'OC', 32], 'FW': ['FW', 'OC', 32],
    'VP6': ['VP6', 'OC', 32], 'YJ': ['YJ', 'OC', 32], 'ZL': ['ZL', 'OC', 32], 'ZM': ['ZL', 'OC', 32],
    'ZL7': ['ZL7', 'OC', 32], 'ZL8': ['ZL8', 'OC', 32], 'ZL9': ['ZL9', 'OC', 32],
    '3D2': ['3D2', 'OC', 32], '5W': ['5W', 'OC', 32],

    // --- Africa (AF) ---
    'CN': ['CN', 'AF', 33], '5C': ['CN', 'AF', 33], '5D': ['CN', 'AF', 33], '5E': ['CN', 'AF', 33], '5F': ['CN', 'AF', 33], '5G': ['CN', 'AF', 33],
    '3V': ['3V', 'AF', 33], 'TS': ['3V', 'AF', 33],
    '7T': ['7X', 'AF', 33], '7U': ['7X', 'AF', 33], '7V': ['7X', 'AF', 33], '7W': ['7X', 'AF', 33],
    '7X': ['7X', 'AF', 33], '7Y': ['7X', 'AF', 33],
    '5A': ['5A', 'AF', 34], 'ST': ['ST', 'AF', 34], 'Z8': ['Z8', 'AF', 34],
    'SU': ['SU', 'AF', 34], 'SS': ['SU', 'AF', 34], '6A': ['SU', 'AF', 34], '6B': ['SU', 'AF', 34],
    'C5': ['C5', 'AF', 35], 'D4': ['D4', 'AF', 35], 'EL': ['EL', 'AF', 35], 'A8': ['EL', 'AF', 35],
    '5L': ['EL', 'AF', 35], '5M': ['EL', 'AF', 35], '6Z': ['EL', 'AF', 35],
    'J5': ['J5', 'AF', 35], 'TU': ['TU', 'AF', 35], 'TY': ['TY', 'AF', 35], 'TZ': ['TZ', 'AF', 35],
    'XT': ['XT', 'AF', 35], '3X': ['3X', 'AF', 35], '5N': ['5N', 'AF', 35], '5O': ['5N', 'AF', 35],
    '5T': ['5T', 'AF', 35], '5U': ['5U', 'AF', 35], '5V': ['5V', 'AF', 35], '6V': ['6W', 'AF', 35],
    '6W': ['6W', 'AF', 35], '9G': ['9G', 'AF', 35], '9L': ['9L', 'AF', 35],
    'S0': ['S0', 'AF', 33],
    'D2': ['D2', 'AF', 36], 'D3': ['D2', 'AF', 36], 'S9': ['S9', 'AF', 36], 'TJ': ['TJ', 'AF', 36],
    'TL': ['TL', 'AF', 36], 'TN': ['TN', 'AF', 36], 'TR': ['TR', 'AF', 36], 'TT': ['TT', 'AF', 36],
    'ZD7': ['ZD7', 'AF', 36], 'ZD8': ['ZD8', 'AF', 36], 'ZD9': ['ZD9', 'AF', 38],
    '3C': ['3C', 'AF', 36], '3C0': ['3C0', 'AF', 36], '9Q': ['9Q', 'AF', 36], '9R': ['9Q', 'AF', 36],
    '9S': ['9Q', 'AF', 36], '9T': ['9Q', 'AF', 36], '9U': ['9U', 'AF', 36], '9X': ['9X', 'AF', 36],
    'E3': ['E3', 'AF', 37], 'ET': ['ET', 'AF', 37], '9E': ['ET', 'AF', 37], '9F': ['ET', 'AF', 37],
    'J2': ['J2', 'AF', 37], 'T5': ['T5', 'AF', 37], '6O': ['T5', 'AF', 37],
    '5H': ['5H', 'AF', 37], '5I': ['5H', 'AF', 37], '5X': ['5X', 'AF', 37], '5Y': ['5Z', 'AF', 37],
    '5Z': ['5Z', 'AF', 37], '7Q': ['7Q', 'AF', 37], '9I': ['9J', 'AF', 36], '9J': ['9J', 'AF', 36],
    'C9': ['C9', 'AF', 37], 'C8': ['C9', 'AF', 37],
    'A2': ['A2', 'AF', 38], 'V5': ['V5', 'AF', 38], 'Z2': ['Z2', 'AF', 38],
    '3DA': ['3DA', 'AF', 38], '7P': ['7P', 'AF', 38],
    'ZS': ['ZS', 'AF', 38], 'ZR': ['ZS', 'AF', 38], 'ZT': ['ZS', 'AF', 38], 'ZU': ['ZS', 'AF', 38],
    'S4': ['ZS', 'AF', 38], 'S8': ['ZS', 'AF', 38], 'H5': ['ZS', 'AF', 38], 'ZS8': ['ZS8', 'AF', 38],
    'D6': ['D6', 'AF', 39], 'FH': ['FH', 'AF', 39], 'FR': ['FR', 'AF', 39], 'FT5W': ['FT/w', 'AF', 39],
    'FT5X': ['FT/x', 'AF', 39], 'FT5Z': ['FT/z', 'AF', 39], 'S7': ['S7', 'AF', 39],
    'VQ9': ['VQ9', 'AF', 39], '3B6': ['3B6', 'AF', 39], '3B7': ['3B6', 'AF', 39],
    '3B8': ['3B8', 'AF', 39], '3B9': ['3B9', 'AF', 39], '5R': ['5R', 'AF', 39], '5S': ['5R', 'AF', 39],
    '6X': ['5R', 'AF', 39],
}

/**
 * Normalize a CQ Zone input (1- or 2-digit number/string) to canonical 2-digit '01'..'40'.
 * Returns null if the input is not a valid CQ Zone (1..40).
 */
export function normalizeZone(raw) {
    if (raw === null || raw === undefined) return null
    const str = String(raw).trim()
    if (!/^\d{1,2}$/.test(str)) return null
    const n = parseInt(str, 10)
    if (n < 1 || n > 40) return null
    return String(n).padStart(2, '0')
}

/**
 * Map a CQ Zone (1..40) to its primary continent code.
 */
export function zoneToContinent(zone) {
    const z = typeof zone === 'number' ? zone : parseInt(String(zone), 10)
    return ZONE_CONTINENT[z] || 'EU'
}

/**
 * Normalize a callsign (including portable/stroke forms) for DXCC/Zone lookup.
 * Returns { lookupCall, areaDigitOverride }.
 */
export function normalizeCallForDxcc(rawCall) {
    if (!rawCall) return { lookupCall: '', areaDigitOverride: null }
    let call = String(rawCall).toUpperCase().trim()

    // Strip non-locating trailing suffixes repeatedly (e.g. 4X/OK1FIA/P -> 4X/OK1FIA)
    let prev
    do {
        prev = call
        call = call.replace(TRAILING_SUFFIX_RE, '')
    } while (call !== prev)

    call = call.replace(/^\/+|\/+$/g, '')

    let areaDigitOverride = null
    if (call.includes('/')) {
        const parts = call.split('/').filter(Boolean)
        if (parts.length === 2 && /^\d$/.test(parts[1])) {
            // Portable call-area digit (e.g. 7J1AQU/2, W6ABC/1, 3Z6AET/6)
            call = parts[0]
            areaDigitOverride = parts[1]
        } else if (parts.length >= 2) {
            // Portable prefix on left or right (e.g. F/DJ1TF, EA6/OH2BR, K1ABC/KH6)
            // Prefer the segment that is shorter; on ties prefer a segment without trailing suffix
            call = parts.reduce((best, cur) => {
                if (cur.length < best.length) return cur
                if (cur.length > best.length) return best
                return /\d$/.test(cur) || !/\d/.test(cur) ? cur : best
            })
        }
    }

    return { lookupCall: call, areaDigitOverride }
}

function getCallAreaDigit(call, override) {
    if (override !== null && override !== undefined) return override
    const m = call.match(/^[A-Z0-9]{1,2}?(\d)/)
    if (m) return m[1]
    const anyDigit = call.match(/(\d)/)
    return anyDigit ? anyDigit[1] : null
}

function getSuffixFirstLetter(call) {
    const m = call.match(/\d([A-Z])/)
    return m ? m[1] : ''
}

function refineMultiZone(call, dxcc, cont, defaultZone, areaOverride) {
    const digit = getCallAreaDigit(call, areaOverride)
    const suffix = getSuffixFirstLetter(call)

    // United States (mainland)
    if (dxcc === 'K') {
        if (digit === '6' || digit === '7') return { dxcc, cont, zone: 3 }
        if (digit === '5' || digit === '8' || digit === '9' || digit === '0') return { dxcc, cont, zone: 4 }
        return { dxcc, cont, zone: 5 }
    }

    // Canada
    if (dxcc === 'VE') {
        if (call.startsWith('VO2') || call.startsWith('VY0')) return { dxcc, cont, zone: 2 }
        if (call.startsWith('VO1') || call.startsWith('VY2')) return { dxcc, cont, zone: 5 }
        if (call.startsWith('VY1')) return { dxcc, cont, zone: 1 }
        if (digit === '1' || digit === '2' || digit === '9') return { dxcc, cont, zone: 5 }
        if (digit === '3' || digit === '4' || digit === '5' || digit === '6') return { dxcc, cont, zone: 4 }
        if (digit === '7') return { dxcc, cont, zone: 3 }
        if (digit === '8') return { dxcc, cont, zone: 1 }
        return { dxcc, cont, zone: 4 }
    }

    // Russia (EU vs Kaliningrad vs Asiatic Russia)
    if (dxcc === 'UA') {
        if (digit === '8' || digit === '9') {
            const z18 = 'HOPUVYZ'.includes(suffix)
            return { dxcc: 'UA9', cont: 'AS', zone: z18 ? 18 : 17 }
        }
        if (digit === '0') {
            const z18 = 'ABHOSTUWY'.includes(suffix)
            return { dxcc: 'UA9', cont: 'AS', zone: z18 ? 18 : 19 }
        }
        return { dxcc: 'UA', cont: 'EU', zone: 16 }
    }

    // China
    if (dxcc === 'BY') {
        if (digit === '0' || digit === '9') return { dxcc, cont, zone: 23 }
        return { dxcc, cont, zone: 24 }
    }

    // Australia
    if (dxcc === 'VK') {
        if (digit === '6' || digit === '8') return { dxcc, cont, zone: 29 }
        return { dxcc, cont, zone: 30 }
    }

    return { dxcc, cont, zone: defaultZone }
}

/**
 * Resolve an amateur radio callsign to { dxcc, cont, zone, known }.
 * `zone` is a canonical 2-digit string ('01'..'40').
 */
export function resolveCallsign(rawCall) {
    const { lookupCall, areaDigitOverride } = normalizeCallForDxcc(rawCall)
    if (!lookupCall) {
        return { dxcc: 'UNKNOWN', cont: 'EU', zone: '14', known: false }
    }

    // 1. Exact callsign exceptions
    if (EXACT_CALLS[lookupCall]) {
        const [dxcc, cont, zone] = EXACT_CALLS[lookupCall]
        return { dxcc, cont, zone: String(zone).padStart(2, '0'), known: true }
    }

    // 2. Special KG4 Guantanamo rule: KG4 + exactly 2 letters is Guantanamo Bay (NA/08)
    if (/^KG4[A-Z]{2}$/.test(lookupCall)) {
        return { dxcc: 'KG4', cont: 'NA', zone: '08', known: true }
    }

    // 3. Longest-prefix match (up to 4 chars)
    let matched = null
    const maxLen = Math.min(4, lookupCall.length)
    for (let len = maxLen; len >= 1; len--) {
        const prefix = lookupCall.slice(0, len)
        if (PREFIX_TABLE[prefix]) {
            matched = PREFIX_TABLE[prefix]
            break
        }
    }

    if (!matched) {
        return { dxcc: 'UNKNOWN', cont: 'EU', zone: '14', known: false }
    }

    const [baseDxcc, baseCont, baseZone] = matched
    const refined = refineMultiZone(lookupCall, baseDxcc, baseCont, baseZone, areaDigitOverride)
    return {
        dxcc: refined.dxcc,
        cont: refined.cont,
        zone: String(refined.zone).padStart(2, '0'),
        known: true,
    }
}

/**
 * Resolve the operator's own DXCC, Continent, and CQ Zone from `myCall` + optional `zoneOverride`.
 * If `myCall` cannot be matched, falls back to continent derived from `zoneOverride` (or EU/14).
 */
export function resolveOperator(myCall, zoneOverride) {
    const resolved = resolveCallsign(myCall)
    const validOverride = normalizeZone(zoneOverride)

    if (resolved.known) {
        return {
            dxcc: resolved.dxcc,
            cont: resolved.cont,
            zone: validOverride || resolved.zone,
            known: true,
        }
    }

    const zone = validOverride || '14'
    const fallbackDxcc = (myCall || 'UNKNOWN').toUpperCase().trim().slice(0, 4) || 'UNKNOWN'
    return {
        dxcc: fallbackDxcc,
        cont: zoneToContinent(zone),
        zone,
        known: false,
    }
}

/**
 * Official CQ WW DX (Single-Band) QSO point rules:
 *  - 0 pts: Same DXCC country (still earns Zone & Country multipliers)
 *  - 1 pt:  Different country, same continent (2 pts if operator is in North America)
 *  - 3 pts: Different continent
 */
export function calcCqwwPoints(myInfo, dxInfo) {
    if (!myInfo || !dxInfo) return 0
    if (myInfo.dxcc === dxInfo.dxcc) return 0
    if (myInfo.cont === dxInfo.cont) {
        return myInfo.cont === 'NA' ? 2 : 1
    }
    return 3
}

/**
 * Pure Single-Band CQ WW DX scoring engine (Raw & Verified).
 * Tracks QSO points, unique CQ Zones (01..40), unique DXCC Countries, and duplicates.
 * Same-country QSOs earn 0 points but still receive Zone & Country multiplier credit.
 */
export class CqwwScorer {
    constructor(myCall, myZone) {
        this.myInfo = resolveOperator(myCall, myZone)
        this.reset()
    }

    reset() {
        this.rawCalls = new Set()
        this.confCalls = new Set()
        this.rawPts = 0
        this.confPts = 0
        this.rawZones = new Set()
        this.rawCountries = new Set()
        this.confZones = new Set()
        this.confCountries = new Set()
    }

    logRaw(call, recvZone) {
        const upperCall = String(call || '').toUpperCase().trim()
        const dxInfo = resolveCallsign(upperCall)
        const normZone = normalizeZone(recvZone)

        if (this.rawCalls.has(upperCall)) {
            return {
                isDup: true,
                dxcc: dxInfo.dxcc,
                cont: dxInfo.cont,
                qsoPts: 0,
                zone: normZone,
            }
        }

        this.rawCalls.add(upperCall)
        const qsoPts = calcCqwwPoints(this.myInfo, dxInfo)
        this.rawPts += qsoPts
        if (dxInfo.dxcc && dxInfo.dxcc !== 'UNKNOWN') {
            this.rawCountries.add(dxInfo.dxcc)
        }
        if (normZone) {
            this.rawZones.add(normZone)
        }

        return {
            isDup: false,
            dxcc: dxInfo.dxcc,
            cont: dxInfo.cont,
            qsoPts,
            zone: normZone,
        }
    }

    confirmQso(call, confirmedZone, qsoPts, dxcc, isDup = false) {
        if (isDup) return
        const upperCall = String(call || '').toUpperCase().trim()
        if (this.confCalls.has(upperCall)) return

        this.confCalls.add(upperCall)
        this.confPts += (qsoPts || 0)
        if (dxcc && dxcc !== 'UNKNOWN') {
            this.confCountries.add(dxcc)
        }
        const normZone = normalizeZone(confirmedZone)
        if (normZone) {
            this.confZones.add(normZone)
        }
    }

    getSummary() {
        const rawZones = this.rawZones.size
        const rawCountries = this.rawCountries.size
        const confZones = this.confZones.size
        const confCountries = this.confCountries.size
        return {
            rawPts: this.rawPts,
            rawZones,
            rawCountries,
            rawScore: this.rawPts * (rawZones + rawCountries),
            confPts: this.confPts,
            confZones,
            confCountries,
            confScore: this.confPts * (confZones + confCountries),
        }
    }
}
