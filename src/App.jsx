import React, { useEffect, useMemo, useRef, useState } from "react";

const DEFAULTS = {
  work: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
  cyclesUntilLongBreak: 3,
  autoStartNext: false,
  sound: true,
  loudAlarm: true,
  volume: 1.0,
  tone: "alarm1.wav",
};

const STORAGE_KEY = "focusflow:stats";
const SETTINGS_KEY = "focusflow:settings";
const THEME_KEY = "focusflow:theme";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (s) => {
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const sec = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
};

function useLocalStorage(key, initial) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch {}
  }, [key, state]);
  return [state, setState];
}

function useTheme() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) return saved;
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  });
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);
  return [theme, setTheme];
}

export default function App() {
  const [theme, setTheme] = useTheme();
  const [settings, setSettings] = useLocalStorage(SETTINGS_KEY, { ...DEFAULTS });
  const [stats, setStats] = useLocalStorage(STORAGE_KEY, {
    totalFocused: 0,
    completedSessions: 0,
    lastSessionAt: null,
  });

  const [mode, setMode] = useState("idle"); // work | short | long | idle
  const [remaining, setRemaining] = useState(settings.work);
  const [running, setRunning] = useState(false);
  const [cyclesDone, setCyclesDone] = useState(0);

  const startTsRef = useRef(null);
  const tickRef = useRef(null);
  const audioRef = useRef(null);
  const [ringing, setRinging] = useState(false);
  const wakeLockRef = useRef(null);

  useEffect(() => {
    // prepare audio
    const a = new Audio(`/${settings.tone}`);
    a.preload = "auto";
    a.loop = true;
    audioRef.current = a;
  }, []);

  useEffect(() => {
    // update audio source when tone changes
    if (!audioRef.current) return;
    audioRef.current.pause();
    audioRef.current = new Audio(`/${settings.tone}`);
    audioRef.current.loop = true;
    audioRef.current.preload = "auto";
  }, [settings.tone]);

  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (mode === "idle") setRemaining(settings.work);
  }, [settings.work, mode]);

  useEffect(() => {
    if (!running) return;
    startTsRef.current = Date.now();
    acquireWakeLock();
    tickRef.current = setInterval(() => {
      const now = Date.now();
      const delta = Math.round((now - startTsRef.current) / 1000);
      startTsRef.current = now;
      setRemaining((r) => {
        const next = Math.max(0, r - delta);
        if (next === 0) {
          clearInterval(tickRef.current);
          tickRef.current = null;
          setRunning(false);
          onEnd();
        }
        return next;
      });
    }, 1000);
    return () => {
      clearInterval(tickRef.current);
      tickRef.current = null;
      releaseWakeLock();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  async function acquireWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        wakeLockRef.current.addEventListener('release', () => {});
      }
    } catch {}
  }
  function releaseWakeLock() {
    try {
      wakeLockRef.current && wakeLockRef.current.release();
      wakeLockRef.current = null;
    } catch {}
  }

  const totalForMode = mode === "work" ? settings.work : mode === "short" ? settings.shortBreak : mode === "long" ? settings.longBreak : settings.work;
  const progress = useMemo(() => 1 - (remaining / (totalForMode || 1)), [remaining, totalForMode]);

  function notify(title, body) {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try { new Notification(title, { body }); } catch {}
    }
  }

  function playAlarm() {
    if (!settings.sound || !audioRef.current) return;
    try {
      audioRef.current.currentTime = 0;
      audioRef.current.volume = settings.volume;
      audioRef.current.play().then(() => setRinging(true)).catch(() => {});
    } catch {}
  }
  function stopAlarm() {
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setRinging(false);
    } catch {}
  }

  function startTimer(newMode, duration) {
    stopAlarm();
    setMode(newMode);
    setRemaining(duration);
    setRunning(true);
  }
  function startWork(d = settings.work) { startTimer("work", d); }
  function startShort() { startTimer("short", settings.shortBreak); }
  function startLong() { startTimer("long", settings.longBreak); }

  function onEnd() {
    if (mode === "work") {
      setStats((s) => ({
        ...s,
        totalFocused: s.totalFocused + totalForMode,
        completedSessions: s.completedSessions + 1,
        lastSessionAt: new Date().toISOString(),
      }));
      const nextCycle = cyclesDone + 1;
      const goLong = nextCycle >= settings.cyclesUntilLongBreak;
      const nextDuration = goLong ? settings.longBreak : settings.shortBreak;
      const nextMode = goLong ? "long" : "short";
      notify("Сессия завершена", goLong ? "Длинный перерыв" : "Короткий перерыв");
      playAlarm();
      setCyclesDone(goLong ? 0 : nextCycle);
      if (settings.autoStartNext) {
        // автозапуск перерыва
        setTimeout(() => startTimer(nextMode, nextDuration), 2000);
      } else {
        setMode("idle");
        setRemaining(nextDuration);
      }
    } else {
      notify("Перерыв окончен", "Пора работать");
      playAlarm();
      if (settings.autoStartNext) {
        setTimeout(() => startTimer("work", settings.work), 2000);
      } else {
        setMode("idle");
        setRemaining(settings.work);
      }
    }
  }

  function pauseResume() { setRunning((r) => !r); }
  function stopAll() {
    setRunning(false);
    setMode("idle");
    setRemaining(settings.work);
    stopAlarm();
  }

  const [themeState, setThemeState] = useState(theme);
  useEffect(() => setTheme(themeState), [themeState, setTheme]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-indigo-50 to-slate-50 dark:from-slate-950 dark:to-slate-900 transition-colors">
      <div className="w-full max-w-5xl grid lg:grid-cols-3 gap-6">
        {/* MAIN */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6 flex flex-col transition-colors">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">FocusFlow Pro</h1>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setThemeState(themeState === 'dark' ? 'light' : 'dark')}
                className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-100 hover:opacity-90 text-sm"
              >
                {themeState === 'dark' ? "☀️ Светлая" : "🌙 Тёмная"}
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-300">PWA • офлайн</span>
            </div>
          </div>

          <div className="flex gap-2 mb-4">
            {[15, 25, 50].map((m) => (
              <button key={m} onClick={() => startWork(m * 60)} className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 hover:opacity-90 text-sm text-slate-800 dark:text-slate-100">
                {m} мин
              </button>
            ))}
            <button onClick={() => startWork()} className="ml-auto px-4 py-2 rounded-lg bg-indigo-600 text-white shadow hover:opacity-95">
              Старт {Math.round(settings.work / 60)} мин
            </button>
          </div>

          <div className="relative overflow-hidden rounded-xl bg-slate-50 dark:bg-slate-700 p-6 flex flex-col items-center transition-colors">
            <div className="text-slate-500 dark:text-slate-300">{mode === "idle" ? "Готов к работе" : mode === "work" ? "В работе" : mode === "short" ? "Короткий перерыв" : "Длинный перерыв"}</div>
            <div className="mt-3 text-7xl font-mono text-slate-900 dark:text-white">{fmt(remaining)}</div>

            <div className="w-full mt-4 h-3 rounded-full bg-slate-200 dark:bg-slate-600 overflow-hidden">
              <div className="h-full bg-indigo-500 transition-[width] duration-300" style={{ width: `${(progress * 100).toFixed(1)}%` }} />
            </div>

            <div className="flex gap-3 mt-4">
              <button onClick={pauseResume} className="px-4 py-2 rounded-lg bg-emerald-600 text-white hover:opacity-95">
                {running ? "Пауза" : "Продолжить"}
              </button>
              <button onClick={stopAll} className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-600 text-slate-900 dark:text-white hover:opacity-95">Стоп</button>
              <button onClick={() => { setMode("work"); setRemaining(settings.work); setRunning(false); stopAlarm(); }} className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-600 text-slate-900 dark:text-white hover:opacity-95">Сброс</button>
              {ringing && (
                <button onClick={stopAlarm} className="px-4 py-2 rounded-lg bg-red-50 text-red-600 hover:opacity-95">Выключить звонок</button>
              )}
            </div>
          </div>

          <div className="mt-3 text-xs text-slate-500 dark:text-slate-300">
            Совет: оставь приложение установленным (PWA), чтобы таймер и звук работали надёжнее в фоне.
          </div>
        </div>

        {/* SIDEBAR */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6 flex flex-col transition-colors">
          <h3 className="text-lg font-medium text-slate-900 dark:text-white">Настройки</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <NumberField label="Работа (мин)" value={Math.round(settings.work/60)} min={1} onChange={(v) => setSettings({ ...settings, work: clamp(v*60, 60, 24*3600) })} />
            <NumberField label="Короткий перерыв (мин)" value={Math.round(settings.shortBreak/60)} min={1} onChange={(v) => setSettings({ ...settings, shortBreak: clamp(v*60, 1, 24*3600) })} />
            <NumberField label="Длинный перерыв (мин)" value={Math.round(settings.longBreak/60)} min={1} onChange={(v) => setSettings({ ...settings, longBreak: clamp(v*60, 1, 24*3600) })} />
            <NumberField label="Циклов до длинного" value={settings.cyclesUntilLongBreak} min={1} onChange={(v) => setSettings({ ...settings, cyclesUntilLongBreak: clamp(v, 1, 10) })} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <Toggle label="Авто-старт следующей" checked={settings.autoStartNext} onChange={(v) => setSettings({ ...settings, autoStartNext: v })} />
            <Toggle label="Звук" checked={settings.sound} onChange={(v) => setSettings({ ...settings, sound: v })} />
          </div>

          <div className="mt-4">
            <label className="text-sm block text-slate-800 dark:text-slate-100 mb-1">Громкость: {(settings.volume*100)|0}%</label>
            <input type="range" min="0" max="1" step="0.01" value={settings.volume} onChange={(e) => setSettings({ ...settings, volume: Number(e.target.value) })} className="w-full" />
          </div>

          <div className="mt-4">
            <label className="text-sm block text-slate-800 dark:text-slate-100 mb-1">Мелодия звонка</label>
            <select className="w-full p-2 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
              value={settings.tone} onChange={(e) => setSettings({ ...settings, tone: e.target.value })}>
              <option value="alarm1.wav">Beep</option>
              <option value="alarm2.wav">Ping</option>
              <option value="alarm3.wav">Bell</option>
            </select>
            <button onClick={() => { try { const a = new Audio(`/${settings.tone}`); a.volume = settings.volume; a.play(); } catch {} }} className="mt-2 px-3 py-2 rounded-md bg-slate-100 dark:bg-slate-600 text-slate-900 dark:text-white text-sm">Тест звука</button>
          </div>

          <h3 className="text-lg font-medium mt-6 text-slate-900 dark:text-white">Статистика</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Card label="Фокус (мин)" value={Math.round(stats.totalFocused/60)} />
            <Card label="Сессий" value={stats.completedSessions} />
            <Card label="Циклы" value={cyclesDone} />
            <Card label="Последняя" value={stats.lastSessionAt ? new Date(stats.lastSessionAt).toLocaleString() : "—"} small />
          </div>

          <div className="mt-4 flex gap-2">
            <button
              className="px-3 py-2 rounded-md bg-red-50 text-red-600 text-sm"
              onClick={() => { if (confirm("Сбросить статистику?")) localStorage.setItem(STORAGE_KEY, JSON.stringify({ totalFocused: 0, completedSessions: 0, lastSessionAt: null })) || window.location.reload(); }}
            >
              Сбросить статистику
            </button>
            <button
              className="px-3 py-2 rounded-md bg-slate-100 dark:bg-slate-600 text-slate-900 dark:text-white text-sm"
              onClick={() => { if (Notification && Notification.permission !== 'granted') Notification.requestPermission(); }}
            >
              Разрешить уведомления
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function NumberField({ label, value, onChange, min=0 }) {
  return (
    <label className="text-sm">
      <div className="text-xs text-slate-600 dark:text-slate-300">{label}</div>
      <input type="number" className="mt-1 w-full p-2 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
        value={value} min={min} onChange={(e) => onChange(Number(e.target.value) || min)} />
    </label>
  );
}
function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between text-sm">
      <span className="text-slate-800 dark:text-slate-100">{label}</span>
      <input type="checkbox" className="w-5 h-5" checked={checked} onChange={(e)=>onChange(e.target.checked)} />
    </label>
  );
}
function Card({ label, value, small }) {
  return (
    <div className="p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
      <div className="text-xs text-slate-500 dark:text-slate-300">{label}</div>
      <div className={small ? "text-sm text-slate-700 dark:text-slate-100" : "text-xl font-mono text-slate-900 dark:text-white"}>{value}</div>
    </div>
  );
}
