/**
 * SkinEditorLists
 * Scrolling rows for the skin editor tools: placed nodes, elements, composites.
 * Row height and gap match CompositeUIEditorToolsScene.createObjectsList.
 * Unselected rows use the createFileButton outline. The selected row is filled.
 */
class SkinEditorList {
    constructor(scene, bounds) {
        this.scene = scene;
        this.viewX = bounds.x;
        this.viewY = bounds.y;
        this.viewW = bounds.width;
        this.viewH = bounds.height;
        this.rowH = 36;
        this.gap = 4;
        this.rowW = Math.max(40, bounds.width - 12);
        this.scroll = 0;
        this.maxScroll = 0;
        this.contentH = 0;
        this.moved = false;
        this.drag = null;
        this.entries = [];
        this.rows = [];
        this.content = scene.add.container(this.viewX, this.viewY);
        const maskG = scene.make.graphics({ add: false });
        maskG.fillStyle(0xffffff, 1);
        maskG.fillRect(this.viewX, this.viewY, this.viewW, this.viewH);
        this.content.setMask(maskG.createGeometryMask());
        this.scrollGfx = scene.add.graphics();
        this.scrollGfx.setDepth(5);
    }

    contains(pointer) {
        if (!pointer) {
            return false;
        }
        const x = pointer.worldX;
        const y = pointer.worldY;
        return x >= this.viewX && x <= this.viewX + this.viewW
            && y >= this.viewY && y <= this.viewY + this.viewH;
    }

    onWheel(pointer, dy) {
        if (!this.contains(pointer)) {
            return;
        }
        if (pointer.event && typeof pointer.event.preventDefault === 'function') {
            pointer.event.preventDefault();
        }
        this.setScroll(this.scroll + dy);
    }

    onPointerDown(pointer) {
        if (!this.contains(pointer)) {
            return;
        }
        this.moved = false;
        this.drag = { y: pointer.y, scroll: this.scroll };
    }

    onPointerMove(pointer) {
        if (!this.drag || !pointer || !pointer.isDown) {
            return;
        }
        const dy = this.drag.y - pointer.y;
        if (Math.abs(dy) > 6) {
            this.moved = true;
            this.setScroll(this.drag.scroll + dy);
        }
    }

    onPointerUp() {
        this.drag = null;
    }

    setEntries(entries) {
        this.entries = entries || [];
        this.rebuild();
    }

    setName(index, name) {
        const row = this.rows[index];
        if (!row || !row.placed) {
            return;
        }
        row.entryName = name;
        row.buttonText.setText(skinListRowTitle(row));
    }

    setScroll(scroll) {
        this.scroll = Phaser.Math.Clamp(scroll, 0, this.maxScroll);
        this.content.y = this.viewY - this.scroll;
        this.syncInput();
        this.redrawScrollbar();
    }

    rebuild() {
        this.content.removeAll(true);
        const entries = this.entries;
        this.rows = entries.map((entry, index) => {
            const row = this.createRow(entry, index);
            this.content.add(row);
            return row;
        });
        const count = entries.length;
        this.contentH = count === 0 ? 0 : count * this.rowH + (count - 1) * this.gap;
        this.maxScroll = Math.max(0, this.contentH - this.viewH);
        pruneSkinEditorInput(this.scene);
        this.setScroll(this.scroll);
    }

