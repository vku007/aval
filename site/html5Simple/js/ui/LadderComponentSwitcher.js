/**
 * LadderComponentSwitcher
 * Invisible column of ladder panels. One of them is the table.
 * A press on a short panel makes that panel the table and the previous
 * table short. A press on the table does nothing.
 * Classic global.
 */
class LadderComponentSwitcher {
    constructor(scene, options) {
        const opts = options || {};
        this.scene = scene;
        this.gap = opts.gap == null ? 12 : opts.gap;
        this.onChange = opts.onChange;
        this.items = [];
        this.width = 0;
        this.height = 0;
        this.root = scene.add.container(0, 0);
    }

    add(component) {
        this.items.push(component);
        component.onPress = (panel) => this.press(panel);
        this.root.add(component.root);
        return component;
    }

    modes() {
        return this.items.map((item) => item.mode);
    }

    press(panel) {
        if (!panel || panel.mode === 'table') return;
        this.items.forEach((item) => {
            item.mode = item === panel ? 'table' : 'short';
        });
        if (typeof this.onChange === 'function') this.onChange();
    }

    layout() {
        let cursor = 0;
        let width = 0;
        this.items.forEach((item, index) => {
            if (index) cursor += this.gap;
            item.setPosition(0, cursor + item.height / 2);
            cursor += item.height;
            width = Math.max(width, item.width);
        });
        this.width = width;
        this.height = cursor;
        const shift = -cursor / 2;
        this.items.forEach((item) => {
            item.root.y += shift;
        });
    }

    setPosition(x, y) {
        this.root.setPosition(x, y);
    }
}
