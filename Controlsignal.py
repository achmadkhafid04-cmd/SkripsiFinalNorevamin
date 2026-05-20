import pandas as pd
import matplotlib.pyplot as plt

plt.style.use('dark_background')

df = pd.read_csv(r'C:\Users\DELL\Documents\SKRIPSI\Vibeskripsi\Presentation\data\ppo_pid_best_model_seed123.csv')

t = df['Time (s)'].values
ppo_u = df['PPO_Control_Signal'].values
zn_u = df['ZN_PID_Control_Signal'].values

plt.figure()

plt.plot(t, zn_u, color='red', linewidth=1.5, alpha=0.5, zorder=1)
plt.plot(t, ppo_u, color='blue', linewidth=2.5, alpha=0.5, zorder=2)

plt.xlabel('Time')
plt.ylabel('Control Signal')
plt.legend(['ZN Control Signal', 'PPO Control Signal'])
plt.grid(True, linestyle='--', linewidth=0.5)

plt.show()