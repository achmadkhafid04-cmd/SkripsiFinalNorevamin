import pandas as pd
import matplotlib.pyplot as plt
import matplotlib.ticker as mticker
import numpy as np

plt.rcParams.update({
    'figure.facecolor': '#0f1117',
    'axes.facecolor':   '#1a1d29',
    'axes.edgecolor':   '#2d3040',
    'axes.labelcolor':  '#c8ccd8',
    'text.color':       '#e0e4ef',
    'xtick.color':      '#9aa0b4',
    'ytick.color':      '#9aa0b4',
    'grid.color':       '#2d3040',
    'grid.linestyle':   '--',
    'grid.alpha':       0.5,
    'font.family':      'sans-serif',
    'font.sans-serif':  ['Segoe UI', 'Calibri', 'Arial'],
    'figure.dpi':       300,
    'savefig.dpi':      300,
    'savefig.facecolor': '#0f1117',
    'savefig.bbox':     'tight',
})

COLOR_PPO      = '#6366f1'   # Indigo / ungu kebiruan
COLOR_PID      = '#f59e0b'   # Amber / kuning oranye
COLOR_POS      = '#10b981'   # Emerald / hijau segar
COLOR_NEG      = '#ef4444'   # Rose / merah cerah
COLOR_ACCENT   = '#818cf8'   # Lavender aksen

file_path = r"C:\Users\DELL\Documents\SKRIPSI\Vibeskripsi\Presentation\data\metrics_seed123.csv"

try:
    df = pd.read_csv(file_path)
except FileNotFoundError:
    print(f"[ERROR] File tidak ditemukan di {file_path}")
    exit()

unique_segments = df['Segment'].unique()


# ============================================================
# FUNGSI HELPER
# ============================================================
def add_glow(ax, bar, color, alpha=0.18):
    """Menambahkan efek glow/bayangan halus di bawah bar."""
    for b in bar:
        ax.bar(b.get_x() + b.get_width() / 2, b.get_height(),
               width=b.get_width() * 1.15, bottom=0,
               color=color, alpha=alpha, zorder=0)


def gradient_text_color(value, threshold=10):
    """Menentukan warna teks berdasarkan nilai."""
    return 'white' if abs(value) > threshold else '#c8ccd8'


def format_metric_name(name):
    """Format nama metrik agar lebih bersih."""
    replacements = {
        'Overshoot (%)': 'Overshoot',
        'Settling Time': 'Settling\nTime',
        'Rise Time': 'Rise Time',
        'IAE': 'IAE',
        'SSE': 'SSE',
    }
    return replacements.get(name, name)


