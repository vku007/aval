/**
 * RoundHighlight
 * A back highlight stamped with UiRound's filled disk.
 * RADIUS and HEAT ease FROM → TO, pause DELAY, ease back when
 * CYCLING is on, pause GAP, then repeat. Hover parks on FROM.
 */
let ROUND_HIGHLIGHT_SEQ = 0;

class RoundHighlight extends UiRound {
    constructor(heatMap, options) {
        const opts = options || {};
        ROUND_HIGHLIGHT_SEQ += 1;
        super(heatMap, Object.assign({}, opts, {
            name: opts.name || `RoundHighlight ${ROUND_HIGHLIGHT_SEQ}`
        }));
        this.kind = 'round-highlight';
        this.channels = new HeatChannels(this.kind);
        if (this.emitter) {
            this.emitter.kind = 'round-highlight';
        }
    }
}

this.RoundHighlight = RoundHighlight;