    createRow(entry, index) {
        const scene = this.scene;
        const list = this;
        const rowH = this.rowH;
        const rowW = this.rowW;
        const y = index * (rowH + this.gap) + rowH / 2;
        const row = scene.add.container(rowW / 2, y);
        const bg = scene.add.graphics();
        const text = scene.add.text(-rowW / 2 + 8, 0, '', {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0.5);
        row.add([bg, text]);
        row.buttonBg = bg;
        row.buttonText = text;
        row.rowWidth = rowW;
        row.rowHeight = rowH;
        row.placed = !!entry.placed;
        row.entryLabel = entry.label || '';
        row.entryName = entry.name;
        row.buttonText.setText(skinListRowTitle(row));
        let copyBtn = null;
        if (entry.onCopy) {
            copyBtn = this.createCopy(rowW, () => {
                if (list.moved) {
                    return;
                }
                entry.onCopy();
            });
            row.add(copyBtn);
        }
        let deleteBtn = null;
        if (entry.onDelete) {
            deleteBtn = this.createDelete(rowW, () => {
                if (list.moved) {
                    return;
                }
                entry.onDelete();
            });
            row.add(deleteBtn);
        }
        row.copyBtn = copyBtn;
        row.deleteBtn = deleteBtn;
        const hitW = entry.onDelete ? rowW - 84 : rowW;
        const hit = new Phaser.Geom.Rectangle(-rowW / 2, -rowH / 2, hitW, rowH);
        row.setInteractive(hit, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        row.on('pointerup', () => {
            if (list.moved) {
                return;
            }
            if (entry.onSelect) {
                entry.onSelect();
            }
        });
        this.paintRow(row, !!entry.selected);
        return row;
    }

    createCopy(rowW, onClick) {
        const scene = this.scene;
        const btn = scene.add.container(rowW / 2 - 58, 0);
        const text = scene.add.text(0, 0, 'COPY', {
            font: `${UI.small}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);
        btn.add(text);
        btn.buttonText = text;
        const hit = new Phaser.Geom.Rectangle(-22, -14, 44, 28);
        btn.setInteractive(hit, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        btn.on('pointerup', () => onClick());
        return btn;
    }

    createDelete(rowW, onClick) {
        const scene = this.scene;
        const btn = scene.add.container(rowW / 2 - 16, 0);
        const text = scene.add.text(0, 0, '×', {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);
        btn.add(text);
        btn.buttonText = text;
        const hit = new Phaser.Geom.Rectangle(-14, -14, 28, 28);
        btn.setInteractive(hit, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        btn.on('pointerup', () => onClick());
        return btn;
    }

    paintRow(row, selected) {
        const w = row.rowWidth;
        const h = row.rowHeight;
        const bg = row.buttonBg;
        bg.clear();
        if (selected) {
            bg.fillStyle(0x000000, 1);
            bg.fillRect(-w / 2, -h / 2, w, h);
            row.buttonText.setColor('#ffffff');
            if (row.copyBtn && row.copyBtn.buttonText) {
                row.copyBtn.buttonText.setColor('#ffffff');
            }
            if (row.deleteBtn && row.deleteBtn.buttonText) {
                row.deleteBtn.buttonText.setColor('#ffffff');
            }
            return;
        }
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(-w / 2, -h / 2, w, h);
        row.buttonText.setColor('#000000');
        if (row.copyBtn && row.copyBtn.buttonText) {
            row.copyBtn.buttonText.setColor('#000000');
        }
        if (row.deleteBtn && row.deleteBtn.buttonText) {
            row.deleteBtn.buttonText.setColor('#000000');
        }
    }

    syncInput() {
        const viewTop = this.viewY;
        const viewBottom = this.viewY + this.viewH;
        this.rows.forEach((row) => {
            const center = this.content.y + row.y;
            const top = center - row.rowHeight / 2;
            const bottom = center + row.rowHeight / 2;
            const visible = bottom > viewTop && top < viewBottom;
            if (row.input) {
                row.input.enabled = visible;
            }
            if (row.copyBtn && row.copyBtn.input) {
                row.copyBtn.input.enabled = visible;
            }
            if (row.deleteBtn && row.deleteBtn.input) {
                row.deleteBtn.input.enabled = visible;
            }
        });
    }

    redrawScrollbar() {
        const gfx = this.scrollGfx;
        if (!gfx) {
            return;
        }
        gfx.clear();
        if (this.maxScroll <= 0) {
            return;
        }
        const trackX = this.viewX + this.viewW - 4;
        const trackY = this.viewY;
        const trackH = this.viewH;
        gfx.fillStyle(0xdddddd, 1);
        gfx.fillRect(trackX, trackY, 3, trackH);
        const thumbH = Math.max(24, trackH * (this.viewH / Math.max(this.contentH, 1)));
        const travel = trackH - thumbH;
        const thumbY = trackY + (this.scroll / this.maxScroll) * travel;
        gfx.fillStyle(0x000000, 1);
        gfx.fillRect(trackX, thumbY, 3, thumbH);
    }
}

function skinListRowTitle(row) {
    if (row.placed) {
        const name = row.entryName == null ? '' : row.entryName;
        return row.entryLabel + '  ' + name;
    }
    return row.entryLabel;
}

/**
 * Scrolls an existing prop editor's tab bodies inside a fixed window.
 * Tab buttons stay put. Rows move, and a mask keeps them off BACK.
 */
class SkinEditorScroll {
    constructor(scene, bounds) {
        this.scene = scene;
        this.viewX = bounds.x;
        this.viewY = bounds.y;
        this.viewW = bounds.width;
        this.viewH = bounds.height;
        this.scroll = 0;
        this.maxScroll = 0;
        this.contentH = 0;
        this.moved = false;
        this.drag = null;
        this.bodies = [];
        this.editor = null;
        this.rowH = 32;
        const maskG = scene.make.graphics({ add: false });
        maskG.fillStyle(0xffffff, 1);
        maskG.fillRect(this.viewX, this.viewY, this.viewW, this.viewH);
        this.mask = maskG.createGeometryMask();
        this.scrollGfx = scene.add.graphics();
        this.scrollGfx.setDepth(35);
    }

    contains(pointer) {
        if (!pointer) {
            return false;
        }
        const x = pointer.worldX;
        const y = pointer.worldY;
        return x >= this.viewX && x <= this.viewX + this.viewW
            && y >= this.viewY && y <= this.viewY + this.viewH;
    }

    onWheel(pointer, dy) {
        if (!this.contains(pointer)) {
            return;
        }
        if (pointer.event && typeof pointer.event.preventDefault === 'function') {
            pointer.event.preventDefault();
        }
        this.setScroll(this.scroll + dy);
    }

    onPointerDown(pointer) {
        if (!this.contains(pointer)) {
            return;
        }
        this.moved = false;
        this.drag = { y: pointer.y, scroll: this.scroll };
    }

    onPointerMove(pointer) {
        if (!this.drag || !pointer || !pointer.isDown) {
            return;
        }
        const dy = this.drag.y - pointer.y;
        if (Math.abs(dy) > 6) {
            this.moved = true;
            this.setScroll(this.drag.scroll + dy);
        }
    }

    onPointerUp() {
        this.drag = null;
    }

    attach(editor) {
        this.editor = editor;
        this.bodies = Object.keys(editor.tabBodies).map((id) => editor.tabBodies[id]);
        this.bodies.forEach((body) => {
            if (body && body.setMask) {
                body.setMask(this.mask);
            }
        });
        const scroll = this;
        const original = editor.setTab.bind(editor);
        editor.setTab = function (tab) {
            original(tab);
            scroll.followTab(true);
        };
        this.followTab(true);
    }

    followTab(reset) {
        const editor = this.editor;
        if (!editor) {
            return;
        }
        const tab = (editor.tabs || []).filter((entry) => entry.id === editor.activeTab)[0];
        const rows = tab && tab.rows ? tab.rows.length : 0;
        this.contentH = rows * this.rowH;
        this.maxScroll = Math.max(0, this.contentH - this.viewH);
        this.setScroll(reset ? 0 : this.scroll);
    }

    setScroll(scroll) {
        this.scroll = Phaser.Math.Clamp(scroll, 0, this.maxScroll);
        this.bodies.forEach((body) => {
            if (body) {
                body.y = -this.scroll;
            }
        });
        this.syncInput();
        this.redrawScrollbar();
    }

    syncInput() {
        const editor = this.editor;
        const activeId = editor ? editor.activeTab : null;
        this.bodies.forEach((body) => {
            const active = !!(editor && editor.tabBodies[activeId] === body && body.visible);
            this.syncTree(body, active);
        });
    }

    syncTree(node, active) {
        if (!node) {
            return;
        }
        if (node.input) {
            node.input.enabled = active && this.fullyInside(node);
        }
        if (node.list) {
            node.list.forEach((child) => this.syncTree(child, active));
        }
    }

    fullyInside(node) {
        if (!node.getBounds) {
            return false;
        }
        const bounds = node.getBounds();
        return bounds.y >= this.viewY - 0.5
            && bounds.bottom <= this.viewY + this.viewH + 0.5;
    }

    redrawScrollbar() {
        const gfx = this.scrollGfx;
        if (!gfx) {
            return;
        }
        gfx.clear();
        if (this.maxScroll <= 0) {
            return;
        }
        const trackX = this.viewX + this.viewW - 4;
        const trackY = this.viewY;
        const trackH = this.viewH;
        gfx.fillStyle(0xdddddd, 1);
        gfx.fillRect(trackX, trackY, 3, trackH);
        const thumbH = Math.max(24, trackH * (this.viewH / Math.max(this.contentH, 1)));
        const travel = Math.max(0, trackH - thumbH);
        const thumbY = trackY + (this.maxScroll > 0 ? (this.scroll / this.maxScroll) * travel : 0);
        gfx.fillStyle(0x000000, 1);
        gfx.fillRect(trackX, thumbY, 3, thumbH);
    }

    destroy() {
        this.bodies.forEach((body) => {
            if (body && body.clearMask) {
                body.clearMask(false);
            }
        });
        this.bodies = [];
        this.editor = null;
        if (this.mask && typeof this.mask.destroy === 'function') {
            this.mask.destroy();
        }
        this.mask = null;
        if (this.scrollGfx) {
            this.scrollGfx.destroy();
            this.scrollGfx = null;
        }
    }
}

function skinEditorTabs(factory, type, object) {
    const entry = typeof skinPaletteEntry === 'function' ? skinPaletteEntry(factory, type) : null;
    if (entry && Array.isArray(entry.tabs)) {
        return entry.tabs;
    }
    const tabs = object && object.constructor && object.constructor.PROP_TABS;
    return Array.isArray(tabs) ? tabs : [];
}

function pruneSkinEditorInput(scene) {
    const list = scene && scene.input && scene.input._list;
    if (!list) {
        return;
    }
    for (let index = list.length - 1; index >= 0; index -= 1) {
        const obj = list[index];
        if (!obj || !obj.scene || !obj.input) {
            list.splice(index, 1);
        }
    }
}