# ============================================================
# LOOP SETIAP SEGMENT — RENDER CHART
# ============================================================
for segment in unique_segments:
    seg_data = df[df['Segment'] == segment]
    metrics_list = seg_data['Metric'].unique()

    n_metrics = len(metrics_list)
    n_cols = n_metrics + 1  # +1 untuk chart Improvement

    # --------------------------------------------------------
    # SETUP FIGURE
    # --------------------------------------------------------
    fig, axes = plt.subplots(
        nrows=1, ncols=n_cols,
        figsize=(5.2 * n_cols, 6),
        gridspec_kw={'width_ratios': [1] * n_metrics + [1.4]},
    )
    fig.subplots_adjust(wspace=0.35)

    # -- Judul utama dengan garis dekoratif --
    segment_label = segment.replace('_', ' \u2192 ')
    fig.suptitle(
        f'ANALISIS PERFORMA SISTEM',
        fontsize=22, fontweight='bold', color='#e0e4ef',
        y=1.08, fontfamily='sans-serif',
    )
    fig.text(
        0.5, 1.02,
        f'Segmen: {segment_label}',
        ha='center', fontsize=14, color=COLOR_ACCENT,
        fontstyle='italic',
    )

    for i, metric in enumerate(metrics_list):
        ax = axes[i]
        row = seg_data[seg_data['Metric'] == metric]

        ppo_mean = row['PPO'].values[0]
        ppo_std  = row['PPO_Std'].values[0]
        pid_val  = row['Static_PID'].fillna(0).values[0]

        x = np.array([0, 1])
        width = 0.45
        values = [ppo_mean, pid_val]
        errors = [ppo_std, 0]
        colors = [COLOR_PPO, COLOR_PID]

        # --- Bar utama ---
        bars = ax.bar(
            x, values, yerr=errors,
            width=width, capsize=4,
            color=colors, alpha=0.92,
            edgecolor=['#818cf8', '#fbbf24'],
            linewidth=0.8,
            error_kw={'elinewidth': 1.2, 'capthick': 1.2, 'color': '#9aa0b4'},
            zorder=3,
        )

        # Efek glow
        for b, c in zip(bars, colors):
            ax.bar(b.get_x() + b.get_width() / 2, b.get_height(),
                   width=b.get_width() * 1.2, bottom=0,
                   color=c, alpha=0.12, zorder=1)

        # --- Label di atas bar ---
        for bar_item, err in zip(bars, errors):
            h = bar_item.get_height()
            offset = h + err + (max(values) * 0.04) if err else h + (max(values) * 0.04)
            label = f'{h:.2f}'
            ax.text(
                bar_item.get_x() + bar_item.get_width() / 2, offset,
                label, ha='center', va='bottom',
                fontsize=10, fontweight='bold', color='#e0e4ef',
            )

        # --- Styling axes ---
        ax.set_xticks(x)
        ax.set_xticklabels(['PPO', 'PID'], fontsize=12, fontweight='bold')
        ax.set_title(
            format_metric_name(metric),
            fontsize=14, fontweight='bold', pad=14,
            color='#e0e4ef',
        )
        ax.yaxis.set_major_formatter(mticker.FormatStrFormatter('%.1f'))
        ax.grid(axis='y', zorder=0)
        ax.set_axisbelow(True)

        # Hapus border atas & kanan
        ax.spines['top'].set_visible(False)
        ax.spines['right'].set_visible(False)

    ax_imp = axes[-1]

    imp_values = seg_data['Improvement (%)'].values
    imp_labels = [format_metric_name(m) for m in seg_data['Metric'].values]

    # Warna berdasarkan positif/negatif
    colors_imp = [COLOR_POS if v >= 0 else COLOR_NEG for v in imp_values]
    edge_imp   = ['#34d399' if v >= 0 else '#f87171' for v in imp_values]

    y_pos = np.arange(len(imp_labels))

    bars_imp = ax_imp.barh(
        y_pos, imp_values,
        height=0.55, color=colors_imp, alpha=0.88,
        edgecolor=edge_imp, linewidth=0.8,
        zorder=3,
    )

    # Efek glow horizontal
    for b, c in zip(bars_imp, colors_imp):
        ax_imp.barh(
            b.get_y() + b.get_height() / 2,
            b.get_width(),
            height=b.get_height() * 1.25,
            color=c, alpha=0.1, zorder=1,
        )

    ax_imp.set_title(
        'Improvement (%)', fontsize=14, fontweight='bold',
        pad=14, color=COLOR_ACCENT,
    )
    ax_imp.set_yticks(y_pos)
    ax_imp.set_yticklabels(imp_labels, fontsize=11, fontweight='bold')
    ax_imp.axvline(0, color='#4a4f65', linewidth=1.2, zorder=2)
    ax_imp.grid(axis='x', zorder=0)
    ax_imp.set_axisbelow(True)
    ax_imp.spines['top'].set_visible(False)
    ax_imp.spines['right'].set_visible(False)

    # --- Label di dalam/luar batang ---
    max_abs = max(abs(imp_values.min()), abs(imp_values.max())) if len(imp_values) else 1
    for bar_item, value in zip(bars_imp, imp_values):
        w = bar_item.get_width()
        label_text = f"{value:+.1f}%"

        # Tentukan posisi & gaya teks
        if abs(w) > max_abs * 0.20:
            # Teks DI DALAM batang
            if value >= 0:
                x_text = w - max_abs * 0.03
                ha = 'right'
            else:
                x_text = w + max_abs * 0.03
                ha = 'left'
            text_color = 'white'
        else:
            # Teks DI LUAR batang
            if value >= 0:
                x_text = w + max_abs * 0.02
                ha = 'left'
            else:
                x_text = w - max_abs * 0.02
                ha = 'right'
            text_color = '#c8ccd8'

        ax_imp.text(
            x_text, bar_item.get_y() + bar_item.get_height() / 2,
            label_text, va='center', ha=ha,
            color=text_color, fontweight='bold', fontsize=10,
        )

    from matplotlib.patches import Patch
    legend_elements = [
        Patch(facecolor=COLOR_PPO, edgecolor='#818cf8', label='PPO (Agen RL)'),
        Patch(facecolor=COLOR_PID, edgecolor='#fbbf24', label='Static PID'),
        Patch(facecolor=COLOR_POS, edgecolor='#34d399', label='Improvement (+)'),
        Patch(facecolor=COLOR_NEG, edgecolor='#f87171', label='Improvement (−)'),
    ]
    fig.legend(
        handles=legend_elements,
        loc='lower center', ncol=4,
        fontsize=11, frameon=True,
        facecolor='#1a1d29', edgecolor='#2d3040',
        labelcolor='#c8ccd8',
        bbox_to_anchor=(0.5, -0.06),
    )
    filename = f"Analisis_Final_{segment}.png"
    plt.savefig(filename, bbox_inches='tight', dpi=300, pad_inches=0.3)
    print(f"  [OK] Grafik tersimpan: {filename}")
    plt.close()

print("\nSelesai! Semua grafik telah di-generate dengan tema modern.")