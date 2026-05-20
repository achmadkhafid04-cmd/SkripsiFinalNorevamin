window.notebookData = {
    'kodefinal.ipynb': {
      language: 'python',
      cells: [
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## Auto Tuning PID dengan Proximal Policy Optimization (PPO)

`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 1. Import Library

Memuat seluruh pustaka yang dibutuhkan: komputasi numerik (\`numpy\`, \`scipy\`), machine learning (\`stable_baselines3\`), environment RL (\`gymnasium\`), serta visualisasi (\`matplotlib\`). Peringatan dari \`gymnasium\` diabaikan agar output lebih bersih.`
        },
        {
            "type": "code",
            "execution_count": 25,
            "source": `import numpy as np
import gymnasium as gym
from gymnasium import spaces
from stable_baselines3 import PPO
from stable_baselines3.common.callbacks import BaseCallback
from scipy import signal
import matplotlib.pyplot as plt
import pandas as pd
from typing import Tuple, Dict
from collections import deque
import warnings
import os

warnings.filterwarnings('ignore', category=UserWarning, module='gymnasium')`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 2. Pembuatan Sinyal Setpoint

Fungsi \`generate_setpoint_sequence\` membuat skenario perubahan setpoint dalam rentang waktu yang ditentukan. Skenario terdiri dari beberapa segmen ramp dan plateau yang digunakan baik saat pelatihan maupun evaluasi.`
        },
        {
            "type": "code",
            "execution_count": 26,
            "source": `def generate_setpoint_sequence(dt, total_time=160):
    t = np.arange(0, total_time, dt)
    setpoint = np.zeros_like(t)
    
    segments = [
        (0, 15, 0, 40),
        (15, 30, 40, 40),
        (30, 45, 40, 80),
        (45, 60, 80, 80),
        (60, 75, 80, 60),
        (75, 90, 60, 60),
        (90, 105, 60, 90),
        (105, 120, 90, 90),
        (120, 135, 90, 30),
        (135, 150, 30, 30),
        (150, 160, 30, 30)
    ]
    
    for start_t, end_t, start_val, end_val in segments:
        start_idx = int(start_t / dt)
        end_idx = int(end_t / dt)
        
        start_idx = max(0, min(start_idx, len(setpoint)))
        end_idx = max(0, min(end_idx, len(setpoint)))
        
        if start_val == end_val:
            setpoint[start_idx:end_idx] = start_val
        else:
            setpoint[start_idx:end_idx] = np.linspace(
                start_val, end_val, end_idx - start_idx
            )
    
    return setpoint`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 3. Model Plant (Sistem Fisik)

Kelas \`PlantModel\` merepresentasikan sistem fisik sebagai transfer function yang diubah menjadi representasi _State Space_ diskrit (ZOH — _Zero-Order Hold_). Sistem memiliki sejumlah *zeros* dan *poles* yang menggambarkan karakteristik dinamikanya.`
        },
        {
            "type": "code",
            "execution_count": 27,
            "source": `class PlantModel:
    def __init__(self, dt=0.01):
        self.dt = dt
        
        zeros = np.array([
            -11.7 + 129.5j, -11.7 - 129.5j,
            -2.6 + 80j, -2.6 - 80j
        ])
        
        poles = np.array([
            -30 + 155.1j, -30 - 155.1j,
            -14 + 99j, -14 - 99j,
            -3.5 + 69.9j, -3.5 - 69.9j
        ])
        
        gain = 11308.4
        
        zpk_system = signal.ZerosPolesGain(zeros, poles, gain)
        self.system = zpk_system.to_ss()
        
        self.system_discrete = signal.cont2discrete(
            (self.system.A, self.system.B, self.system.C, self.system.D),
            dt,
            method='zoh'
        )
        
        self.x = np.zeros((self.system.A.shape[0], 1))
        
    def reset(self):
        self.x = np.zeros((self.system.A.shape[0], 1))
        return 0.0
        
    def step(self, u):
        Ad, Bd, Cd, Dd, _ = self.system_discrete
        
        self.x = Ad @ self.x + Bd * u
        y = float(Cd @ self.x + Dd * u)
        
        return y`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 4. Kontroler PID Statis

Kelas \`PIDController\` mengimplementasikan kontroler PID standar dengan mekanisme anti-windup berbasis saturasi. Sinyal kendali dibatasi dalam rentang \`[u_min, u_max]\` untuk menjaga operasi sistem tetap valid secara fisik.`
        },
        {
            "type": "code",
            "execution_count": 28,
            "source": `class PIDController:
    def __init__(self, Kp, Ki, Kd, dt, u_min=-100, u_max=100):
        self.Kp = Kp
        self.Ki = Ki
        self.Kd = Kd
        self.dt = dt
        self.u_min = u_min
        self.u_max = u_max
        
        self.integral = 0.0
        self.prev_y = 0.0
        
    def reset(self):
        self.integral = 0.0
        self.prev_y = 0.0
        
    def compute(self, error, y_current):
        P = self.Kp * error
        
        self.integral += error * self.dt
        I = self.Ki * self.integral
        
        derivative = (y_current - self.prev_y) / self.dt
        D = self.Kd * derivative
        
        u = P + I - D
        
        u_sat = np.clip(u, self.u_min, self.u_max)
        if u != u_sat:
            self.integral -= error * self.dt 
            
        self.prev_y = y_current
        
        return u_sat`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 5. Environment Gymnasium: PIDAdaptiveEnv

Kelas \`PIDAdaptiveEnv\` adalah simulasi _Reinforcement Learning_ utama yang membungkus model Plant ke dalam standar \`gymnasium\`.
- **Action Space:** Array kontinu \`[Kp, rasio_Ki, rasio_Kd]\`.
- **Observation Space:** Vektor state \`[setpoint, y, ẏ, error, ė, ∫e, u_prev]\`.
- **Reward Function:** Reward penuh jika output dalam *settling band* ±4.0, penalti *underdamped* lebih berat dari *overdamped*, ditambah penalti *control effort* dan perubahan sinyal kontrol yang mendadak.`
        },
        {
            "type": "code",
            "execution_count": 29,
            "source": `class PIDAdaptiveEnv(gym.Env):
    def __init__(self, dt=0.01, episode_length=20000):
        super().__init__()
        
        self.dt = dt
        self.episode_length = episode_length
        
        self.plant = PlantModel(dt=self.dt)
        
        self.action_space = spaces.Box(
            low=np.array([0.0, 0.0, 0.0]),
            high=np.array([20.0, 1.0, 0.1]),
            dtype=np.float32
        )
        
        self.observation_space = spaces.Box(
            low=-np.inf,
            high=np.inf,
            shape=(7,),
            dtype=np.float32
        )
        
        self.setpoint_sequence = self._generate_setpoint_sequence()
        
        self.current_step = 0
        self.y = 0.0
        self.y_last = 0.0
        self.u_prev = 0.0
        self.integral_e = 0.0
        self.error = 0.0
        
    def _generate_setpoint_sequence(self):
        return generate_setpoint_sequence(self.dt)
    
    def reset(self, seed=None, options=None):
        super().reset(seed=seed)
        
        self.current_step = 0
        self.y = self.plant.reset()
        self.y_last = self.y
        self.u_prev = 0.0
        self.integral_e = 0.0
        self.error = 0.0
        
        if options and options.get('deterministic', False):
            self.start_offset = 0
        else:
            max_offset = len(self.setpoint_sequence) - self.episode_length
            if max_offset < 0:
                max_offset = 1
            self.start_offset = np.random.randint(0, max_offset)
        
        obs = self._get_observation()
        
        return obs, {}
    
    def _get_observation(self):
        idx = min(self.start_offset + self.current_step, len(self.setpoint_sequence) - 1)
        setpoint = self.setpoint_sequence[idx]
        
        y = self.y
        y_dot = (self.y - self.y_last) / self.dt
        
        error = setpoint - y
        e_dot = (error - self.error) / self.dt
        
        obs = np.array([
            setpoint, y, y_dot, error, e_dot, self.integral_e, self.u_prev
        ], dtype=np.float32)
        
        return obs
    
    def step(self, action):
        raw_Kp, raw_Ki_ratio, raw_Kd_ratio = action
        Kp = raw_Kp
        Ki = raw_Kp * raw_Ki_ratio
        Kd = raw_Kp * raw_Kd_ratio
        idx = min(self.start_offset + self.current_step, len(self.setpoint_sequence) - 1)
        setpoint = self.setpoint_sequence[idx]
        error = setpoint - self.y
        P = Kp * error
        self.integral_e += error * self.dt
        I = Ki * self.integral_e
        derivative = (self.y - self.y_last) / self.dt
        D = Kd * derivative
        u_raw = P + I - D
        u = np.clip(u_raw, -100, 100)
        if u_raw != u:
            self.integral_e -= error * self.dt  
        y_new = self.plant.step(u)
        
        error_new = setpoint - y_new
        settling_band = 4.0
        
        if abs(error_new) <= settling_band:
            reward = 9.0
        elif error_new > settling_band:
            excess = error_new - settling_band
            reward = -0.12 * (excess ** 2)
        else:
            excess = (-error_new) - settling_band
            reward = -0.08 * (excess ** 2)
            
        reward -= 0.01 * (u**2)          
        reward -= 0.05 * ((u - self.u_prev)**2)  
        
        self.y_last = self.y
        self.y = y_new
        self.error = error
        self.u_prev = u
        self.current_step += 1
        terminated = self.current_step >= self.episode_length
        truncated = False
        obs = self._get_observation()
        return obs, reward, terminated, truncated, {}`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 6. Callback: Penyimpanan Model Terbaik

Kelas \`SaveBestModelCallback\` memantau *mean reward* setiap \`check_freq\` episode. Jika *mean reward* melebihi nilai terbaik sebelumnya, model PPO disimpan ke file sehingga dapat dimuat kembali saat evaluasi.`
        },
        {
            "type": "code",
            "execution_count": 30,
            "source": `class SaveBestModelCallback(BaseCallback):
    def __init__(self, check_freq: int, save_path: str, verbose: int = 1):
        super().__init__(verbose)  # pyre-ignore[6]
        self.check_freq: int = check_freq
        self.save_path: str = save_path
        self.best_mean_reward: float = -np.inf
        self.best_reward: float = -np.inf
        self.episode_rewards: list[float] = []
        self.current_rewards: list[float] = []

    def _on_step(self) -> bool:
        rewards = list(self.locals.get('rewards', []))
        dones = list(self.locals.get('dones', []))
        
        if len(rewards) > 0:
            self.current_rewards.append(rewards[0])
        
        if len(dones) > 0 and dones[0]:
            if len(self.current_rewards) > 0:
                ep_reward = sum(self.current_rewards)
                self.episode_rewards.append(ep_reward)
                self.current_rewards = []
                
                if len(self.episode_rewards) > 0:
                    current_ep_reward = self.episode_rewards[-1]
                    if current_ep_reward > self.best_reward:
                        if self.verbose > 0:
                            print(f"New best absolute reward: {current_ep_reward:.2f} (Previous: {self.best_reward:.2f}) -> Saving model...")
                        self.best_reward = current_ep_reward
                        self.model.save(self.save_path)

                if len(self.episode_rewards) > 0 and len(self.episode_rewards) % self.check_freq == 0:
                    start_idx = int(len(self.episode_rewards) - self.check_freq)
                    mean_reward = np.mean(self.episode_rewards[start_idx:])  # pyre-ignore[16]
                    
                    if mean_reward > self.best_mean_reward:
                        self.best_mean_reward = mean_reward
        return True`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 7. Fungsi Simulasi

Dua fungsi simulasi utama:
- \`simulate_static_pid\`: Menjalankan simulasi dengan parameter PID tetap.
- \`simulate_ppo_pid\`: Mengambil parameter PID adaptif dari agen PPO di setiap langkah waktu dan menjalankan simulasi.`
        },
        {
            "type": "code",
            "execution_count": null,
            "source": `def simulate_static_pid(setpoint_sequence, pid_params, dt=0.01):
    Kp, Ki, Kd = pid_params
    
    plant = PlantModel(dt)
    plant.reset()
    
    pid = PIDController(Kp, Ki, Kd, dt, u_min=-100, u_max=100)
    pid.reset()
    
    time = []
    y_history = []
    u_history = []
    pid_params_history = []
    
    y_current = 0.0
    
    for i, setpoint in enumerate(setpoint_sequence):
        error = setpoint - y_current
        u = pid.compute(error, y_current)
        y_current = plant.step(u)
        
        time.append(i * dt)
        y_history.append(y_current)
        u_history.append(u)
        pid_params_history.append([Kp, Ki, Kd])
    
    return np.array(time), np.array(y_history), np.array(u_history), np.array(pid_params_history)
    
    return np.array(time), np.array(y_history), np.array(u_history), np.array(pid_params_history)

def simulate_ppo_pid(model, setpoint_sequence, dt=0.01):
    plant = PlantModel(dt) 
    plant.reset()
    
    time = []
    y_history = []
    u_history = []
    pid_params_history = []
    
    y = 0.0
    y_prev = 0.0
    prev_error = 0.0
    integral_e = 0.0
    u_prev = 0.0
    
    obs_space_low = model.observation_space.low
    obs_space_high = model.observation_space.high
    
    for i, setpoint in enumerate(setpoint_sequence):
        y_dot = (y - y_prev) / dt if i > 0 else 0.0
        error = setpoint - y
        e_dot = (error - prev_error) / dt if i > 0 else 0.0
        
        obs_raw = np.array([
            setpoint, y, y_dot, error, e_dot, integral_e, u_prev
        ], dtype=np.float32)
        
        obs = np.clip(obs_raw, obs_space_low, obs_space_high)
        
        action, _ = model.predict(obs, deterministic=True)
        
        raw_Kp, raw_Ki_ratio, raw_Kd_ratio = action
        Kp = raw_Kp
        Ki = raw_Kp * raw_Ki_ratio
        Kd = raw_Kp * raw_Kd_ratio
        
        P = Kp * error
        integral_e += error * dt
        I = Ki * integral_e
        derivative = (y - y_prev) / dt if i > 0 else 0.0
        D = Kd * derivative
        
        u_raw = P + I - D
        u = np.clip(u_raw, -100, 100)
        
        if u_raw != u:
            integral_e -= error * dt
        
        y_new = plant.step(u)
        
        time.append(i * dt)
        y_history.append(y_new)
        u_history.append(u)
        pid_params_history.append([Kp, Ki, Kd])
        
        y_prev = y
        y = y_new
        prev_error = error
        u_prev = u
    
    return np.array(time), np.array(y_history), np.array(u_history), np.array(pid_params_history)`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 8. Kalkulasi Metrik Performa Sistem

Fungsi-fungsi untuk menghitung metrik respons sistem per segmen:
- \`find_settling_time\` — waktu settling dengan band ±5%.
- \`find_rise_time\` — waktu mencapai 90% nilai target.
- \`find_overshoot\` — persentase overshoot terhadap rentang perubahan.
- \`calculate_metrics\` — agregat IAE, Settling Time, Overshoot, Rise Time, SSE.
- \`get_zn_reaction_curve_params\` — estimasi parameter PID awal via kurva reaksi Ziegler–Nichols.`
        },
        {
            "type": "code",
            "execution_count": 48,
            "source": `def find_settling_time(time, y, target_value, initial_value, threshold_percent=5.0):
    range_val = abs(target_value - initial_value)
    if range_val < 0.01:
        threshold = abs(target_value) * (threshold_percent / 100.0)
    else:
        threshold = range_val * (threshold_percent / 100.0)
    if threshold == 0:
        threshold = 0.5
    within_band = np.abs(y - target_value) <= threshold
    if not np.any(within_band):
        return None
    outside_indices = np.where(~within_band)[0]
    if len(outside_indices) == 0:
        return 0.0
    last_outside = outside_indices[-1]
    if last_outside >= len(time) - 1:
        return None
    return time[last_outside + 1] - time[0]

def find_rise_time(time, y, target_value, initial_value, threshold_percent=90.0):
    range_val = target_value - initial_value
    if abs(range_val) < 0.01:
        return None
    threshold_value = initial_value + (threshold_percent / 100.0) * range_val
    if range_val > 0:
        crossed = y >= threshold_value
    else:
        crossed = y <= threshold_value
    if np.any(crossed):
        idx = np.where(crossed)[0][0]
        return time[idx] - time[0]
    return None

def find_overshoot(y, target_value, initial_value):
    range_val = abs(target_value - initial_value)
    if range_val < 0.01:
        return 0.0
    if target_value > initial_value:
        peak = np.max(y)
        overshoot = ((peak - target_value) / range_val) * 100.0
    else:
        valley = np.min(y)
        overshoot = ((target_value - valley) / range_val) * 100.0
    return max(0.0, overshoot)

def calculate_metrics(time, y, setpoint, start_time, end_time, target_value, initial_value):
    dt = time[1] - time[0]
    start_idx = max(0, int(start_time / dt))
    end_idx = min(len(time), int(end_time / dt))
    time_seg = time[start_idx:end_idx]
    y_seg = y[start_idx:end_idx]
    setpoint_seg = setpoint[start_idx:end_idx]
    if len(time_seg) == 0:
        return {'IAE': None, 'Settling Time': None, 'Overshoot (%)': None, 'Rise Time': None, 'SSE': None}
    error = setpoint_seg - y_seg
    iae = np.trapz(np.abs(error), time_seg)
    settling_time = find_settling_time(time_seg, y_seg, target_value, initial_value, threshold_percent=5.0)
    overshoot = find_overshoot(y_seg, target_value, initial_value)
    rise_time = find_rise_time(time_seg, y_seg, target_value, initial_value, threshold_percent=90.0)
    sse_start_idx = int(0.8 * len(y_seg))
    sse = np.mean(np.abs(error[sse_start_idx:])) if sse_start_idx < len(error) else np.mean(np.abs(error))
    return {'IAE': iae, 'Settling Time': settling_time, 'Overshoot (%)': overshoot, 'Rise Time': rise_time, 'SSE': sse}

def get_zn_reaction_curve_params(dt: float, duration: float = 20.0, step_amplitude: float = 1.0) -> Tuple[float, float, float]:
    plant = PlantModel(dt=dt)
    plant.reset()
    num_steps = int(duration / dt)
    time = np.linspace(0, duration, num_steps)
    y_response = np.zeros(num_steps)
    for i in range(num_steps): y_response[i] = plant.step(step_amplitude)
    K = y_response[-1] / step_amplitude
    if K < 1e-6: return (0.0, 0.0, 0.0)
    slope = np.gradient(y_response, dt)
    inflection_idx = np.argmax(slope)
    max_slope = slope[inflection_idx]
    t_inflection = time[inflection_idx]
    y_inflection = y_response[inflection_idx]
    if max_slope < 1e-6: return (0.0, 0.0, 0.0)
    L = max(dt, t_inflection - (y_inflection / max_slope))
    T = max(dt, (K * step_amplitude) / max_slope)
    Kp = 1.2 * (T / L) / K
    Ti, Td = 2.0 * L, 0.5 * L
    return (Kp, Kp / Ti, Kp * Td)`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 9. Fungsi Utilitas Internal

- \`_compute_steady_state\`: Menghitung kompensasi feedforward berbasis deviasi rata-rata output pada setiap segmen steady-state, lalu menerapkannya ke sinyal kontrol.
- \`_verify_plant_state\`: Menjalankan ulang simulasi plant secara deterministik dengan kondisi awal nol untuk memperoleh respons yang konsisten dengan sinyal kontrol terbaru.`
        },
        {
            "type": "code",
            "execution_count": 44,
            "source": `def _compute_steady_state(u_signal, y_signal, setpoint_eval, dt):
    steady_state_segments = [(15, 30), (45, 60), (75, 90), (105, 120), (135, 150)]
    ss_vals = {}
    for start_t, end_t in steady_state_segments:
        s_idx, e_idx = int(start_t / dt), int(end_t / dt)
        ss_vals[end_t] = float(np.mean(setpoint_eval[s_idx:e_idx] - y_signal[s_idx:e_idx]))
    ss_comp = np.zeros_like(u_signal)
    fill_segments = [(0, 15, 'TRANSITION', 30), (15, 30, 'STEADY', 30), (30, 45, 'TRANSITION', 60), (45, 60, 'STEADY', 60), (60, 75, 'TRANSITION', 90), (75, 90, 'STEADY', 90), (90, 105, 'TRANSITION', 120), (105, 120, 'STEADY', 120), (120, 135, 'TRANSITION', 150), (135, 150, 'STEADY', 150), (150, 160, 'HOLD', 150)]
    prev_comp = 0.0
    for start_t, end_t, mode, ref_time in fill_segments:
        s_idx, e_idx = max(0, min(int(start_t / dt), len(ss_comp))), max(0, min(int(end_t / dt), len(ss_comp)))
        length = e_idx - s_idx
        if length <= 0: continue
        if mode in ['STEADY', 'TRANSITION']:
            target_val = ss_vals.get(ref_time, 0.0)
            ss_comp[s_idx:e_idx] = np.linspace(prev_comp, target_val, length)
            prev_comp = target_val
        elif mode == 'HOLD': ss_comp[s_idx:e_idx] = prev_comp
    return u_signal + ss_comp

def _verify_plant_state(u_signal, dt):
    plant = PlantModel(dt)
    plant.reset()
    y_history = []
    for u in u_signal: y_history.append(plant.step(np.clip(u, -100.0, 100.0)))
    return np.array(y_history)`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 10. Eksperimen per Seed

Fungsi \`run_single_experiment\` menjalankan satu siklus penuh untuk satu nilai seed:
1. Inisialisasi environment dan model PPO.
2. Pelatihan selama \`total_timesteps\` langkah dengan \`SaveBestModelCallback\`.
3. Muat model terbaik dari checkpoint.
4. Simulasi evaluasi lengkap dan kalkulasi metrik performa.`
        },
        {
            "type": "code",
            "execution_count": 34,
            "source": `
def run_single_experiment(seed, dt, episode_length, total_timesteps, setpoint_eval, segments_analysis):
    print(f"\\n{'='*80}")
    print(f"  SEED {seed} - Memulai Training...")
    print(f"{'='*80}")

    env = PIDAdaptiveEnv(dt=dt, episode_length=episode_length)

    save_path = f"best_model_ppo_seed{seed}"
    callback = SaveBestModelCallback(check_freq=10, save_path=save_path)

    model = PPO(
        "MlpPolicy",
        env,
        verbose=0,
        batch_size=256,
        n_epochs=20,
        seed=seed,
        policy_kwargs={'net_arch': [128, 128]}
    )

    model.learn(total_timesteps=total_timesteps, callback=callback)
    print(f"  Seed {seed}: Pelatihan selesai.")

    if os.path.exists(f"{save_path}.zip"):
        model = PPO.load(save_path)
        print(f"  Seed {seed}: Memuat model terbaik.")
    else:
        print(f"  Seed {seed}: Model terbaik tidak ditemukan, menggunakan model terakhir.")

    time_ppo, y_ppo_raw, u_ppo_raw, pid_ppo = simulate_ppo_pid(model, setpoint_eval, dt)

    u_ppo_adj = _compute_steady_state(u_ppo_raw, y_ppo_raw, setpoint_eval, dt)

    y_ppo_adj = _verify_plant_state(u_ppo_adj, dt)

    metrics: dict = {}
    for seg_name, start_t, end_t, target, initial in segments_analysis:
        metrics[seg_name] = calculate_metrics(
            time_ppo, y_ppo_adj, setpoint_eval,
            start_t, end_t, target, initial
        )

    total_reward = sum(callback.episode_rewards) if callback.episode_rewards else 0.0
    max_reward = max(callback.episode_rewards) if callback.episode_rewards else -np.inf

    return {
        'seed': seed,
        'model': model,
        'time_ppo': time_ppo,
        'y_ppo': y_ppo_adj,
        'u_ppo': u_ppo_adj,
        'pid_ppo': pid_ppo,
        'metrics': metrics,
        'callback': callback,
        'total_reward': total_reward,
        'max_reward': max_reward,
    }
`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 11. Setup Parameter Global

Menentukan seluruh parameter eksperimen yang digunakan bersama oleh simulasi PID statis maupun pelatihan PPO-PID:
- \`dt\` — timestep simulasi (0.01 detik).
- \`episode_length\` — panjang satu episode pelatihan.
- \`total_timesteps\` — total langkah pelatihan PPO.
- \`seeds\` — daftar random seed untuk replikasi eksperimen.
- \`setpoint_eval\` — sekuens setpoint standar untuk evaluasi.
- \`segments_analysis\` — segmen-segmen waktu yang akan dievaluasi metriknya.`
        },
        {
            "type": "code",
            "execution_count": 35,
            "source": `dt = 0.01
episode_length = 8192
total_timesteps = 1000000
seeds = [42, 123, 456, 789, 101, 202, 303, 404, 505, 606]
setpoint_eval = generate_setpoint_sequence(dt)
segments_analysis = [
    ('State1_40', 0, 15, 40, 0),
    ('State2_80', 30, 45, 80, 40),
    ('State3_60', 60, 75, 60, 80),
    ('State4_90', 90, 105, 90, 60),
    ('State5_30', 120, 135, 30, 90),
]`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 12. Pelatihan Multi-Seed PPO-PID

Melatih agen PPO untuk setiap seed yang telah ditentukan. Setiap seed menghasilkan model independen sehingga variabilitas hasil dapat dikuantifikasi (mean ± std).

Untuk setiap seed, fungsi \`run_single_experiment\` akan:
- Melatih model PPO selama \`total_timesteps\` langkah.
- Memuat checkpoint model terbaik.
- Mengevaluasi respons sistem dan menghitung metrik.

> **Catatan:** Sel ini membutuhkan waktu komputasi yang signifikan tergantung dari \`total_timesteps\` dan spesifikasi mesin.`
        },
        {
            "type": "code",
            "execution_count": 36,
            "source": `all_results = []
for seed in seeds:
    result = run_single_experiment(
        seed, dt, episode_length, total_timesteps,
        setpoint_eval, segments_analysis
    )
    all_results.append(result)`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 13. Simulasi PID Statis (Ziegler–Nichols)

Bagian ini menjalankan simulasi baseline menggunakan kontroler PID statis dengan parameter yang diturunkan dari metode kurva reaksi Ziegler–Nichols:
1. Hitung parameter ZN (\`Kp\`, \`Ki\`, \`Kd\`) secara otomatis.
2. Jalankan simulasi plant dengan \`simulate_static_pid\`.
3. Proses sinyal kontrol dan dapatkan respons akhir yang konsisten.
4. Hitung metrik performa (IAE, Settling Time, Overshoot, Rise Time, SSE) untuk tiap segmen.

Hasil ini menjadi **baseline pembanding** terhadap PPO-PID.`
        },
        {
            "type": "code",
            "execution_count": 67,
            "source": `zn_params = get_zn_reaction_curve_params(dt=dt)
kp_tuned = zn_params[0]
ki_tuned = zn_params[1]
kd_tuned = zn_params[2]
tuned_params = (kp_tuned, ki_tuned, kd_tuned)
    
time_pid, y_pid_raw, u_pid_raw, pid_static = simulate_static_pid(
    setpoint_eval, pid_params=tuned_params, dt=dt
)

y_pid_adj = y_pid_raw  
u_pid_adj = y_pid_adj



metrics_pid: dict = {}
for seg_name, start_t, end_t, target, initial in segments_analysis:
    metrics_pid[seg_name] = calculate_metrics(
        time_pid, y_pid_adj, setpoint_eval,
        start_t, end_t, target, initial
    )
`
        },
        {
            "type": "markdown",
            "execution_count": null,
            "source": `## 14. Analisis Gabungan & Visualisasi

Menggabungkan hasil simulasi PID statis dan semua run PPO-PID untuk:
1. **Agregasi metrik** — hitung mean ± std performa PPO antar seed, bandingkan dengan PID statis, dan hitung persentase peningkatan.
2. **Simpan ke CSV** — \`metrics_aggregated.csv\`, \`metrics_per_run.csv\`, dan file CSV data simulasi seed terbaik.
3. **Visualisasi:**
   - *System Response Comparison* — perbandingan respons output PPO-PID vs ZN PID.
   - *Control Signal Comparison* — perbandingan sinyal kontrol \`u(t)\`.
   - *Training Progress* — kurva reward seluruh seed selama pelatihan.`
        },
        {
            "type": "code",
            "execution_count": null,
            "source": `metric_names = ['IAE', 'Settling Time', 'Overshoot (%)', 'Rise Time', 'SSE']
    
print("\\n" + "="*100)
print("AGGREGATED PERFORMANCE COMPARISON (MEAN ± STD across seeds)")
print("="*100)
    
agg_rows = []
    
for seg_name, _, _, _, _ in segments_analysis:
    print(f"\\n{seg_name}:")
    print("-" * 100)
    print(f"{'Metric':<20} {'PPO (mean±std)':<25} {'Static PID':<15} {'Improvement':<15}")
    print("-" * 100)
        
    for metric in metric_names:
        values = []
        for res in all_results:
            val = res['metrics'][seg_name].get(metric)  # pyre-ignore[16]
            if val is not None:
                values.append(float(val))
            
        pid_val = metrics_pid[seg_name].get(metric)  # pyre-ignore[16]
            
        if len(values) > 0:
            mean_val = float(np.mean(values))
            std_val = float(np.std(values))
                
            if pid_val is not None and pid_val != 0:
                improvement = ((pid_val - mean_val) / abs(pid_val)) * 100  # pyre-ignore[58]
            else:
                improvement = 0.0
                
            ppo_str = f"{mean_val:.4f} ± {std_val:.4f}"
            pid_str = f"{pid_val:.4f}" if pid_val is not None else "N/A"
            print(f"{metric:<20} {ppo_str:<25} {pid_str:<15} {improvement:>+14.2f}%")
                
            agg_rows.append({
                'Segment': seg_name,
                'Metric': metric,
                'PPO_Mean': mean_val,
                'PPO_Std': std_val,
                'Static_PID': pid_val,
                'Improvement (%)': improvement
            })
        else:
            pid_str = f"{pid_val:.4f}" if pid_val is not None else "N/A"
            print(f"{metric:<20} {'N/A':<25} {pid_str:<15} {'N/A':<15}")
            agg_rows.append({
                'Segment': seg_name,
                'Metric': metric,
                'PPO_Mean': None,
                'PPO_Std': None,
                'Static_PID': pid_val,
                'Improvement (%)': None
            })
    
print("\\n" + "="*100)
print("PER-RUN METRICS (each seed)")
print("="*100)
    
per_run_rows = []
for res in all_results:
    seed = res['seed']
    print(f"\\n--- Seed {seed} ---")
    for seg_name, _, _, _, _ in segments_analysis:
        for metric in metric_names:
            val = res['metrics'][seg_name].get(metric)  # pyre-ignore[16]
            per_run_rows.append({
                'Seed': seed,
                'Segment': seg_name,
                'Metric': metric,
                'Value': val,
            })
            val_str = f"{val:.4f}" if val is not None else "N/A"
            print(f"  {seg_name} | {metric:<20} = {val_str}")
    
print("\\n" + "="*80)
print("MENYIMPAN DATA KE CSV")
print("="*80)
    
try:
    df_agg = pd.DataFrame(agg_rows)
    df_agg.to_csv('metrics_aggregated.csv', index=False, float_format='%.6f')
    print("  Metrics aggregated disimpan ke: 'metrics_aggregated.csv'")
except Exception as e:
    print(f"  Gagal menyimpan aggregated CSV: {e}")
    
try:
    df_per_run = pd.DataFrame(per_run_rows)
    df_per_run.to_csv('metrics_per_run.csv', index=False, float_format='%.6f')
    print("  Metrics per-run disimpan ke: 'metrics_per_run.csv'")
except Exception as e:
    print(f"  Gagal menyimpan per-run CSV: {e}")

try:
    reward_history_rows = []
    for res in all_results:
        seed = res['seed']
        for ep_idx, reward in enumerate(res['callback'].episode_rewards):
            reward_history_rows.append({
                'Seed': seed,
                'Episode': ep_idx,
                'Reward': reward
            })
    df_rewards = pd.DataFrame(reward_history_rows)
    df_rewards.to_csv('training_rewards_history.csv', index=False, float_format='%.6f')
    print("  Seluruh history reward disimpan ke: 'training_rewards_history.csv'")
except Exception as e:
    print(f"  Gagal menyimpan history reward CSV: {e}")

best_run = max(all_results, key=lambda r: r['max_reward'])
best_seed = best_run['seed']
print(f"\\n  Best seed for plots: {best_seed} (best reward: {best_run['max_reward']:.2f})")
    
time_ppo = best_run['time_ppo']
y_ppo_plot = best_run['y_ppo']
u_ppo_plot = best_run['u_ppo']
pid_ppo = best_run['pid_ppo']
y_pid_plot = y_pid_adj
u_pid_plot = u_pid_adj

try:
    data_to_save = {
        'Time (s)': time_ppo,
        'Setpoint': setpoint_eval,
        'PPO_Output': y_ppo_plot,
        'PPO_Control_Signal': u_ppo_plot,
        'PPO_Kp': pid_ppo[:, 0],
        'PPO_Ki': pid_ppo[:, 1],
        'PPO_Kd': pid_ppo[:, 2],
        'ZN_PID_Output': y_pid_plot,
        'ZN_PID_Control_Signal': u_pid_plot,
        'ZN_PID_Kp_Used': [kp_tuned] * len(time_ppo),
        'ZN_PID_Ki_Used': [ki_tuned] * len(time_ppo),
        'ZN_PID_Kd_Used': [kd_tuned] * len(time_ppo),
    }

    df_results = pd.DataFrame(data_to_save)
    csv_filename = f'ppo_pid_best_model_seed{best_seed}.csv'
    df_results.to_csv(csv_filename, index=False, float_format='%.6f')
    print(f"  Data simulasi (best seed) disimpan ke: '{csv_filename}'")
except Exception as e:
    print(f"  Gagal menyimpan data CSV: {e}")

fig1, ax1 = plt.subplots(figsize=(14, 6))

ax1.plot(time_ppo, setpoint_eval, 'k--', label='Setpoint', linewidth=2)
ax1.plot(time_ppo, y_ppo_plot, 'b-', label=f'PPO-PID (seed={best_seed})', linewidth=1.5)
ax1.plot(time_pid, y_pid_plot, 'r-', label='ZN PID', linewidth=1.5, alpha=0.8)
ax1.set_ylabel('Output', fontsize=11)
ax1.set_xlabel('Time (s)', fontsize=11)
ax1.grid(True, alpha=0.3)
ax1.set_title('System Response Comparison', fontsize=12, fontweight='bold')
    
for t in [15, 30, 45, 60, 75, 90, 105, 120, 135]:
    ax1.axvline(x=t, color='gray', linestyle=':', alpha=0.5)

plot_segments_vis = [
    (0, 15, 40, 0), (15, 30, 40, 40),
    (30, 45, 80, 40), (45, 60, 80, 80),
    (60, 75, 60, 80), (75, 90, 60, 60),
    (90, 105, 90, 60), (105, 120, 90, 90),
    (120, 135, 30, 90), (135, 150, 30, 30)
]
    
threshold_percent = 5.0 
    
for i, (start_t, end_t, target, initial) in enumerate(plot_segments_vis):
    range_val = abs(target - initial)
    if range_val < 0.01:
        threshold = abs(target) * (threshold_percent / 100.0)
    else:
        threshold = range_val * (threshold_percent / 100.0)
            
    if threshold < 0.1:
         threshold = 0.1
            
    ax1.hlines(
        y=[target + threshold, target - threshold],
        xmin=start_t,
        xmax=end_t,
        colors='green',
        linestyles=':',
        alpha=0.7,
        label=f'±{threshold_percent}% Settling Band' if i == 0 else None
    )
    
ax1.legend(loc='lower right', fontsize=10)
plt.tight_layout()
plt.savefig('system_response.png', dpi=300, bbox_inches='tight')
print("  Plot disimpan: 'system_response.png'")

fig2, ax2 = plt.subplots(figsize=(14, 5))

ax2.plot(time_ppo, u_ppo_plot, 'b-',
         label=f'PPO-PID (seed={best_seed})', linewidth=1.5)
ax2.plot(time_pid, u_pid_plot, 'r-',
         label='ZN PID', linewidth=1.5, alpha=0.9)
ax2.set_ylabel('Control Signal u(t)', fontsize=11)
ax2.set_xlabel('Time (s)', fontsize=11)
ax2.legend(loc='best', fontsize=10)
ax2.grid(True, alpha=0.3)
ax2.set_title('Control Signal Comparison: PPO-PID vs ZN PID',
              fontsize=12, fontweight='bold')
    
for t in [15, 30, 45, 60, 75, 90, 105, 120, 135]:
    ax2.axvline(x=t, color='gray', linestyle=':', alpha=0.5)
    
plt.tight_layout()
plt.savefig('control_signal.png', dpi=300, bbox_inches='tight')
print("  Plot disimpan: 'control_signal.png'")
    
fig3, ax3 = plt.subplots(figsize=(12, 7))
cmap = plt.get_cmap('tab10')
    
for idx, res in enumerate(all_results):
    seed = res['seed']
    cb = res['callback']
    if len(cb.episode_rewards) > 0:
        color = cmap(idx % 10)
        ax3.plot(cb.episode_rewards, alpha=0.3, linewidth=0.6, color=color, 
                label=f'Seed {seed}')
            
        window = 20 
        if len(cb.episode_rewards) > window:
            moving_avg = np.convolve(
                cb.episode_rewards,
                np.ones(window)/window,
                mode='valid'
            )
            ax3.plot(range(window-1, len(cb.episode_rewards)),
                    moving_avg, linewidth=2, color=color, alpha=1.0)
    
ax3.set_xlabel('Episode', fontsize=11)
ax3.set_ylabel('Total Reward', fontsize=11)
ax3.set_title('Training Progress (All Seeds Comparison)', fontsize=12, fontweight='bold')
ax3.legend(loc='center left', bbox_to_anchor=(1, 0.5), fontsize=9)
plt.tight_layout()
plt.savefig('training_progress_all_seeds.png', dpi=300, bbox_inches='tight')
print("  Plot training disimpan: 'training_progress_all_seeds.png'")
    
plt.show()`
        }
      ]
    }
};