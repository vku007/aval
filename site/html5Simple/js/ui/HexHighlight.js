/**
 * HexHighlight
 * A back highlight stamped as a flat-top hex.
 * RADIUS and HEAT ease FROM → TO, pause DELAY, ease back when
 * CYCLING is on, pause GAP, then repeat. Hover parks on FROM.
 */
let HEX_HIGHLIGHT_SEQ = 0;

class HexHighlight extends UiHex {
    constructor(heatMap, options) {
        const opts = options || {};
        HEX_HIGHLIGHT_SEQ += 1;
        super(heatMap, Object.assign({}, opts, {
            name: opts.name || `HexHighlight ${HEX_HIGHLIGHT_SEQ}`
        }));
        this.kind = 'hex-highlight';
        this.channels = new HeatChannels(this.kind);
        if (this.emitter) {
            this.emitter.kind = 'hex-highlight';
        }
    }
}

this.HexHighlight = HexHighlight;
