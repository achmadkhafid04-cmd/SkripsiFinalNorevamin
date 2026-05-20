import pandas as pd
import matplotlib.pyplot as plt
import numpy as np

# ============================================================
# SETTING AESTHETIC THEME (Consistent with histogram.py)
# ============================================================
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
    'figure.dpi':       120,
})

COLOR_ACCENT = '#818cf8'  # Lavender accent
COLOR_MEAN   = '#ffffff'  # Pure white for mean
COLOR_GLOW   = '#6366f1'  # Indigo glow

# ============================================================
# DATA LOADING
# ============================================================
file_path = r"C:\Users\DELL\Documents\SKRIPSI\Vibeskripsi\Presentation\data\training_rewards_history.csv"

try:
    df = pd.read_csv(file_path)
    print(f"[INFO] Merender {len(df)} baris data dari {file_path}")
except Exception as e:
    print(f"[ERROR] Gagal membaca CSV: {e}")
    exit()

# ============================================================
# DATA PROCESSING & PLOTTING
# ============================================================
plt.figure(figsize=(11, 6))

unique_seeds = df['Seed'].unique()
# Use a colormap for different seeds
cmap = plt.cm.get_cmap('Spectral')
seed_colors = [cmap(i) for i in np.linspace(0, 1, len(unique_seeds))]

# 1. Plot individual seed progress (Bold & Visible)
for i, seed in enumerate(unique_seeds):
    seed_data = df[df['Seed'] == seed].sort_values('Episode')
    plt.plot(seed_data['Episode'], seed_data['Reward'], 
             color=seed_colors[i], alpha=0.6, linewidth=1.5, 
             label=f'Seed {seed}', zorder=5)

# 2. Calculate Mean and Rolling Average for Smoothness
mean_reward = df.groupby('Episode')['Reward'].mean().sort_index()
# Use a rolling window to smooth the noisy RL rewards
smoothed_mean = mean_reward.rolling(window=max(1, len(mean_reward)//25), min_periods=1).mean()

# 3. Plot Gloomy Accent Path (Glow effect for the main trend)
plt.plot(smoothed_mean.index, smoothed_mean.values, 
         color=COLOR_GLOW, linewidth=7, alpha=0.2, zorder=9)

# 4. Plot Main Mean Line
plt.plot(smoothed_mean.index, smoothed_mean.values, 
         color=COLOR_MEAN, linewidth=3, label='Average (All Seeds)', zorder=10)

# ============================================================
# STYLING & LABELS
# ============================================================
plt.title('PPO-PID TRAINING REWARDS HISTORY', fontsize=18, fontweight='bold', pad=25, color=COLOR_ACCENT)
plt.xlabel('Episodes', fontsize=12, labelpad=10)
plt.ylabel('Cumulative Reward', fontsize=12, labelpad=10)

# Format y-axis to be more readable (SI prefixes or scientific notation if needed)
def format_func(value, tick_number):
    if abs(value) >= 1_000_000:
        return f'{value/1_000_000:.1f}M'
    elif abs(value) >= 1_000:
        return f'{value/1_000:.0f}K'
    return f'{value:.0f}'

plt.gca().yaxis.set_major_formatter(plt.FuncFormatter(format_func))

# Legend and Grid
plt.legend(loc='lower right', fontsize=8, frameon=True, facecolor='#1a1d29', edgecolor='#2d3040', ncol=3)
plt.grid(True, zorder=0)

# Add a text box with summary info
total_episodes = df['Episode'].max()
plt.text(0.02, 0.95, f"Total Seeds: {len(unique_seeds)}\nMax Episode: {total_episodes}", 
         transform=plt.gca().transAxes, fontsize=10, verticalalignment='top',
         bbox=dict(boxstyle='round,pad=0.5', facecolor='#1a1d29', alpha=0.5, edgecolor='#2d3040'))

plt.tight_layout()

# Output message
print("[OK] Menampilkan grafik Training Rewards...")
plt.show()
