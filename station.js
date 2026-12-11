import { Keyer } from "./keyer.js"
import { DEFAULT, RunMode, StationMessage, AudioMessage } from "./defaults.js"
import { normalizeZone } from "./dxcc.js"

let _Contest = null
let _Tst = null
export function _setContestRef(Contest, Tst) {
    _Contest = Contest
    _Tst = Tst
}


let GKeyer = new Keyer()


export class Station {
    static NEVER = Number.MAX_VALUE
    // States 
    static State = {
        Listening: 1,
        Copying: 2,
        PreparingToSend: 3,
        Sending: 4
    }

    static DefaultMessages = Object.freeze({
        CQ: 'CQ <my> TEST',
        NR: '<#>',
        TU: 'TU',
        MyCall: '<my>',
        HisCall: '@',
        B4: 'QSO B4',
        Qm: '?',
        Nil: 'NIL',
        R_NR: 'R <#>',
        R_NR2: 'R <#> <#>',
        DeMyCall1: 'DE <my>',
        DeMyCall2: 'DE <my> <my>',
        DeMyCallNr1: 'DE <my> <#>',
        DeMyCallNr2: 'DE <my> <my> <#>',
        NrQm: 'NR?',
        LongCQ: 'CQ CQ TEST <my> <my> TEST',
        Qrl: 'QRL?',
        Qrl2: 'QRL?   QRL?',
        Qsy: '<his>  QSY QSY',
        Agn: 'AGN',
    })

    static Messages = { ...Station.DefaultMessages }

    // Events
    static Event = {
        Timeout: 1,
        MsgSent: 2,
        MeStarted: 3,
        MeFinished: 4
    }


    constructor() {
        this._FBfo = 0
        this._dPhi = 0
        this.Wpm = 20
        this.Amplitude = 300000
        this._NrWithError = false
        this.MyCall = 'DJ1TF'
        this.HisCall = 'JJ1QPB'
        this.NR = 1
        this.RST = 599
        this._Msg = new Array()
        this.TimeOut = Station.NEVER
        GKeyer.rate = DEFAULT.RATE
        this.State = Station.State.Listening
        this._SendPos = 0
        this.done = false
        this.custom_messages = {}
        this.Messages = { ...Station.Messages, ...this.custom_messages }
        this.exchange1 = ''
        this.exchange_msg = ''
        this.All_DxData = []

        this.TX = false
        this.exchange1 = ''
        this.exchange2 = ''

    }

    get Bfo() {
        let result = this._FBfo
        this._FBfo = this._FBfo + this._dPhi
        if (this._FBfo > Math.PI * 2) this._FBfo -= Math.PI * 2
        return result
    }

    SendMsg(AMsg) {
        this.getExchange()
        if (!this._Envelope) this._Msg = new Array()
        if (AMsg === StationMessage.None) {
            this._State = State.Listening
            return
        }
        this._Msg.push(AMsg)
        const text = Station.Messages[AMsg]
        if (text) this.SendText(text)
    }

    SendText(AMsg) {
        AMsg = AMsg.replaceAll('<#>', this.composeExchange())
        AMsg = AMsg.replaceAll('<my>', this.MyCall)

        AMsg = AMsg.replaceAll('<1>', this.exchange1)

        if (this.MsgText) {
            this.MsgText += ' ' + AMsg
        } else { this.MsgText = AMsg }
        // post message to the transcript
        _Tst.post(
            {
                type: AudioMessage.transcript,
                data: `${this.MyCall.toUpperCase()}: ${this.MsgText.toUpperCase()}`,
            }
        )
        this.SendMorse(Keyer.Encode(this.MsgText))
    }

    generateEnvelope(AMorse) {
        GKeyer.Wpm = this.Wpm
        GKeyer.FarnsworthEffWpm = DEFAULT.FARNSWORTH ? DEFAULT.FARNSWORTH_EFF_WPM : 0
        GKeyer.MorseMsg = AMorse
        return GKeyer.GetEnvelope()
    }

    SendMorse(AMorse) {
        if (!this._Envelope) {
            this._SendPos = 0
            this._FBfo = 0
        }

        this._Envelope = this.generateEnvelope(AMorse)
        this.State = Station.State.Sending
        this.TimeOut = Station.NEVER
    }

    GetBlock() {
        if (!this._Envelope) {
            return null
        }
        let result = new Array()
        for (let i = 0; i < DEFAULT.BUFSIZE && this._SendPos + i < this._Envelope.length; i++) {
            result.push(this._Envelope[this._SendPos + i] * this.Amplitude)
        }
        // advance TX buffer
        this._SendPos += DEFAULT.BUFSIZE
        if (this._SendPos >= this._Envelope.length) this._Envelope = null
        return result
    }

    set Pitch(Value) {
        this._FPitch = Value
        this._dPhi = Math.PI * 2 * this._FPitch / DEFAULT.RATE
    }


