"""SUHUIN Agent Desktop Offline Worker.

Runs alongside Electron Main Process, collects hardware telemetry locally
(psutil, LibreHardwareMonitor REST/WMI, NVML, and ACPI thermal fallback),
executes offline JST MLP inference, and streams JSON-lines over stdout.
"""
import argparse
import contextlib
import json
import os
import platform
import socket
import sys
import threading
import time
from datetime import datetime, timezone

import psutil

import monitor as monitor_mod
from config import MODEL_FILE, MONITOR_INTERVAL, SAFE_THRESHOLD
from prediction import JSTPredictor, MODEL_VERSION

# Localhost LHM check should fail fast so 2s polling loop is never blocked for 8s
monitor_mod.TIMEOUT = 1.5

# Ensure UTF-8 stdout/stdin on Windows regardless of system codepage
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")


_state_lock = threading.Lock()
_state = {
    "safe_threshold": float(SAFE_THRESHOLD),
    "interval": float(MONITOR_INTERVAL),
    "running": True,
}
_wake_event = threading.Event()


def emit(payload: dict) -> None:
    """Write a single JSON line to stdout and flush immediately."""
    sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def get_acpi_cpu_temp():
    """Last-resort Windows ACPI thermal zone fallback (requires admin on some devices)."""
    try:
        import wmi

        client = wmi.WMI(namespace=r"root\wmi")
        temps = []
        for zone in client.MSAcpi_ThermalZoneTemperature():
            raw = getattr(zone, "CurrentTemperature", None)
            if raw is None:
                continue
            celsius = (float(raw) / 10.0) - 273.15
            if 20.0 <= celsius <= 115.0:
                temps.append(celsius)
        if temps:
            return round(max(temps), 1)
    except Exception:
        pass
    return None


def get_hardware_summary() -> dict:
    """Read static hardware specifications for local device registration."""
    cpu_name = platform.processor() or "Unknown CPU"
    ram_gb = round(psutil.virtual_memory().total / (1024 ** 3), 1)
    gpu_name = None

    try:
        import wmi

        c = wmi.WMI()
        cpus = c.Win32_Processor()
        if cpus and getattr(cpus[0], "Name", None):
            cpu_name = str(cpus[0].Name).strip()
        gpus = c.Win32_VideoController()
        if gpus:
            names = [str(g.Name).strip() for g in gpus if getattr(g, "Name", None)]
            if names:
                # Prefer discrete GPU name if multiple adapters exist
                discrete = [n for n in names if any(k in n.lower() for k in ("nvidia", "geforce", "rtx", "gtx", "radeon rx"))]
                gpu_name = discrete[0] if discrete else names[0]
    except Exception:
        pass

    return {
        "hostname": socket.gethostname(),
        "operating_system": f"{platform.system()} {platform.release()}",
        "processor_name": cpu_name,
        "gpu_name": gpu_name,
        "cpu_cores": psutil.cpu_count(logical=True) or 0,
        "ram_total_gb": ram_gb,
    }


def stdin_listener() -> None:
    """Listen for JSON commands from Electron Main Process on stdin."""
    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except Exception:
            continue

        cmd = msg.get("cmd")
        if cmd == "set_config":
            with _state_lock:
                if "safe_threshold" in msg and msg["safe_threshold"] is not None:
                    _state["safe_threshold"] = float(msg["safe_threshold"])
                if "interval" in msg and msg["interval"] is not None:
                    _state["interval"] = max(0.5, float(msg["interval"]))
            _wake_event.set()
        elif cmd == "refresh":
            _wake_event.set()
        elif cmd == "quit":
            with _state_lock:
                _state["running"] = False
            _wake_event.set()
            break


