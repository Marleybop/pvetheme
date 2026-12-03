<p align="center">
  <img src="docs/hero.png" alt="pvetheme: 26 themes for the Proxmox VE web UI" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Marleybop/pvetheme/releases"><img alt="Version" src="https://img.shields.io/github/v/tag/Marleybop/pvetheme?label=version&style=flat-square&color=3A3E44"></a>
  <img alt="Proxmox VE 8 and 9" src="https://img.shields.io/badge/Proxmox%20VE-8%20%7C%209-E57000?style=flat-square&logo=proxmox&logoColor=white">
  <img alt="26 themes" src="https://img.shields.io/badge/themes-26-3A3E44?style=flat-square">
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/github/license/Marleybop/pvetheme?style=flat-square&color=3A3E44"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#use">Use</a> ·
  <a href="#themes">Themes</a> ·
  <a href="#commands">Commands</a> ·
  <a href="#make-your-own-theme">Make your own</a> ·
  <a href="#remove">Remove</a>
</p>

---

## Why

|   |   |
|---|---|
| **26 themes** | Marleybop, Nord, Catppuccin, Gruvbox, Solarized, GitHub, Rosé Pine, Everforest, Ayu, Dracula, Tokyo Night, One Dark, Monokai, Kanagawa |
| **Picker in the UI** | Preview a theme live, then set accent, corners, density, font and logo. Saved per browser, so everyone gets their own |
| **Temperatures** | Optional CPU, drive, chipset and fan readings on the node Summary, straight from the kernel |
| **Survives updates** | An apt hook puts the edits back after a Proxmox package update |
| **Fully reversible** | `pvetheme uninstall` restores every Proxmox file byte for byte |
| **One file** | A single self-contained installer with the themes and fonts inside it |

## Install

On the Proxmox node, as root:

```bash
curl -fsSL https://raw.githubusercontent.com/Marleybop/pvetheme/main/dist/install.sh | bash
```

Then hard-refresh the web UI once (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>). For Proxmox VE 8 and 9. In a cluster, run it on each node.

## Use

Click your **user name** (top right) › **Color Theme**.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/shots/light/ov-theme.png">
  <img src="docs/shots/dark/ov-theme.png" alt="The theme picker">
</picture>

1. Click a card to preview that theme on the page behind.
2. Optionally set the accent colour, corners, density, font, and whether the Proxmox logo takes the theme colours.
3. Press **Apply**.

Your choice is saved in your browser, so everyone can have their own.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: light)" srcset="docs/shots/light/dc-summary.png">
        <img src="docs/shots/dark/dc-summary.png" alt="Datacenter summary">
      </picture>
      <p align="center"><sub>Datacenter summary</sub></p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: light)" srcset="docs/shots/light/vm-hardware.png">
        <img src="docs/shots/dark/vm-hardware.png" alt="VM hardware">
      </picture>
      <p align="center"><sub>VM hardware</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/shots/dark/ov-forms.png" alt="Dialogs and forms">
      <p align="center"><sub>Dialogs and forms</sub></p>
    </td>
    <td width="50%">
      <img src="docs/shots/dark/login.png" alt="Login">
      <p align="center"><sub>Login</sub></p>
    </td>
  </tr>
</table>

<sub>Screenshots follow your GitHub light or dark setting.</sub>

## Themes

![All themes](docs/shots/all-themes.png)

| Family | Variants |
|---|---|
| Marleybop | Dark · Light · Black |
| Catppuccin | Mocha · Macchiato · Frappé · Latte |
| Nord · Gruvbox · Solarized · GitHub · Everforest · Ayu | Dark · Light |
| Rosé Pine | Main · Dawn |
| Dracula · Tokyo Night · One Dark · Monokai · Kanagawa | Dark |

Families with a light and a dark theme also have an "auto" entry that follows your system setting.

## Commands

Run on the node as root.

| Command | What it does |
|---|---|
| `pvetheme list` | Show the themes |
| `pvetheme default <name>` | Theme for browsers that have not picked one (`none` = Proxmox's own) |
| `pvetheme options accent=#3b82f6 radius=round logo=accent` | Starting options for every browser: `accent`, `radius`, `density`, `font`, `logo` (`reset` to clear) |
| `pvetheme font "Family" [file.woff2]` | Font for every browser; with a file it is served from the node (`none` to clear) |
| `pvetheme sensors on` | Show temperatures and fan speeds on the node Summary (`off` to remove) |
| `pvetheme new <name> [copy-from]` | Start your own theme |
| `pvetheme reapply` | Rebuild after editing a theme |
| `pvetheme status` | Show what is installed |
| `pvetheme update` | Install the newest version (`check` only looks) |
| `pvetheme uninstall` | Remove everything |

## Make your own theme

```bash
pvetheme new my-theme mb-nord-dark
nano /etc/pvetheme/themes/my-theme.theme
pvetheme reapply
```

<details>
<summary><b>A theme is a short file of colours</b> (click to see one)</summary>

```ini
name=My Theme
mode=dark               # or light
bg=#111214              # page behind the panels
surface=#1c1e21         # panels
raised=#26292d          # buttons
border=#2b2e33
border_strong=#3a3e44   # input and button edges
text=#f6f5f2
text2=#b9bdc2           # secondary text and icons
muted=#8c9198           # column headers
accent=#c8452a          # main button in dialogs
on_accent=#ffffff
link=#e2683f
sel=#f6f5f2             # selected tab, checked box
on_sel=#16181b
bar=#b9bdc2             # usage bars and gauges
good=#6db04a
warn=#e0a93b
bad=#ff8a80
bad_fill=#e5534b
chart1=#b9bdc2          # chart1 to chart6: chart lines
```

</details>

Theme names are lowercase words of up to 10 letters joined by `-` (a Proxmox rule).
Your themes are kept through updates and uninstall.

## Remove

```bash
pvetheme uninstall
```

This puts every Proxmox file it edited back exactly as it was.

## More

- [What it changes on the node, and how it works](docs/details.md)
- Not themed: the noVNC and xterm.js consoles, the mobile UI, Proxmox Backup Server.

---

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marleybop-lockup-on-dark-560.png">
    <img src="docs/marleybop-lockup-on-light-560.png" alt="Marleybop" width="180">
  </picture>
</p>

<p align="center"><sub>
MIT licence. Fonts (Inter, JetBrains Mono, Space Grotesk) are under the SIL Open Font License.<br>
Not affiliated with Proxmox Server Solutions GmbH. Thanks to <a href="https://github.com/IT-BAER/proxmorph">ProxMorph</a> for the idea.
</sub></p>
