/* Marleybop theme engine for Proxmox VE: browser helper.
 *
 * 1. Applies the per-browser options (accent, corners, density, font) as CSS variables.
 * 2. Recolours the RRD charts, whose series colours are hard-coded in pvemanagerlib.js.
 * 3. Replaces the one-dropdown "Color Theme" dialog with a picker: theme cards with a live
 *    preview, plus the options. If anything in it fails, the stock dialog opens instead.
 * 4. Shows temperatures and fan speeds on the node Summary when the node provides them
 *    ("pvetheme sensors on"). This part works with any theme.
 * 5. Puts the node's own logo and title in the page header ("pvetheme logo" / "pvetheme title"),
 *    with the Proxmox version kept beside the title. This part works with any theme too.
 *
 * Parts 1 and 2 do nothing unless one of this engine's themes is active (it sets --mb-theme).
 * install.sh prepends "window.MarleybopThemes = {version, themes}" to this file.
 */
(function () {
    // no 'use strict' here: ExtJS's callParent() finds its caller through function.caller
    if (!window.Ext || !window.getComputedStyle) {
        return;
    }
    var MB = window.MarleybopThemes || { version: '0', themes: [], defaults: {} };
    var STORE_KEY = 'marleybop-theme-options';
    var root = document.documentElement;

    var css = function (name) {
        return getComputedStyle(root).getPropertyValue(name).trim();
    };
    var active = function () {
        return css('--mb-theme') !== '';
    };
    var themeByKey = function (key) {
        for (var i = 0; i < MB.themes.length; i++) {
            if (MB.themes[i].key === key) {
                return MB.themes[i];
            }
        }
        return null;
    };

    /* ---------- options ---------------------------------------------------- */

    var FONTS = {
        inter: null, // the theme's own
        system: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
        mono: '"Marleybop Mono", "JetBrains Mono", ui-monospace, "Cascadia Mono", Consolas, monospace',
    };
    var RADII = { sharp: ['0px', '0px'], soft: ['4px', '8px'], round: ['8px', '12px'] };

    // the node's starting options (pvetheme options ...), which a browser's own choices override
    var nodeDefaults = function () {
        return Ext.apply({}, MB.defaults || {});
    };
    var loadOptions = function () {
        var own = {};
        try {
            var o = JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}');
            own = o && typeof o === 'object' ? o : {};
        } catch (e) {
            own = {};
        }
        return Ext.apply(nodeDefaults(), own);
    };
    var saveOptions = function (o) {
        try {
            window.localStorage.setItem(STORE_KEY, JSON.stringify(o));
        } catch (e) {
            /* private mode: options last for this page only */
        }
    };
    var validHex = function (v) {
        return typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);
    };
    // black or white, whichever reads better on the colour
    var onColour = function (hex) {
        var h = hex.replace('#', '');
        if (h.length === 3) {
            h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        }
        var lin = function (i) {
            var c = parseInt(h.substr(i, 2), 16) / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        var L = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
        return L > 0.4 ? '#16181b' : '#ffffff';
    };
    var setVar = function (name, value) {
        if (value === null || value === undefined || value === '') {
            root.style.removeProperty(name);
        } else {
            root.style.setProperty(name, value);
        }
    };
    // The Proxmox logo is an <img> of a two-colour SVG, which CSS cannot recolour. With the
    // "accent" option a copy of it is put inline instead: the X takes the accent colour, the
    // lettering the theme's text colour. Turning the option off shows the original image again.
    // Branding ("pvetheme logo" / "pvetheme title", or the upload in the picker) applies with every
    // theme, Proxmox's own too. It lives in marleybop-brand.js on the node, fetched fresh on every
    // page load so a change reaches everyone at once; the last copy is kept in this browser so the
    // header can be painted straight away. The logo is only ever shown as an <img>.
    var BRAND_KEY = 'marleybop-brand';
    var brandLogo = '';
    var brandTitle = '';
    var brandUpload = false; // "pvetheme upload on": the picker may offer the upload
    var setBrand = function (b) {
        b = b && typeof b === 'object' ? b : {};
        brandUpload = b.upload === true;
        brandLogo = typeof b.logo === 'string' && /^marleybop-userlogo\.(svg|png)(\?v=\d+)?$/.test(b.logo)
            ? '/pwt/themes/' + b.logo : '';
        brandTitle = typeof b.title === 'string' ? b.title.slice(0, 40) : '';
    };
    try {
        setBrand(JSON.parse(window.localStorage.getItem(BRAND_KEY) || '{}'));
    } catch (e) {
        setBrand({});
    }
    var paintBrandLogo = function () {
        Ext.Array.each(document.querySelectorAll('img[src*="proxmox_logo.svg"], img[data-mb-src]'), function (img) {
            var box = img.parentNode;
            if (!brandLogo) {
                // branding removed: back to the Proxmox logo and its link
                if (img.hasAttribute('data-mb-src')) {
                    img.setAttribute('src', img.getAttribute('data-mb-src'));
                    img.removeAttribute('data-mb-src');
                    img.setAttribute('alt', 'Proxmox');
                    img.style.width = '';
                    img.style.height = '';
                    img.style.filter = '';
                    if (box && box.hasAttribute('data-mb-href')) {
                        box.setAttribute('href', box.getAttribute('data-mb-href'));
                        box.setAttribute('target', '_blank');
                        box.removeAttribute('data-mb-href');
                    }
                }
                return;
            }
            var cur = box.querySelector('svg.mb-logo');
            if (cur) {
                box.removeChild(cur);
            }
            if (!img.hasAttribute('data-mb-src')) {
                img.setAttribute('data-mb-src', img.getAttribute('src'));
            }
            img.style.display = '';
            // the stock logo component sizes its link, not the image: fit ours inside that box
            // (the upload is drawn at twice the header size, for high-DPI screens)
            img.style.width = (box && box.clientWidth ? box.clientWidth : 172) + 'px';
            img.style.height = (box && box.clientHeight ? box.clientHeight : 30) + 'px';
            img.style.objectFit = 'contain';
            img.style.objectPosition = 'left center';
            // dark themes invert the logo image (the stock logo is drawn for light backgrounds): show ours as it is
            img.style.filter = 'none';
            img.setAttribute('src', brandLogo);
            img.setAttribute('alt', brandTitle || 'Logo');
            // the stock logo links to proxmox.com
            if (box && box.tagName === 'A' && box.hasAttribute('href')) {
                box.setAttribute('data-mb-href', box.getAttribute('href'));
                box.removeAttribute('href');
                box.removeAttribute('target');
            }
        });
    };
    // "Acme Cloud  PVE 9.1.1" in place of "Virtual Environment 9.1.1"; false when there is no title
    var paintVersionInfo = function (ui) {
        ui = ui || (window.Ext && Ext.getCmp && Ext.getCmp('versioninfo'));
        if (!ui || !ui.update) {
            return false;
        }
        var v = window.PVE && PVE.VersionInfo ? PVE.VersionInfo.version : '';
        if (!brandTitle) {
            if (ui.mbBranded) {
                ui.mbBranded = false;
                ui.update('Virtual Environment' + (v ? ' ' + Ext.String.htmlEncode(v) : ''));
            }
            return false;
        }
        ui.mbBranded = true;
        ui.update('<span style="font-weight:600">' + Ext.String.htmlEncode(brandTitle) + '</span>' +
            (v ? '<span style="font-size:11px;opacity:.65;margin-left:8px;letter-spacing:.02em">PVE ' + Ext.String.htmlEncode(v) + '</span>' : ''));
        if (ui.updateLayout) {
            ui.updateLayout();
        }
        return true;
    };
    var tabTitleStock = '';
    var paintTabTitle = function () {
        if (brandTitle && /Proxmox Virtual Environment/.test(document.title)) {
            tabTitleStock = document.title;
            document.title = document.title.replace(/Proxmox Virtual Environment/g, brandTitle);
        } else if (!brandTitle && tabTitleStock) {
            document.title = tabTitleStock;
            tabTitleStock = '';
        }
    };
    var paintBrand = function () {
        paintLogo(loadOptions().logo === 'accent');
        paintVersionInfo();
        paintTabTitle();
    };
    // fetch the node's current branding; repaint when it differs from the copy painted first
    var refreshBrand = function (done) {
        if (!window.fetch) {
            return;
        }
        window.fetch('/pwt/themes/marleybop-brand.js?_=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
            .then(function (r) {
                return r.ok ? r.text() : '{}';
            })
            .then(function (text) {
                var b;
                try {
                    b = JSON.parse(text);
                } catch (e) {
                    b = {};
                }
                var before = brandLogo + '|' + brandTitle;
                setBrand(b);
                try {
                    window.localStorage.setItem(BRAND_KEY, JSON.stringify(b));
                } catch (e) {
                    /* private mode */
                }
                if (before !== brandLogo + '|' + brandTitle && window.Ext && Ext.isReady) {
                    paintBrand();
                }
                if (done) {
                    done(b);
                }
            })
            .catch(function () {
                /* keep what was painted */
            });
    };

    var logoCache = {};
    var logoWanted = false;
    var paintLogo = function (on) {
        // a node logo replaces the Proxmox one; with none, this puts the Proxmox one back if needed
        paintBrandLogo();
        if (brandLogo) {
            return;
        }
        logoWanted = !!on && active();
        Ext.Array.each(document.querySelectorAll('img[src*="proxmox_logo.svg"]'), function (img) {
            var box = img.parentNode;
            var cur = box.querySelector('svg.mb-logo');
            if (!logoWanted) {
                if (cur) {
                    box.removeChild(cur);
                }
                img.style.display = '';
                return;
            }
            if (cur) {
                return;
            }
            var src = img.getAttribute('src');
            var place = function (text) {
                if (!logoWanted || box.querySelector('svg.mb-logo')) {
                    return;
                }
                var svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
                if (!svg || String(svg.nodeName).toLowerCase() !== 'svg') {
                    return;
                }
                Ext.Array.each(svg.querySelectorAll('script, style, foreignObject'), function (n) {
                    n.parentNode.removeChild(n);
                });
                var st = document.createElementNS('http://www.w3.org/2000/svg', 'style');
                st.textContent = 'svg.mb-logo path{fill:var(--mb-text)}svg.mb-logo .st0{fill:var(--mb-accent)}';
                svg.insertBefore(st, svg.firstChild);
                svg.setAttribute('class', 'mb-logo');
                svg.setAttribute('width', img.width || 200);
                svg.setAttribute('height', img.height || 35);
                svg.setAttribute('role', 'img');
                svg.setAttribute('aria-label', img.getAttribute('alt') || 'Proxmox');
                svg.style.display = 'block';
                box.insertBefore(document.importNode(svg, true), img);
                img.style.display = 'none';
            };
            if (logoCache[src]) {
                place(logoCache[src]);
            } else if (window.fetch) {
                window.fetch(src).then(function (r) {
                    return r.ok ? r.text() : Promise.reject();
                }).then(function (text) {
                    logoCache[src] = text;
                    place(text);
                }).catch(function () {
                    /* the original image stays */
                });
            }
        });
    };

    // themeKey: the theme the options are shown on (for whether "selected" follows the accent)
    var applyOptions = function (o, themeKey) {
        o = o || {};
        var accent = validHex(o.accent) ? o.accent : null;
        setVar('--mb-accent', accent);
        setVar('--mb-on-accent', accent ? onColour(accent) : null);
        var t = themeByKey(themeKey === '__default__' || !themeKey ? MB.def : themeKey);
        if (t && t.mode === 'auto') {
            t = themeByKey(window.matchMedia('(prefers-color-scheme: dark)').matches ? t.dark : t.light);
        }
        // themes whose selected tab uses the accent keep doing so with a custom accent
        var follows = accent && t && t.sel && t.accent && t.sel.toLowerCase() === t.accent.toLowerCase();
        setVar('--mb-sel', follows ? accent : null);
        setVar('--mb-on-sel', follows ? onColour(accent) : null);
        var r = RADII[o.radius];
        setVar('--mb-radius', r ? r[0] : null);
        setVar('--mb-radius-lg', r ? r[1] : null);
        var font = null;
        if (o.font === 'custom' && typeof o.fontName === 'string' && /^[\w .-]{1,60}$/.test(o.fontName)) {
            font = '"' + o.fontName + '", ' + FONTS.system;
        } else if (FONTS[o.font]) {
            font = FONTS[o.font];
        }
        setVar('--mb-font', font);
        if (o.density === 'compact') {
            root.setAttribute('data-mb-density', 'compact');
        } else {
            root.removeAttribute('data-mb-density');
        }
        paintLogo(o.logo === 'accent');
    };

    var currentKey = function () {
        var m = document.cookie.match(/(?:^|;\s*)PVEThemeCookie=([^;]*)/);
        return m ? decodeURIComponent(m[1]) : '';
    };
    applyOptions(loadOptions(), currentKey() || css('--mb-theme'));

    /* ---------- charts ----------------------------------------------------- */

    // stock series colour -> slot in the theme's chart palette (--mb-chart-N)
    var slots = {
        '#94ae0a': 1, '#115fa6': 2, '#c4c0c0': 3, '#24ad9a': 4, '#bbde0d': 5,
        '#ffd13e': 1, '#a61120': 2, '#cfcfcf': 6, '#3892d4': 3, '#21bf4b': 4, '#ffcc00': 5, '#ff6c59': 2,
    };
    var remap = function (colors) {
        var pal = [];
        for (var i = 1; i <= 6; i++) {
            pal.push(css('--mb-chart-' + i));
        }
        return colors.map(function (c, n) {
            var slot = slots[String(c).toLowerCase()];
            return (slot && pal[slot - 1]) || pal[n % pal.length] || c;
        });
    };

    /* ---------- the Color Theme dialog ------------------------------------- */

    var STOCK_CARDS = {
        __default__: { title: 'Proxmox default (auto)', mode: 'auto', lightT: { bg: '#f5f5f5', surface: '#ffffff', border: '#cfcfcf', text: '#000000', muted: '#666666', accent: '#3892d4' }, darkT: { bg: '#1a1a1a', surface: '#262626', border: '#404040', text: '#f2f2f2', muted: '#8c8c8c', accent: '#0060a4' } },
        crisp: { bg: '#f5f5f5', surface: '#ffffff', border: '#cfcfcf', text: '#000000', muted: '#666666', accent: '#3892d4' },
        'proxmox-dark': { bg: '#1a1a1a', surface: '#262626', border: '#404040', text: '#f2f2f2', muted: '#8c8c8c', accent: '#0060a4' },
    };
    var ACCENTS = ['#c8452a', '#e2683f', '#d79921', '#6db04a', '#2aa198', '#3b82f6', '#5e81ac', '#8b5cf6', '#d6589f', '#8c9198'];

    var esc = function (s) {
        return Ext.String.htmlEncode(String(s));
    };
    var half = function (t) {
        return (
            '<div class="mb-card-page" style="background:' + t.bg + '">' +
            '<div class="mb-card-panel" style="background:' + t.surface + ';border-color:' + t.border + '">' +
            '<i style="background:' + t.text + ';width:58%"></i>' +
            '<i style="background:' + t.muted + ';width:80%"></i>' +
            '<i style="background:' + t.muted + ';width:44%"></i>' +
            '<b style="background:' + t.accent + '"></b>' +
            '</div></div>'
        );
    };
    var cardHtml = function (rec) {
        var inner;
        if (rec.lightT && rec.darkT) {
            inner = '<div class="mb-card-split">' + half(rec.lightT) + half(rec.darkT) + '</div>';
        } else if (rec.bg) {
            inner = half(rec);
        } else {
            inner = '<div class="mb-card-page mb-card-unknown"></div>';
        }
        return inner + '<div class="mb-card-name">' + esc(rec.title) + '</div>';
    };

    var buildCards = function () {
        var cards = [];
        var seen = {};
        var push = function (key, data) {
            if (!seen[key]) {
                seen[key] = true;
                data.key = key;
                data.html = cardHtml(data);
                cards.push(data);
            }
        };
        var own = function (t) {
            var d = Ext.apply({}, t);
            if (t.mode === 'auto') {
                d.lightT = themeByKey(t.light);
                d.darkT = themeByKey(t.dark);
            }
            d.group = 1;
            return d;
        };
        // "Default" first: what a browser gets when it has not picked anything. The node's admin
        // may have pointed that at one of these themes (pvetheme default <name>).
        var def = themeByKey(MB.def);
        if (def) {
            push('__default__', Ext.apply(own(def), { title: 'Default: ' + def.title }));
        } else {
            push('__default__', Ext.apply({ group: 2 }, STOCK_CARDS.__default__));
        }
        // then Marleybop, the rest of the engine's themes, and whatever else is installed
        MB.themes.forEach(function (t) {
            if (t.key.indexOf('marleybop') === 0) {
                push(t.key, own(t));
            }
        });
        MB.themes.forEach(function (t) {
            push(t.key, own(t));
        });
        Ext.Object.each(Proxmox.Utils.theme_map, function (key, title) {
            push(key, Ext.apply({ title: title, group: 2 }, STOCK_CARDS[key] || {}));
        });
        return cards;
    };

    var injectDialogCss = function () {
        if (document.getElementById('mb-dialog-css')) {
            return;
        }
        var s = document.createElement('style');
        s.id = 'mb-dialog-css';
        s.textContent = [
            '.mb-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px;padding:12px}',
            '.mb-card{cursor:pointer;border-radius:8px;padding:5px;border:2px solid transparent;outline:none}',
            '.mb-card:hover{background:rgba(128,128,128,.14)}',
            '.mb-card.mb-card-on{border-color:currentColor}',
            '.mb-card-page{height:72px;border-radius:5px;padding:9px 9px 0;box-sizing:border-box;overflow:hidden;border:1px solid rgba(128,128,128,.35)}',
            '.mb-card-split{display:flex;border-radius:5px;overflow:hidden;border:1px solid rgba(128,128,128,.35)}',
            '.mb-card-split .mb-card-page{flex:1;border:0;border-radius:0;padding:9px 6px 0}',
            '.mb-card-panel{height:100%;border:1px solid;border-bottom:0;border-radius:4px 4px 0 0;padding:8px 8px 0;box-sizing:border-box;position:relative}',
            '.mb-card-panel i{display:block;height:4px;border-radius:2px;margin-bottom:5px;opacity:.9}',
            '.mb-card-panel i+i{opacity:.55}',
            '.mb-card-panel b{position:absolute;right:7px;bottom:7px;width:22px;height:9px;border-radius:2px}',
            '.mb-card-unknown{background:repeating-linear-gradient(45deg,rgba(128,128,128,.25) 0 6px,transparent 6px 12px)}',
            '.mb-card-name{font-size:12px;font-weight:600;padding:6px 2px 1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
            '.mb-swatches{display:flex;gap:6px;align-items:center;flex-wrap:wrap}',
            '.mb-swatch{width:20px;height:20px;border-radius:50%;cursor:pointer;border:2px solid transparent;box-shadow:0 0 0 1px rgba(128,128,128,.5);box-sizing:border-box}',
            '.mb-swatch.mb-swatch-on{border-color:currentColor;box-shadow:0 0 0 2px rgba(128,128,128,.25)}',
            '.mb-swatch-auto{background:conic-gradient(#c8452a,#e0a93b,#6db04a,#3b82f6,#8b5cf6,#c8452a)}',
            '.mb-note{opacity:.7;font-size:12px}',
        ].join('\n');
        document.head.appendChild(s);
    };

    // Swaps the theme stylesheet without a reload, for the preview. Returns a function that undoes it.
    var previewLink = null;
    var parked = [];
    var preview = function (key) {
        if (!previewLink) {
            Ext.Array.each(document.querySelectorAll('link[rel="stylesheet"][href*="/pwt/themes/theme-"]'), function (l) {
                parked.push(l);
                l.disabled = true;
            });
            previewLink = document.createElement('link');
            previewLink.rel = 'stylesheet';
            previewLink.id = 'mb-preview';
            document.head.appendChild(previewLink);
        }
        if (key === 'crisp') {
            previewLink.disabled = true;
        } else {
            var file = key;
            if (key === '__default__') {
                file = themeByKey(MB.def) ? MB.def : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'proxmox-dark' : null);
            }
            if (file === null) {
                previewLink.disabled = true;
            } else {
                previewLink.disabled = false;
                previewLink.href = '/pwt/themes/theme-' + file + '.css?ver=mb' + MB.version;
            }
        }
    };
    var endPreview = function () {
        if (previewLink) {
            previewLink.parentNode.removeChild(previewLink);
            previewLink = null;
        }
        parked.forEach(function (l) {
            l.disabled = false;
        });
        parked = [];
    };

    var defineDialog = function () {
        Ext.define('Marleybop.window.Appearance', {
            extend: 'Ext.window.Window',
            alias: 'widget.marleybopAppearance',

            cookieName: 'PVEThemeCookie',
            title: gettext('Color Theme'),
            modal: true,
            width: 800,
            height: 650,
            minWidth: 520,
            minHeight: 420,
            layout: { type: 'vbox', align: 'stretch' },
            bodyPadding: 0,

            initComponent: function () {
                var me = this;
                injectDialogCss();
                // options0 is set when Reset reopens the dialog: start clean, Cancel still returns to what was saved
                me.saved = me.options0 || loadOptions();
                me.options = me.options0 ? nodeDefaults() : Ext.apply({}, me.saved);
                var cookie = Ext.util.Cookies.get(me.cookieName);
                me.cards = buildCards();
                me.themeKey = '__default__';
                me.cards.forEach(function (c) {
                    if (c.key === cookie) {
                        me.themeKey = cookie;
                    }
                });
                me.startKey = me.themeKey;

                var store = Ext.create('Ext.data.Store', {
                    fields: ['key', 'title', 'html', 'group'],
                    data: me.cards,
                });
                me.view = Ext.create('Ext.view.View', {
                    flex: 1,
                    scrollable: 'y',
                    store: store,
                    cls: 'mb-cards-wrap',
                    tpl: '<div class="mb-cards"><tpl for="."><div class="mb-card" tabindex="0" data-qtip="{title:htmlEncode}">{html}</div></tpl></div>',
                    itemSelector: 'div.mb-card',
                    selectedItemCls: 'mb-card-on',
                    overItemCls: '',
                    singleSelect: true,
                    listeners: {
                        selectionchange: function (v, sel) {
                            if (sel.length) {
                                me.themeKey = sel[0].get('key');
                                preview(me.themeKey);
                                applyOptions(me.options, me.themeKey);
                            }
                        },
                        viewready: function (v) {
                            var rec = store.findRecord('key', me.themeKey, 0, false, true, true);
                            if (rec) {
                                v.getSelectionModel().select(rec, false, true);
                                var node = v.getNode(rec);
                                if (node && node.scrollIntoView) {
                                    node.scrollIntoView({ block: 'nearest' });
                                }
                            }
                        },
                    },
                });

                var swatches = ['<span class="mb-swatch mb-swatch-auto" data-accent="" data-qtip="' + esc(gettext('Theme default')) + '"></span>']
                    .concat(ACCENTS.map(function (a) {
                        return '<span class="mb-swatch" data-accent="' + a + '" style="background:' + a + '" data-qtip="' + a + '"></span>';
                    })).join('');
                var seg = function (name, items) {
                    return {
                        xtype: 'segmentedbutton',
                        allowMultiple: false,
                        value: me.options[name] || items[0][0],
                        items: items.map(function (i) {
                            return { text: i[1], value: i[0], minWidth: 80 };
                        }),
                        listeners: {
                            change: function (b, value) {
                                me.setOption(name, Ext.isArray(value) ? value[0] : value);
                            },
                        },
                    };
                };

                me.items = [
                    me.view,
                    {
                        xtype: 'form',
                        border: false,
                        bodyPadding: '10 14 4 14',
                        cls: 'mb-options',
                        fieldDefaults: { labelWidth: 90 },
                        items: [
                            {
                                xtype: 'fieldcontainer',
                                fieldLabel: gettext('Accent'),
                                layout: { type: 'hbox', align: 'middle' },
                                items: [
                                    {
                                        xtype: 'component',
                                        itemId: 'swatches',
                                        cls: 'mb-swatches',
                                        html: swatches,
                                        listeners: {
                                            afterrender: function (c) {
                                                c.el.on('click', function (ev, t) {
                                                    me.down('#accentHex').setValue(t.getAttribute('data-accent'));
                                                }, null, { delegate: '.mb-swatch' });
                                                me.markSwatch();
                                            },
                                        },
                                    },
                                    {
                                        xtype: 'textfield',
                                        itemId: 'accentHex',
                                        width: 96,
                                        margin: '0 0 0 12',
                                        emptyText: '#c8452a',
                                        value: me.options.accent || '',
                                        maxLength: 7,
                                        validator: function (v) {
                                            return v === '' || validHex(v) ? true : '#rrggbb';
                                        },
                                        listeners: {
                                            change: function (f, v) {
                                                if (v === '' || validHex(v)) {
                                                    me.setOption('accent', v);
                                                    me.markSwatch();
                                                }
                                            },
                                        },
                                    },
                                ],
                            },
                            {
                                xtype: 'fieldcontainer',
                                fieldLabel: gettext('Corners'),
                                items: [seg('radius', [['soft', 'Soft'], ['sharp', 'Sharp'], ['round', 'Round']])],
                            },
                            {
                                xtype: 'fieldcontainer',
                                fieldLabel: gettext('Density'),
                                items: [seg('density', [['comfortable', 'Comfortable'], ['compact', 'Compact']])],
                            },
                            {
                                xtype: 'fieldcontainer',
                                fieldLabel: gettext('Logo'),
                                // a node with its own logo (pvetheme logo) has nothing to recolour
                                hidden: !!brandLogo,
                                items: [seg('logo', [['original', 'Original'], ['accent', 'Theme colours']])],
                            },
                            {
                                xtype: 'fieldcontainer',
                                fieldLabel: gettext('Font'),
                                layout: { type: 'hbox', align: 'middle' },
                                items: [
                                    seg('font', [['inter', 'Inter'], ['system', 'System'], ['mono', 'Mono'], ['custom', 'Other']]),
                                    {
                                        xtype: 'textfield',
                                        itemId: 'fontName',
                                        width: 170,
                                        margin: '0 0 0 12',
                                        emptyText: gettext('a font on this computer'),
                                        value: me.options.fontName || '',
                                        hidden: me.options.font !== 'custom',
                                        listeners: {
                                            change: function (f, v) {
                                                me.setOption('fontName', v);
                                            },
                                        },
                                    },
                                ],
                            },
                            {
                                xtype: 'component',
                                cls: 'mb-note',
                                margin: '2 0 6 0',
                                html: gettext('These options are saved in this browser and apply to the themes with a preview card.'),
                            },
                            me.brandPanel(),
                        ],
                    },
                ];
                if (me.canBrand) {
                    me.height = 795;
                }
                me.buttons = [
                    {
                        text: gettext('Reset'),
                        ui: 'default-toolbar',
                        handler: function () {
                            var saved = me.saved;
                            me.applied = true; // keep this close from restoring the old options
                            me.close();
                            endPreview();
                            applyOptions(nodeDefaults(), me.startKey);
                            Ext.create('Marleybop.window.Appearance', { cookieName: me.cookieName, options0: saved }).show();
                        },
                    },
                    '->',
                    {
                        text: gettext('Cancel'),
                        ui: 'default-toolbar',
                        handler: function () {
                            me.close();
                        },
                    },
                    {
                        text: gettext('Apply'),
                        handler: function () {
                            // the node header first, when it was changed; a failure keeps the window open
                            me.saveBrand(function () {
                                me.applied = true;
                                saveOptions(me.options);
                                var expire = Ext.Date.add(new Date(), Ext.Date.YEAR, 10);
                                Ext.util.Cookies.set(me.cookieName, me.themeKey, expire);
                                me.mask(gettext('Please wait...'), 'x-mask-loading');
                                window.location.reload();
                            });
                        },
                    },
                ];
                me.callParent();
                me.on('close', function () {
                    if (!me.applied) {
                        endPreview();
                        applyOptions(me.saved, me.startKey);
                    }
                });
            },

            // The node's header (logo and title) for everyone: only when "pvetheme upload on" added the
            // API for it and this user may change the node. The server checks the permission again.
            brandPanel: function () {
                var me = this;
                var caps = Ext.state && Ext.state.Manager ? Ext.state.Manager.get('GuiCap') : null;
                me.canBrand = !!(brandUpload && Proxmox.NodeName && caps && caps.nodes && caps.nodes['Sys.Modify']);
                me.brandPng = null;
                me.brandDelete = false;
                return {
                    xtype: 'fieldset',
                    itemId: 'brandSet',
                    hidden: !me.canBrand,
                    title: Ext.String.htmlEncode(Ext.String.format(gettext('Header for everyone on {0}'), Proxmox.NodeName || '')),
                    padding: '2 10 8 10',
                    items: [
                        {
                            xtype: 'textfield',
                            itemId: 'brandTitle',
                            fieldLabel: gettext('Title'),
                            labelWidth: 80,
                            width: 440,
                            emptyText: 'Virtual Environment',
                            value: brandTitle,
                            maxLength: 40,
                            regex: /^[A-Za-z0-9 &()._,+:\/-]*$/,
                            regexText: gettext('Letters, digits, spaces and & ( ) . _ , + : / - only'),
                        },
                        {
                            xtype: 'fieldcontainer',
                            fieldLabel: gettext('Logo'),
                            labelWidth: 80,
                            layout: { type: 'hbox', align: 'middle' },
                            items: [
                                {
                                    xtype: 'component',
                                    itemId: 'brandPreview',
                                    width: 200,
                                    height: 35,
                                    style: 'border-radius:4px;background:rgba(128,128,128,.14)',
                                },
                                {
                                    xtype: 'filefield',
                                    itemId: 'brandFile',
                                    buttonOnly: true,
                                    buttonText: gettext('Choose file'),
                                    margin: '0 0 0 10',
                                    listeners: {
                                        afterrender: function (f) {
                                            f.fileInputEl.set({ accept: 'image/png,image/svg+xml,image/jpeg,image/webp,image/gif,.png,.svg,.jpg,.jpeg,.webp,.gif' });
                                        },
                                        change: function (f) {
                                            var files = f.fileInputEl.dom.files;
                                            me.readLogo(files && files[0]);
                                        },
                                    },
                                },
                                {
                                    xtype: 'button',
                                    text: gettext('Remove'),
                                    ui: 'default-toolbar',
                                    margin: '0 0 0 6',
                                    handler: function () {
                                        me.brandPng = null;
                                        me.brandDelete = true;
                                        me.showBrandPreview('');
                                    },
                                },
                            ],
                        },
                        {
                            xtype: 'fieldcontainer',
                            fieldLabel: gettext('or from URL'),
                            labelWidth: 80,
                            layout: { type: 'hbox', align: 'middle' },
                            items: [
                                {
                                    xtype: 'textfield',
                                    itemId: 'brandUrl',
                                    flex: 1,
                                    emptyText: 'https://example.com/logo.svg',
                                    enableKeyEvents: true,
                                    listeners: {
                                        specialkey: function (f, e) {
                                            if (e.getKey() === e.ENTER) {
                                                me.loadLogoUrl(f.getValue());
                                            }
                                        },
                                    },
                                },
                                {
                                    xtype: 'button',
                                    text: gettext('Load'),
                                    ui: 'default-toolbar',
                                    margin: '0 0 0 6',
                                    handler: function () {
                                        me.loadLogoUrl(me.down('#brandUrl').getValue());
                                    },
                                },
                            ],
                        },
                        {
                            xtype: 'component',
                            cls: 'mb-note',
                            html: gettext('Apply saves this on the node, for everyone who opens it, with any theme. Upload a file or load one from a URL (SVG, PNG, JPG, WebP or GIF): it is redrawn as a PNG in this browser and only that PNG is sent. Other nodes in a cluster keep their own.'),
                        },
                    ],
                    listeners: {
                        afterrender: function () {
                            me.showBrandPreview(brandLogo);
                        },
                    },
                };
            },

            showBrandPreview: function (src) {
                var c = this.down('#brandPreview');
                if (c) {
                    c.update(src
                        ? '<img src="' + Ext.String.htmlEncode(src) + '" style="width:200px;height:35px;object-fit:contain;object-position:left center;display:block">'
                        : '<div style="font-size:11px;opacity:.7;line-height:35px;padding-left:8px">' + gettext('Proxmox logo') + '</div>');
                }
            },

            // any PNG or SVG is redrawn on a canvas at header size and sent as a PNG: nothing in the
            // file but its pixels reaches the node
            readLogo: function (file, name) {
                var me = this;
                if (!file) {
                    return;
                }
                name = name || file.name || '';
                var type = String(file.type || '').toLowerCase();
                var isSvg = /svg/.test(type) || /\.svg$/i.test(name);
                var isRaster = /^image\/(png|jpeg|webp|gif)$/.test(type) || /\.(png|jpe?g|webp|gif)$/i.test(name);
                if (!isSvg && !isRaster) {
                    Ext.Msg.alert(gettext('Error'), gettext('Choose an SVG, PNG, JPG, WebP or GIF image.'));
                    return;
                }
                if (file.size > 5 * 1024 * 1024) {
                    Ext.Msg.alert(gettext('Error'), gettext('That image is larger than 5 MB.'));
                    return;
                }
                if (isSvg && !/svg/.test(type)) {
                    // a site that serves its SVG as text: an <img> only reads it with the SVG type
                    file = new Blob([file], { type: 'image/svg+xml' });
                }
                var url = URL.createObjectURL(file);
                var img = new Image();
                img.onload = function () {
                    var w = img.naturalWidth || 400;
                    var h = img.naturalHeight || 70;
                    // twice the 200 x 35 header box, for sharp edges on high-DPI screens; a small PNG keeps its size
                    var scale = Math.min(400 / w, 70 / h);
                    if (!isSvg) {
                        scale = Math.min(1, scale);
                    }
                    var c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(w * scale));
                    c.height = Math.max(1, Math.round(h * scale));
                    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                    URL.revokeObjectURL(url);
                    var data = c.toDataURL('image/png');
                    me.brandPng = data.replace(/^data:image\/png;base64,/, '');
                    me.brandDelete = false;
                    me.showBrandPreview(data);
                };
                img.onerror = function () {
                    URL.revokeObjectURL(url);
                    Ext.Msg.alert(gettext('Error'), gettext('That image could not be read.'));
                };
                img.src = url;
            },

            // Fetched by this browser, not the node: it works for sites that allow it (CORS), and the
            // image then goes through readLogo like an upload. The URL itself is not kept.
            loadLogoUrl: function (url) {
                var me = this;
                url = Ext.String.trim(url || '');
                var fail = function (msg) {
                    Ext.Msg.alert(gettext('Error'), msg);
                };
                if (!/^https:\/\/[^\s]+$/i.test(url)) {
                    fail(gettext('Enter an https:// address of an image.'));
                    return;
                }
                if (!window.fetch) {
                    fail(gettext('This browser cannot load images from a URL. Download it and upload the file instead.'));
                    return;
                }
                me.mask(gettext('Loading...'), 'x-mask-loading');
                window.fetch(url, { mode: 'cors', credentials: 'omit', cache: 'no-store' })
                    .then(function (r) {
                        if (!r.ok) {
                            throw new Error('HTTP ' + r.status);
                        }
                        return r.blob();
                    })
                    .then(function (blob) {
                        me.unmask();
                        me.readLogo(blob, url.replace(/[?#].*$/, ''));
                    })
                    .catch(function (e) {
                        me.unmask();
                        fail(Ext.String.htmlEncode(
                            /^HTTP /.test(e.message)
                                ? Ext.String.format(gettext('The site answered {0}.'), e.message)
                                : gettext('That site does not let other pages load its images (CORS), or it could not be reached. Download the image and upload the file instead.')));
                    });
            },

            // Saves the node header when it was changed, then calls done; nothing is sent otherwise
            saveBrand: function (done) {
                var me = this;
                var tf = me.down('#brandTitle');
                if (!me.canBrand || !tf) {
                    done();
                    return;
                }
                var title = Ext.String.trim(tf.getValue() || '');
                if (title === brandTitle && !me.brandPng && !me.brandDelete) {
                    done();
                    return;
                }
                if (!tf.isValid()) {
                    return;
                }
                var params = {};
                var del = [];
                if (title) {
                    params.title = title;
                } else {
                    del.push('title');
                }
                if (me.brandPng) {
                    params.png = me.brandPng;
                } else if (me.brandDelete) {
                    del.push('logo');
                }
                if (del.length) {
                    params['delete'] = del.join(',');
                }
                Proxmox.Utils.API2Request({
                    url: '/nodes/' + encodeURIComponent(Proxmox.NodeName) + '/marleybop-brand',
                    method: 'PUT',
                    params: params,
                    waitMsgTarget: me,
                    success: function () {
                        me.brandPng = null;
                        me.brandDelete = false;
                        // update this browser's copy first, so the reloaded page paints the new header at once
                        var finished = false;
                        var finish = function () {
                            if (!finished) {
                                finished = true;
                                done();
                            }
                        };
                        refreshBrand(finish);
                        setTimeout(finish, 3000);
                    },
                    failure: function (response) {
                        Ext.Msg.alert(gettext('Error'), response.htmlStatus);
                    },
                });
            },

            setOption: function (name, value) {
                var me = this;
                if (value === '' || value === undefined || value === null) {
                    delete me.options[name];
                } else {
                    me.options[name] = value;
                }
                if (name === 'font') {
                    me.down('#fontName').setHidden(value !== 'custom');
                }
                applyOptions(me.options, me.themeKey);
            },

            markSwatch: function () {
                var me = this;
                var c = me.down('#swatches');
                if (!c || !c.el) {
                    return;
                }
                var cur = (me.options.accent || '').toLowerCase();
                Ext.Array.each(c.el.dom.querySelectorAll('.mb-swatch'), function (n) {
                    n.classList.toggle('mb-swatch-on', n.getAttribute('data-accent') === cur);
                });
            },
        });

        // "Color Theme" in the user menu creates this stock window; show ours in its place
        Ext.define('Marleybop.override.ThemeEditWindow', {
            override: 'Proxmox.window.ThemeEditWindow',
            show: function () {
                var me = this;
                if (!me.mbFallback) {
                    try {
                        Ext.create('Marleybop.window.Appearance', { cookieName: me.cookieName }).show();
                        me.destroy();
                        return me;
                    } catch (e) {
                        me.mbFallback = true;
                        endPreview();
                        if (window.console) {
                            console.warn('Marleybop themes: picker failed, using the stock dialog', e);
                        }
                    }
                }
                return me.callParent(arguments);
            },
        });
    };

    /* ---------- temperatures on the node Summary --------------------------- */

    var CHIPS = [
        [/^(coretemp|k10temp|zenpower|cpu_thermal)/, 'CPU'], [/^nvme/, 'NVMe'], [/^pch_/, 'Chipset'],
        [/^acpitz/, 'Board'], [/^drivetemp/, 'Disk'], [/^(amdgpu|nouveau|radeon|nvidia)/, 'GPU'], [/^iwlwifi/, 'Wi-Fi'],
    ];
    var chipName = function (chip) {
        for (var i = 0; i < CHIPS.length; i++) {
            if (CHIPS[i][0].test(chip)) {
                return CHIPS[i][1];
            }
        }
        return chip;
    };
    // One reading per chip: the CPU package or drive composite when there is one, else the hottest.
    var sensorHtml = function (list) {
        if (!Ext.isArray(list) || !list.length) {
            return '';
        }
        var groups = {};
        var order = [];
        list.forEach(function (s) {
            if ((s.kind !== 'temp' && s.kind !== 'fan') || !Ext.isNumeric(s.value) || (s.kind === 'fan' && s.value <= 0)) {
                return;
            }
            var name = chipName(String(s.chip)) + (s.kind === 'fan' ? ' fan' : '');
            var g = groups[name];
            if (!g) {
                g = groups[name] = { name: name, kind: s.kind, value: -Infinity, all: [] };
                order.push(g);
            }
            g.all.push((s.label || s.kind + s.index) + ': ' + Math.round(s.value) + (s.kind === 'fan' ? ' RPM' : ' °C'));
            var main = /^(Package id|Composite|Tctl|Tdie)/i.test(s.label || '');
            if ((main && !g.main) || (!g.main && s.value > g.value)) {
                g.main = g.main || main;
                g.value = s.value;
                g.max = s.max;
                g.crit = s.crit;
            }
        });
        return order.map(function (g) {
            var cls = '';
            if (g.kind === 'temp') {
                // limits above 150 are placeholders some drives report
                var crit = g.crit > 0 && g.crit < 150 ? g.crit : 95;
                var high = g.max > 0 && g.max < 150 ? g.max : 80;
                cls = g.value >= crit ? 'critical' : g.value >= high ? 'warning' : '';
            }
            return '<span class="mb-sensor ' + cls + '" data-qtip="' + esc(g.all.join('<br>')) + '">' +
                esc(g.name) + ' <b>' + Math.round(g.value) + (g.kind === 'fan' ? ' RPM' : ' °C') + '</b></span>';
        }).join(' &nbsp;·&nbsp; ');
    };
    var defineSensors = function () {
        Ext.define('Marleybop.override.NodeStatus', {
            override: 'PVE.node.StatusView',
            initComponent: function () {
                var me = this;
                // items lives on the class: copy it before adding the row, above "CPU(s)"
                var items = (me.items || []).slice();
                var at = items.length;
                items.forEach(function (it, i) {
                    if (it && it.itemId === 'cpus') {
                        at = i;
                    }
                });
                items.splice(at, 0, {
                    itemId: 'mbsensors',
                    colspan: 2,
                    printBar: false,
                    hidden: true,
                    iconCls: 'fa fa-fw fa-thermometer-half',
                    title: gettext('Temperatures'),
                    textField: 'marleybop-sensors',
                    renderer: sensorHtml,
                    value: '',
                });
                me.items = items;
                me.mbHeight = me.height;
                me.callParent(arguments);
            },
            updateValues: function () {
                var me = this;
                me.callParent(arguments);
                var row = me.getComponent('mbsensors');
                if (!row) {
                    return;
                }
                var v = me.getRecordValue('marleybop-sensors');
                var show = Ext.isArray(v) && v.length > 0;
                if (show === row.hidden) {
                    row.setHidden(!show);
                    if (Ext.isNumber(me.mbHeight)) {
                        me.setHeight(me.mbHeight + (show ? 28 : 0));
                    }
                }
            },
        });
    };

    Ext.onReady(function () {
        try {
            // the logo is drawn when the page header renders, which can be after this script ran
            if (Ext.ClassManager.get('PMX.image.LogoSVG')) {
                Ext.define('Marleybop.override.LogoSVG', {
                    override: 'PMX.image.LogoSVG',
                    afterRender: function () {
                        this.callParent(arguments);
                        paintLogo(loadOptions().logo === 'accent');
                    },
                });
            }
            paintLogo(loadOptions().logo === 'accent');
        } catch (e) {
            if (window.console) {
                console.warn('Marleybop themes: logo colours not applied', e);
            }
        }
        try {
            if (Ext.ClassManager.get('PVE.StdWorkspace')) {
                Ext.define('Marleybop.override.StdWorkspace', {
                    override: 'PVE.StdWorkspace',
                    // the login page shows the header before the version is known
                    initComponent: function () {
                        this.callParent(arguments);
                        paintVersionInfo(this.query('#versioninfo')[0]);
                    },
                    updateVersionInfo: function () {
                        if (!paintVersionInfo(this.query('#versioninfo')[0])) {
                            this.callParent(arguments);
                        }
                    },
                });
            }
            // the header may already be drawn
            paintVersionInfo();
            paintTabTitle();
            var t = document.querySelector('title');
            if (t && window.MutationObserver) {
                new MutationObserver(function () {
                    if (brandTitle) {
                        paintTabTitle();
                    }
                }).observe(t, { childList: true, characterData: true, subtree: true });
            }
            refreshBrand();
        } catch (e) {
            if (window.console) {
                console.warn('Marleybop themes: title not applied', e);
            }
        }
        try {
            if (Ext.ClassManager.get('PVE.node.StatusView')) {
                defineSensors();
            }
        } catch (e) {
            if (window.console) {
                console.warn('Marleybop themes: temperatures not available', e);
            }
        }
        try {
            if (Ext.ClassManager.get('Proxmox.widget.RRDChart')) {
                Ext.define('Marleybop.override.RRDChart', {
                    override: 'Proxmox.widget.RRDChart',
                    // the series are added in initComponent and take their colours from the chart
                    initComponent: function () {
                        if (active() && this.config) {
                            // ExtJS reads a chart's colours from config.colors; charts without
                            // their own list fall back to the olive/blue chart theme
                            var own = this.config.colors;
                            this.config.colors = remap(own && own.length ? own : ['#94ae0a', '#115fa6', '#c4c0c0', '#24ad9a', '#bbde0d', '#3892d4']);
                            // a solid line over a light fill instead of a 60% slab of colour
                            var fill = parseFloat(css('--mb-chart-fill-opacity'));
                            if (!this.seriesConfig && fill > 0) {
                                this.seriesConfig = { style: { lineWidth: 1.5, opacity: 1, fillOpacity: fill } };
                            }
                        }
                        this.callParent(arguments);
                    },
                });
            }
        } catch (e) {
            if (window.console) {
                console.warn('Marleybop themes: chart colours not applied', e);
            }
        }

        try {
            if (Ext.ClassManager.get('Proxmox.window.ThemeEditWindow') && MB.themes.length) {
                defineDialog();
            }
        } catch (e) {
            if (window.console) {
                console.warn('Marleybop themes: picker not available', e);
            }
        }

        if (active() && document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function () {
                try {
                    Ext.ComponentQuery.query('viewport').forEach(function (v) {
                        v.updateLayout();
                    });
                } catch (e) {
                    /* layout refresh is cosmetic */
                }
            });
        }
    });
})();