def collect_sample(predictor: JSTPredictor, safe_threshold: float) -> dict:
    """Collect hardware sensors and run offline JST MLP prediction."""
    cpu_usage = round(float(psutil.cpu_percent(interval=None)), 1)
    ram_usage = round(float(psutil.virtual_memory().percent), 1)

    sensor_source = "wmi_or_lhm"
    # Redirect any print() inside monitor.py to stderr so stdout remains strict JSON-lines
    with contextlib.redirect_stdout(sys.stderr):
        cpu_temp, gpu_temp, gpu_usage, gpu_name = monitor_mod.get_windows_sensor_values()
    if cpu_temp is None:
        acpi_temp = get_acpi_cpu_temp()
        if acpi_temp is not None:
            cpu_temp = acpi_temp
            sensor_source = "acpi_wmi"
    if cpu_temp is None:
        sensor_source = "none"

    if cpu_temp is None:
        prediction = predictor.predict(None, gpu_temp, cpu_usage, gpu_usage, ram_usage, safe_threshold)
        prediction["recommendations"] = [
            "Jalankan LibreHardwareMonitor sebagai Administrator dan aktifkan Remote Web Server (port 8085) untuk membaca suhu CPU.",
            "Pastikan sensor temperatur laptop tidak diblokir oleh kebijakan kernel/antivirus.",
        ]
        sensor_ok = False
        sensor_msg = "Suhu CPU belum terbaca. Jalankan LibreHardwareMonitor sebagai Administrator."
    else:
        cpu_temp = round(float(cpu_temp), 1)
        gpu_temp_val = round(float(gpu_temp), 1) if gpu_temp is not None else None
        gpu_usage_val = round(float(gpu_usage), 1) if gpu_usage is not None else None
        prediction = predictor.predict(
            cpu_temp,
            gpu_temp_val,
            cpu_usage,
            gpu_usage_val,
            ram_usage,
            safe_threshold,
        )
        sensor_ok = True
        sensor_msg = f"Sensor aktif ({sensor_source})"
        return {
            "type": "telemetry",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "metrics": {
                "cpu_temperature": cpu_temp,
                "gpu_temperature": gpu_temp_val,
                "cpu_usage": cpu_usage,
                "gpu_usage": gpu_usage_val,
                "ram_usage": ram_usage,
                "gpu_name": gpu_name,
            },
            "prediction": prediction,
            "sensor_status": {
                "ok": sensor_ok,
                "source": sensor_source,
                "message": sensor_msg,
            },
        }

    return {
        "type": "telemetry",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "metrics": {
            "cpu_temperature": None,
            "gpu_temperature": round(float(gpu_temp), 1) if gpu_temp is not None else None,
            "cpu_usage": cpu_usage,
            "gpu_usage": round(float(gpu_usage), 1) if gpu_usage is not None else None,
            "ram_usage": ram_usage,
            "gpu_name": gpu_name,
        },
        "prediction": prediction,
        "sensor_status": {
            "ok": sensor_ok,
            "source": sensor_source,
            "message": sensor_msg,
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="SUHUIN Agent Offline Worker")
    parser.add_argument("--safe-threshold", type=float, default=SAFE_THRESHOLD)
    parser.add_argument("--interval", type=float, default=MONITOR_INTERVAL)
    parser.add_argument("--once", action="store_true", help="Collect one sample and exit")
    args = parser.parse_args()

    with _state_lock:
        _state["safe_threshold"] = float(args.safe_threshold)
        _state["interval"] = max(0.5, float(args.interval))

    if not MODEL_FILE.exists():
        emit({"type": "error", "message": f"Model JST tidak ditemukan: {MODEL_FILE}"})
        sys.exit(1)

    predictor = JSTPredictor(MODEL_FILE)
    psutil.cpu_percent(interval=None)
    device_summary = get_hardware_summary()

    emit({
        "type": "ready",
        "model_version": MODEL_VERSION,
        "device": device_summary,
    })

    if args.once:
        with _state_lock:
            threshold = _state["safe_threshold"]
        emit(collect_sample(predictor, threshold))
        return

    listener = threading.Thread(target=stdin_listener, daemon=True)
    listener.start()

    while True:
        with _state_lock:
            if not _state["running"]:
                break
            threshold = _state["safe_threshold"]
            interval = _state["interval"]

        started = time.time()
        try:
            emit(collect_sample(predictor, threshold))
        except Exception as exc:
            emit({"type": "error", "message": str(exc)})

        elapsed = time.time() - started
        wait_time = max(0.2, interval - elapsed)
        _wake_event.wait(timeout=wait_time)
        _wake_event.clear()


if __name__ == "__main__":
    main()