    Tick() {
        // just finished sending
        if (this.State === Station.State.Sending && !this._Envelope) {
            this.MsgText = ''
            this.State = Station.State.Listening
            this.ProcessEvent(Station.Event.MsgSent)
        }
        // check timeout
        else if (this.State !== Station.State.Sending) {
            if (this.TimeOut > 0) this.TimeOut--
            if (this.TimeOut === 0) this.ProcessEvent(Station.Event.Timeout)
        }
    }


    composeExchange() {
        const contest = new _Contest()
        const activeContest = contest._conf && contest._conf.active_contest
        const exchange = activeContest && activeContest.exchange_msg

        if (!exchange || exchange === '<rst><nr>') return Station.NrAsText(this.RST, this.NR)
        let result = exchange
        const rst_txt = Station.RstAsText(this.RST)
        const nr_txt = Station.NrAsText(undefined, this.NR)
        result = result.replaceAll('<rst>', rst_txt)
        result = result.replaceAll('<nr>', nr_txt)
        if (this.exchange1) {
            const ex1 = (activeContest && activeContest.id === 'cqww')
                ? Station.ZoneAsText(this.exchange1, this._useZoneCutNumbers === true)
                : this.exchange1
            result = result.replaceAll('<1>', ex1)
        }
        if (this.exchange2) result = result.replaceAll('<2>', this.exchange2)
        return result
    }


    getExchange() {
        const contest = new _Contest()
        let exchange = contest._conf.active_contest.exchange
        let result = []
        exchange.forEach(ex => {
            switch (ex.id) {
                case 'rst':
                    result.push(String(this.RST ? this.RST : 599))
                    break
                case 'nr':
                    result.push(String(this.NR).padStart(this.NR > 999 ? 4 : 3, '0'))
                    break
                case 'exchange1':
                    if (ex.zone) {
                        result.push(normalizeZone(this.exchange1) || this.exchange1)
                    } else {
                        result.push(this.exchange1)
                    }
                    break
                case 'exchange2':
                    result.push(this.exchange2)
                    break
            }
        })
        return result
    }
    /*
        getExchange() {
            const contest = new Contest()
            let exchange = contest._conf.active_contest.exchange_msg
            if (!exchange) exchange = '<rst><nr>'
            //  "abcdeabcde".split(/(d)/)
            const split_ex = exchange.split(/(?=\<)/)
    
            let result = []
            split_ex.forEach(ex => {
                switch (ex) {
                    case '<rst>': result.push('599')
                        break
                    case '<1>': result.push(this.exchange1)
                        break
                    case '<2>': result.push(this.exchange2)
                        break
                    case '<nr>': result.push(String(this.NR).padStart(3, "0"))
                        break
                }
                result.push
            })
            return result
        }
    */

    static RstAsText(rst) {
        // convert rst to string
        let rst_str = rst.toString().padStart(3, '0')
        let result = `${rst_str}`
        result = result.replaceAll('599', '5NN')
        return result
    }

    static ZoneAsText(zone, cutNumbers = true) {
        const norm = normalizeZone(zone)
        if (!norm) return String(zone ?? '')
        if (!cutNumbers) return norm
        let result = norm
        if (Math.random() < 0.4) {
            result = result.replaceAll('0', 'O')
        } else if (Math.random() < 0.97) {
            result = result.replaceAll('0', 'T')
        }
        if (Math.random() < 0.97) {
            result = result.replaceAll('9', 'N')
        }
        return result
    }

    static NrAsText(rst, nr) {
        // convert rst to string
        let rst_str = ''
        if (rst !== undefined) rst_str = rst.toString().padStart(3, '0')
        // convert NR to string
        let nr_str = nr.toString().padStart(nr > 999 ? 4 : 3, '0')
        // return combination like: "599001" without space
        let result = `${rst_str}${nr_str}`
        // lids might cause errors.
        if (this._NrWithError) {
            let Idx = result.length - 1
            if (!/[2-7]/.test(result[Idx])) Idx--
            if (/[2-7]/.test(result[Idx])) {
                let code = result.charCodeAt(Idx)
                if (Math.random() < 0.5) code--; else code++

                result = result.substring(0, Idx) + String.fromCharCode(code) + result.substring(Idx + 1)
                result += `EEEEE ${nr_str}`
            }
        }
        // flip 599 in 5NN
        result = result.replaceAll('599', '5NN')
        // bare NR (no RST) is sent verbatim for contests like IARU VHF — do not mangle digits
        if (rst === undefined) return result
        if (DEFAULT.RUNMODE !== RunMode.Hst) {
            result = result.replaceAll('000', 'TTT')
            result = result.replaceAll('00', 'TT')
            if (Math.random() < 0.4) {
                result = result.replaceAll('0', 'O')
            } else if (Math.random() < 0.97) {
                result = result.replaceAll('0', 'T')
            }
            if (Math.random() < 0.97) {
                result = result.replaceAll('9', 'N')
            }
        }
        return result
    }

    isDone() {
        return this.done
    }


}
