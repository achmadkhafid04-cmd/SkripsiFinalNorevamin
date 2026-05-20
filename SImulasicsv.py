import pandas as pd
import numpy as np
import matplotlib.pyplot as plt


df = pd.read_csv(r'C:\Users\DELL\Documents\SKRIPSI\Vibeskripsi\Presentation\data\ppo_pid_best_model_seed123.csv')

t = df['Time (s)'].values
setpoint = df['Setpoint'].values
ppo = df['PPO_Output'].values
zn = df['ZN_PID_Output'].values
ppo_control = df['PPO_Control_Signal'].values
zn_control = df['ZN_PID_Control_Signal'].values

upper_band = setpoint * 1.05
lower_band = setpoint * 0.95

plt.figure(figsize=(14, 6))

# Plot Output
plt.plot(t, setpoint, 'k--', label='Setpoint', linewidth=2.5, zorder=5)
plt.plot(t, ppo, 'b-', label='PPO-PID', linewidth=1.5)
plt.plot(t, zn, 'r-', label='ZN PID', linewidth=1.5, alpha=0.8)

plt.plot(t, upper_band, color='green', linestyle=':', linewidth=1.5, alpha=0.8, label='±5% Settling Band')
plt.plot(t, lower_band, color='green', linestyle=':', linewidth=1.5, alpha=0.8)
plt.fill_between(t, lower_band, upper_band, color='green', alpha=0.2)

plt.ylabel('Output', fontsize=11)
plt.xlabel('Time (s)', fontsize=11)
plt.grid(True, alpha=0.3)
plt.title('System Response Comparison', fontsize=12, fontweight='bold')

for t_val in [15, 30, 45, 60, 75, 90, 105, 120, 135]:
    plt.axvline(x=t_val, color='gray', linestyle=':', alpha=0.5)

plt.legend(loc='lower right', fontsize=10)
plt.tight_layout()

plt.figure(figsize=(14, 5))

# Plot Control Signal
plt.plot(t, ppo_control, 'b-', label='PPO-PID', linewidth=1.5)
plt.plot(t, zn_control, 'r-', label='ZN PID', linewidth=1.5, alpha=0.9)
plt.ylabel('Control Signal u(t)', fontsize=11)
plt.xlabel('Time (s)', fontsize=11)
plt.grid(True, alpha=0.3)
plt.title('Control Signal Comparison: PPO-PID vs ZN PID', fontsize=12, fontweight='bold')

for t_val in [15, 30, 45, 60, 75, 90, 105, 120, 135]:
    plt.axvline(x=t_val, color='gray', linestyle=':', alpha=0.5)

plt.legend(loc='best', fontsize=10)
plt.tight_layout()

plt.show()