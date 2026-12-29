/**
 * Build stamp for the menu footer.
 * Classic global. No Phaser.
 * File: resources/build.json, written by scripts/stamp-html5-build.sh at deploy.
 */

function html5BuildDate(iso) {
    if (!iso) {
        return '';
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
        return '';
    }
    const pad = (n) => String(n).padStart(2, '0');
    return date.getFullYear()
        + '-' + pad(date.getMonth() + 1)
        + '-' + pad(date.getDate())
        + ' ' + pad(date.getHours())
        + ':' + pad(date.getMinutes());
}

function html5BuildLine(info) {
    const version = info && info.version ? String(info.version) : 'local';
    const when = html5BuildDate(info && info.deployedAt);
    return when ? version + '  ·  ' + when : version;
}
